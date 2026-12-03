"""The AI Career Mentor workflow, built with LangGraph.

    receive question -> load learner context -> classify -> retrieve knowledge (routed by type)
        -> [performance only] analyse learner data -> generate answer -> attach recommendations -> END

Each stage is a small node, so new capabilities (for example a "mock interview" route) can be
added as another node and edge without touching the others.
"""

from __future__ import annotations

import re
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph
from sqlalchemy.orm import Session

from ..learner.context import LearnerContext, build_context, observations
from ..learner.recommendations import recommend
from ..models import User
from ..rag.retriever import Hit, HybridRetriever
from .llm import LLMUnavailable, MentorLLM

OFFLINE_NOTICE = (
    "Offline mode: no language model is configured, so this answer was assembled directly from the "
    "SkillSprint knowledge base and your learning data. It was not written by an AI model."
)

# Which knowledge to search for each question type.
ROUTES: dict[str, dict[str, list[str]]] = {
    "industry": {"content_type": ["industry", "career"]},
    "learning": {"content_type": ["concept", "roadmap"]},
    "project": {"content_type": ["project"]},
    "performance": {"content_type": ["concept"]},
    "general": {},
}

_TOPIC_WORDS = {
    "joins": ["join", "joins", "left join", "inner join"],
    "aggregations": ["group by", "aggregat", "having", "sum(", "count("],
    "subqueries": ["subquer", "sub-quer", "nested quer"],
    "window-functions": ["window", "rank(", "running total", "lag("],
    "fundamentals": ["select", "where clause", "order by", "filter"],
    "careers": ["career", "job", "interview", "role", "hire", "resume"],
    "projects": ["project", "portfolio"],
    "learning-roadmap": ["learn next", "after sql", "what should i learn", "roadmap"],
    "complementary-skills": ["excel", "power bi", "tableau"],
}


class MentorState(TypedDict, total=False):
    question: str
    history: list[dict]
    context: LearnerContext
    question_type: str
    route_reason: str
    topics: list[str]
    hits: list[Hit]
    observations: list[str]
    answer: str
    mode: str
    notice: str | None
    recommendations: list[dict]
    reply_instruction: str
    channel: str  # "text" or "voice"


def classify_rules(question: str) -> dict:
    """Deterministic router used when no LLM is configured (and as a safety net if it fails)."""
    q = question.lower()
    topics = [t for t, words in _TOPIC_WORDS.items() if any(w in q for w in words)]
    checks = [
        ("performance", ["struggl", "mistake", "wrong", "weak", "my progress", "how am i", "how i am", "am i doing", "stuck", "keep failing", "why am i", "improve my"]),
        ("project", ["project", "build", "portfolio", "business problem", "real-world problem", "real world problem", "practice problem"]),
        ("industry", ["industry", "used in", "use sql", "companies", "company", "career", "job", "interview", "real world", "real-world", "help in", "helps in", "business use"]),
        ("learning", ["learn next", "learn after", "what should i learn", "after sql", "explain", "what is", "how does", "how do i", "difference", "roadmap"]),
    ]
    for qtype, words in checks:
        if any(w in q for w in words):
            return {"question_type": qtype, "topics": topics, "reason": f"matched keywords for {qtype}"}
    return {"question_type": "general", "topics": topics, "reason": "no specific route matched"}


def _first_sentences(text: str, n: int = 2) -> str:
    clean = re.sub(r"(^|\n)#+[^\n]*", r"\1", text)  # headings are already shown with the source title
    clean = re.sub(r"[*`]", "", clean)
    # Drop list markers ("- ", "1. ") so excerpts read as prose and never end on a dangling "2.".
    clean = re.sub(r"(^|\n)\s*(?:\d+\.|-)\s+", r"\1", clean).replace("\n", " ")
    parts = [p for p in re.split(r"(?<=[.!?])\s+", clean.strip()) if len(p) > 3]
    return " ".join(parts[:n]).strip()


VOICE_RULES = (
    "\n- This answer will be read aloud by a text-to-speech voice. Write in plain spoken sentences: no tables, "
    "code blocks, headings or symbols, at most 3 short bullets, and keep it to roughly 80-150 words. "
    "Still cite sources like [S1]; the markers are removed before the answer is spoken."
)


