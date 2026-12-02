"""Evaluation Service, shared by missions, interviews and team challenges.

Two kinds of evaluation are kept separate on purpose:

* Objective: query results compared with an answer key, efficiency heuristics, completion. These
  are deterministic and the only inputs to rewards.
* Subjective: business reasoning, interpretation and recommendations. Scored by Claude with a
  structured rubric when configured, otherwise by a transparent keyword rubric labelled as such.
  Subjective scores appear in reports but never change XP, resources or competitive results.
"""

from __future__ import annotations

import logging
import re

from .mentor.llm import LLMUnavailable, MentorLLM, structured

log = logging.getLogger("skillsprint.evaluation")

FEEDBACK_SCHEMA = {
    "type": "object",
    "properties": {
        "business_reasoning": {"type": "integer", "description": "0-100"},
        "interpretation": {"type": "integer", "description": "0-100"},
        "recommendations": {"type": "integer", "description": "0-100"},
        "covered_insights": {"type": "array", "items": {"type": "string"}},
        "strengths": {"type": "array", "items": {"type": "string"}},
        "improvements": {"type": "array", "items": {"type": "string"}},
        "summary": {"type": "string"},
    },
    "required": ["business_reasoning", "interpretation", "recommendations", "covered_insights", "strengths", "improvements", "summary"],
    "additionalProperties": False,
}

_ACTION_WORDS = ["recommend", "should", "suggest", "propose", "prioriti", "launch", "fix", "investigate", "reduce", "increase", "improve", "test", "target", "review", "stop", "start"]


def _clamp(v: object) -> int:
    try:
        return max(0, min(100, int(v)))  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return 0


def insight_coverage(text: str, insights: list[dict]) -> tuple[list[dict], list[dict]]:
    """An insight counts as covered when every keyword group has at least one match."""
    t = text.lower()
    covered, missing = [], []
    for ins in insights:
        ok = all(any(k in t for k in group) for group in ins["keywords"])
        (covered if ok else missing).append(ins)
    return covered, missing


def rubric_feedback(text: str, insights: list[dict]) -> dict:
    """Offline, explainable scoring of a written analysis. Labelled 'rubric' in every report."""
    text = (text or "").strip()
    words = len(text.split())
    covered, missing = insight_coverage(text, insights)
    coverage = len(covered) / max(1, len(insights))
    numbers = len(re.findall(r"\d", text)) > 0
    actions = sum(1 for w in _ACTION_WORDS if w in text.lower())
    reasoning = _clamp(coverage * 80 + (20 if words >= 60 else words / 3))
    interpretation = _clamp(coverage * 70 + (30 if numbers else 0))
    recs = _clamp(min(actions, 4) * 25)
    strengths, improvements = [], []
    if covered:
        strengths.append("You identified: " + "; ".join(i["label"] for i in covered) + ".")
    if numbers:
        strengths.append("You backed your findings with numbers from your queries.")
    if not numbers and text:
        improvements.append("Quote specific numbers from your results (for example the month-by-month change) to support each claim.")
    if actions < 2:
        improvements.append("Turn findings into actions: say what the team should do, who should do it and how you'd measure success.")
    if words < 60:
        improvements.append("Write a little more: explain what each result means for the business, not only what it is.")
    return {
        "mode": "rubric",
        "business_reasoning": reasoning,
        "interpretation": interpretation,
        "recommendations": recs,
        "covered": [i["id"] for i in covered],
        "missing": [i["label"] for i in missing],
        "strengths": strengths,
        "improvements": improvements,
        "summary": f"Rubric scoring (no AI model configured): your write-up covers {len(covered)} of {len(insights)} key insights.",
    }


def ai_feedback(llm: MentorLLM, *, title: str, scenario: str, findings: str, insights: list[dict], objective_summary: str) -> dict:
    """Claude scores the written reasoning against the mission's expected insights."""
    prompt = (
        f"MISSION: {title}\nSCENARIO: {scenario}\n\nOBJECTIVE QUERY RESULTS (already graded, do not re-grade):\n{objective_summary}\n\n"
        "EXPECTED INSIGHTS (ids and descriptions):\n" + "\n".join(f"- {i['id']}: {i['label']}" for i in insights)
        + f"\n\nLEARNER'S WRITTEN FINDINGS AND RECOMMENDATIONS:\n{findings or '(empty)'}"
    )
    system = (
        "You are a senior analytics lead reviewing a junior analyst's write-up. Score three dimensions 0-100: "
        "business_reasoning (do the conclusions follow from the data?), interpretation (are numbers read correctly and put in context?), "
        "recommendations (specific, actionable, tied to findings). List covered_insights using only the given ids. "
        "Give 2-3 specific strengths and 2-3 specific improvements in a constructive, encouraging tone. "
        "Never invent data the learner didn't cite. Keep summary to two sentences."
    )
    data = structured(llm, system, prompt, FEEDBACK_SCHEMA, max_tokens=2000, effort="low")
    ids = {i["id"] for i in insights}
    covered = [c for c in data.get("covered_insights", []) if c in ids]
    return {
        "mode": "ai",
        "business_reasoning": _clamp(data.get("business_reasoning")),
        "interpretation": _clamp(data.get("interpretation")),
        "recommendations": _clamp(data.get("recommendations")),
        "covered": covered,
        "missing": [i["label"] for i in insights if i["id"] not in covered],
        "strengths": [str(s) for s in data.get("strengths", [])][:3],
        "improvements": [str(s) for s in data.get("improvements", [])][:3],
        "summary": str(data.get("summary", ""))[:600],
    }


def written_feedback(llm: MentorLLM | None, **kwargs) -> dict:
    if llm:
        try:
            return ai_feedback(llm, **kwargs)
        except (LLMUnavailable, ValueError) as e:
            log.warning("AI feedback unavailable, using rubric: %s", e)
            fb = rubric_feedback(kwargs["findings"], kwargs["insights"])
            fb["summary"] = "The AI reviewer was unavailable, so this uses the rubric. " + fb["summary"]
            return fb
    return rubric_feedback(kwargs["findings"], kwargs["insights"])
