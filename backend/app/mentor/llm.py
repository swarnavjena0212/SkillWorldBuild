"""Claude access for the mentor, via the official Anthropic SDK. Keys stay server-side."""

from __future__ import annotations

import json
import logging
from typing import Any

import anthropic

from ..config import settings

log = logging.getLogger("skillsprint.llm")

QUESTION_TYPES = ["industry", "learning", "performance", "project", "general"]

_CLASSIFY_SCHEMA = {
    "type": "object",
    "properties": {
        "question_type": {"type": "string", "enum": QUESTION_TYPES},
        "topics": {
            "type": "array",
            "items": {"type": "string", "enum": ["fundamentals", "joins", "aggregations", "subqueries", "window-functions", "projects", "careers", "learning-roadmap", "industry-applications", "complementary-skills"]},
        },
        "reason": {"type": "string"},
    },
    "required": ["question_type", "topics", "reason"],
    "additionalProperties": False,
}


class LLMUnavailable(RuntimeError):
    """Raised when the model can't produce an answer; callers fall back to offline mode."""


class MentorLLM:
    def __init__(self, client: Any | None = None, model: str | None = None) -> None:
        self.client = client or anthropic.Anthropic(api_key=settings.anthropic_api_key)
        self.model = model or settings.mentor_model

    def _create(self, **kwargs: Any) -> Any:
        try:
            # Server-side fallbacks keep answers flowing if the primary model declines a request.
            response = self.client.beta.messages.create(
                model=self.model,
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                **kwargs,
            )
        except anthropic.AuthenticationError as e:
            raise LLMUnavailable("The configured Anthropic API key was rejected.") from e
        except anthropic.RateLimitError as e:
            raise LLMUnavailable("The AI service is rate limited right now.") from e
        except anthropic.APIStatusError as e:
            raise LLMUnavailable(f"The AI service returned an error ({e.status_code}).") from e
        except anthropic.APIConnectionError as e:
            raise LLMUnavailable("Couldn't reach the AI service.") from e
        if response.stop_reason == "refusal":
            raise LLMUnavailable("The model declined to answer this request.")
        return response

    @staticmethod
    def _text(response: Any) -> str:
        return "".join(b.text for b in response.content if getattr(b, "type", None) == "text").strip()

    def classify(self, question: str) -> dict:
        response = self._create(
            max_tokens=1024,
            output_config={"effort": "low", "format": {"type": "json_schema", "schema": _CLASSIFY_SCHEMA}},
            system=(
                "Classify a learner's question for a career mentor on a skills platform. "
                "industry: how a skill is used in companies, jobs, interviews or careers. "
                "learning: explaining a concept or deciding what to learn next. "
                "performance: the learner's own progress, mistakes or struggles. "
                "project: project ideas, portfolio work or practice problems. "
                "general: anything else."
            ),
            messages=[{"role": "user", "content": question}],
        )
        data = json.loads(self._text(response))
        if data.get("question_type") not in QUESTION_TYPES:
            raise LLMUnavailable("Unexpected classification")
        return data

    def answer(self, system: str, messages: list[dict]) -> str:
        response = self._create(
            max_tokens=4000,
            output_config={"effort": settings.mentor_effort},
            system=system,
            messages=messages,
        )
        text = self._text(response)
        if not text:
            raise LLMUnavailable("The model returned an empty answer.")
        return text


def structured(llm: "MentorLLM", system: str, prompt: str, schema: dict, max_tokens: int = 3000, effort: str = "medium") -> dict:
    """Shared structured-output call used by missions, interviews, evaluation and teams.

    The JSON schema is enforced by the API; callers still validate business rules (for example
    that generated SQL actually runs) before using the result.
    """
    response = llm._create(
        max_tokens=max_tokens,
        output_config={"effort": effort, "format": {"type": "json_schema", "schema": schema}},
        system=system,
        messages=[{"role": "user", "content": prompt}],
    )
    try:
        data = json.loads(llm._text(response))
    except json.JSONDecodeError as e:
        raise LLMUnavailable("The AI returned malformed output.") from e
    if not isinstance(data, dict):
        raise LLMUnavailable("The AI returned an unexpected shape.")
    return data


def get_llm() -> MentorLLM | None:
    return MentorLLM() if settings.llm_enabled else None