def _system_prompt(reply_instruction: str = "", channel: str = "text") -> str:
    return (
        "You are the SkillSprint AI Career Mentor. You know this learner's actual progress (given in each message) "
        "and you connect their skills to how they are used in real companies.\n"
        "Rules:\n"
        "- Be practical and specific. Use concrete business examples (e-commerce, finance, product analytics). No generic motivation.\n"
        "- Ground factual claims about industry use, careers and concepts in the numbered sources, citing them like [S1]. "
        "When you add advice that is not in the sources, start that sentence with 'General suggestion:'.\n"
        "- Refer to the learner's real data (paths, mistakes, projects) only as given. Never invent numbers about them.\n"
        "- When suggesting practice, name real SkillSprint challenges, paths or projects from the context.\n"
        "- You cannot change XP, scores, rankings or rewards, and must not promise to.\n"
        "- Only SQL is an active skill module today; describe other skills as coming soon on SkillSprint.\n"
        "- Keep answers to roughly 120-250 words with short paragraphs or a few bullets."
        + (VOICE_RULES if channel == "voice" else "")
        + (f"\n- Language: {reply_instruction}" if reply_instruction else "")
    )


def build_mentor_graph(db: Session, user: User, llm: MentorLLM | None, retriever: HybridRetriever | None = None):
    retriever = retriever or HybridRetriever(db)

    def load_context(state: MentorState) -> MentorState:
        return {"context": build_context(db, user)}

    def classify(state: MentorState) -> MentorState:
        result = None
        if llm:
            try:
                result = llm.classify(state["question"])
            except (LLMUnavailable, ValueError):
                result = None
        result = result or classify_rules(state["question"])
        return {"question_type": result["question_type"], "topics": result.get("topics", []), "route_reason": result.get("reason", "")}

    def retrieve(state: MentorState) -> MentorState:
        ctx = state["context"]
        qtype = state["question_type"]
        query = state["question"]
        boost = list(state.get("topics") or [])
        if qtype == "performance" and ctx.struggles:
            query += " " + " ".join(s["concept"] for s in ctx.struggles[:2]) + " common mistakes"
            boost += [s["path"] for s in ctx.struggles[:2]]
        hits = retriever.search(query, k=4, filters=ROUTES.get(qtype), boost_topics=boost)
        return {"hits": hits}

    def analyse(state: MentorState) -> MentorState:
        return {"observations": observations(state["context"])}

    def generate(state: MentorState) -> MentorState:
        ctx = state["context"]
        hits = state.get("hits", [])
        obs = state.get("observations") or []
        if llm:
            sources = "\n\n".join(f"[S{i}] {h.title} ({h.meta.get('heading', '')}; {h.meta.get('source')}):\n{h.text}" for i, h in enumerate(hits, 1))
            facts = "\n".join(f"- {o}" for o in obs)
            user_turn = (
                f"LEARNER CONTEXT\n{ctx.prompt_summary()}\n\n"
                + (f"OBSERVATIONS FROM LEARNING DATA\n{facts}\n\n" if facts else "")
                + f"SOURCES\n{sources or 'No relevant sources found.'}\n\n"
                + f"QUESTION ({state['question_type']}): {state['question']}"
            )
            messages = [{"role": m["role"], "content": m["content"]} for m in state.get("history", [])[-6:]]
            messages.append({"role": "user", "content": user_turn})
            try:
                system = _system_prompt(state.get("reply_instruction", ""), state.get("channel", "text"))
                return {"answer": llm.answer(system, messages), "mode": "llm", "notice": None}
            except LLMUnavailable as e:
                offline = _compose_offline(state, ctx, hits, obs)
                return {"answer": offline, "mode": "offline", "notice": f"{e} {OFFLINE_NOTICE}"}
        return {"answer": _compose_offline(state, ctx, hits, obs), "mode": "offline", "notice": OFFLINE_NOTICE}

    def attach_recommendations(state: MentorState) -> MentorState:
        qtype = state["question_type"]
        recs = [r.to_dict() for r in recommend(state["context"])]
        if qtype == "project":
            recs.sort(key=lambda r: r["kind"] not in ("project", "skillproof"))
        elif qtype == "performance":
            recs.sort(key=lambda r: r["kind"] not in ("revise", "habit"))
        wants = qtype in ("performance", "project", "learning") or "next" in state["question"].lower()
        return {"recommendations": recs[:3] if wants else []}

    g = StateGraph(MentorState)
    g.add_node("load_context", load_context)
    g.add_node("classify", classify)
    g.add_node("retrieve", retrieve)
    g.add_node("analyse", analyse)
    g.add_node("generate", generate)
    g.add_node("recommend", attach_recommendations)
    g.add_edge(START, "load_context")
    g.add_edge("load_context", "classify")
    g.add_edge("classify", "retrieve")
    g.add_conditional_edges("retrieve", lambda s: "analyse" if s["question_type"] == "performance" else "generate", {"analyse": "analyse", "generate": "generate"})
    g.add_edge("analyse", "generate")
    g.add_edge("generate", "recommend")
    g.add_edge("recommend", END)
    return g.compile()


def _compose_offline(state: MentorState, ctx: LearnerContext, hits: list[Hit], obs: list[str]) -> str:
    """Transparent, non-AI answer: retrieved knowledge plus the learner's own data, clearly sourced."""
    # Kept short and scannable: a few headed sections, one idea per bullet, two sentences at most.
    # Guide titles aren't repeated inline; they're listed in the Sources panel under the answer.
    parts: list[str] = []
    perf = state["question_type"] == "performance"
    if perf:
        parts += ["**What your learning data shows**", *[f"- {o}" for o in (obs or observations(ctx))[:4]], ""]
    if hits:
        # When the question names a topic ("left join"), only show guides on that topic if there are any.
        asked = set(state.get("topics") or [])
        numbered = list(enumerate(hits, 1))  # keep [S#] numbers aligned with the Sources panel
        on_topic = [(i, h) for i, h in numbered if h.meta.get("topic") in asked]
        chosen = (on_topic or numbered)[: 2 if perf else 3]
        parts.append("**Key ideas to review**" if perf else "**What you should know**")
        for i, h in chosen:
            lead = (h.meta.get("heading") or h.title).split(" > ")[-1]
            parts.append(f"- **{lead}:** {_first_sentences(h.text, 2)} [S{i}]")
        parts.append("")
    done = [p["title"] for p in ctx.paths if p["pct"] >= 0.6]
    nxt: list[str] = []
    if ctx.struggles:
        s = ctx.struggles[0]
        mistake = f" Watch for this: {s['common_mistakes'][0].lower()}." if s["common_mistakes"] else ""
        nxt.append(f"- Retry one {s['concept']} challenge in {s['path_title']} before moving on.{mistake}")
    elif perf:
        nxt.append("- You're not repeating any mistakes right now. Try the next path, or a project to apply what you know.")
    if not perf and done:
        nxt.append(f"- You've already practised {', '.join(done[:3])}, so you can use these ideas straight away.")
    if nxt:
        parts += ["**What to do next**", *nxt]
    q = state["question"].lower()
    car = ctx.career or {}
    if "card" in q and car:
        # Answered from stored evidence only: why a card was earned, and what the next one needs.
        section = ["", "**Your Career Cards**"]
        held = car.get("held", [])
        named = [c for c in held if c["title"].lower() in q]  # "why did I get the SQL Master card?"
        for c in (named or held)[:3]:
            section.append(f"- **{c['title']}** ({c['tier']}) was unlocked because: {'; '.join(c['why'][:3]) or 'its requirements were met'}.")
        for c in car.get("claimable", [])[:2]:
            section.append(f"- **{c['title']}** is ready to claim on the Career Cards page.")
        if car.get("next"):
            n = car["next"]
            section.append(f"- Closest next card: **{n['title']}**, {n['met']} of {n['total']} requirements met. Still needed: {'; '.join(n['missing'][:3])}.")
        if len(section) == 2:
            section.append("- You haven't unlocked a card yet. Open Career Cards to see each card's requirements.")
        parts += section
    if not any(p for p in parts):
        parts.append("I couldn't find anything in the knowledge base for that question yet. Try asking how SQL is used in industry, what to learn next, or which project to build.")
    return "\n".join(parts).strip()


def run_mentor(
    db: Session,
    user: User,
    question: str,
    history: list[dict],
    llm: MentorLLM | None,
    reply_instruction: str = "",
    channel: str = "text",
) -> dict[str, Any]:
    """Runs the one mentor workflow. Text chat and voice chat both come through here; voice only
    changes the answer's presentation (spoken style, chosen language), never the reasoning."""
    graph = build_mentor_graph(db, user, llm)
    final: MentorState = graph.invoke(
        {"question": question, "history": history, "reply_instruction": reply_instruction, "channel": channel},
        config={"run_name": "skillsprint-mentor", "tags": ["mentor", channel]},
    )
    hits = final.get("hits", [])
    return {
        "answer": final["answer"],
        "question_type": final["question_type"],
        "route_reason": final.get("route_reason"),
        "mode": final["mode"],
        "notice": final.get("notice"),
        "sources": [h.to_source(i) for i, h in enumerate(hits, 1)],
        "recommendations": final.get("recommendations", []),
    }
