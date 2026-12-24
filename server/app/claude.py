# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Asking Claude: one way to call it, to say it cannot be reached, and to count what each person asks."""

import logging
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

import anthropic
from pydantic import BaseModel, ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import Asking, Person, Spent
from .refusals import refuse
from .settings import settings

log = logging.getLogger("uvicorn.error")
Kind = Literal["formulas", "criteria", "eye"]


@dataclass
class Said[T]:
    answer: T | None  # none when it declined, or stopped before the end
    model: str
    tokens_in: int
    tokens_out: int
    dollars: float


# dollars for a million tokens: read, read from the cache, written to the cache, written
PRICES = {"claude-opus-5-6": (4, 0.2, 5, 20), "claude-haiku-5-5": (0.1, 0.01, 0.125, 0.5)}
DEAR = (5, 0.5, 6.25, 25)  # for a model not in the list, such as one that stands in


def _price(model: str, *tokens: int) -> float:
    return sum(n * p for n, p in zip(tokens, PRICES.get(model, DEAR), strict=True)) / 1_000_000


def ask[T: BaseModel](
    model: str, content: str | list[dict], shape: type[T], system: str = "", effort: str = "medium", fallback: bool = False
) -> Said[T]:
    claude = anthropic.Anthropic(api_key=settings.anthropic_api_key, timeout=90, max_retries=1)
    more: dict[str, Any] = {}
    if system:
        more["system"] = [{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}]
    if fallback:
        # what is refused by mistake is tried once more, by the model Anthropic advises
        more |= {"betas": ["server-side-fallback-2026-07-01"], "fallbacks": "default"}
    try:
        r = claude.beta.messages.parse(
            model=model,
            max_tokens=16_000,
            messages=[{"role": "user", "content": content}],
            output_format=shape,
            output_config={"effort": effort},
            **more,
        )
    except (anthropic.APIError, ValidationError) as e:
        log.error("Claude did not answer: %s", e)
        raise refuse(503, "words_unavailable") from None
    answer = r.parsed_output if r.stop_reason == "end_turn" else None
    if answer is None:
        log.warning("Claude wrote nothing: %s", r.stop_reason)
    u = r.usage
    tokens = u.input_tokens, u.cache_read_input_tokens or 0, u.cache_creation_input_tokens or 0
    return Said(answer, r.model, sum(tokens), u.output_tokens, _price(r.model, *tokens, u.output_tokens))


def _day() -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=1)


def spent(db: Session) -> float:
    """Dollars, over the last day, for everyone together."""
    return db.scalar(select(func.sum(Spent.dollars)).where(Spent.created > _day())) or 0


def count(db: Session, person: Person, kind: Kind, said: str) -> Asking:
    """Every request counts, also one that fails: it is the asking that costs. Looking at images has a limit of its own."""
    if not settings.anthropic_api_key:
        raise refuse(503, "words_unavailable")
    if spent(db) >= settings.claude_a_day:
        raise refuse(429, "eye_limit" if kind == "eye" else "claude_limit")
    db.get(Person, person.id, with_for_update=True)  # one at a time, so that nobody asks twice at the limit
    alike = Asking.kind == "eye" if kind == "eye" else Asking.kind != "eye"
    asked = db.scalar(select(func.count()).select_from(Asking).where(Asking.person_id == person.id, Asking.created > _day(), alike))
    if (asked or 0) >= (settings.looks_a_day if kind == "eye" else settings.words_a_day):
        raise refuse(429, "eye_limit" if kind == "eye" else "words_limit")
    asking = Asking(person_id=person.id, kind=kind, said=said, formulas=[])
    db.add(asking)
    db.commit()  # nothing is held while Claude writes
    return asking


def note(db: Session, asking: Asking, said: Said) -> None:
    """What the answer cost."""
    asking.model, asking.tokens_in, asking.tokens_out = said.model, said.tokens_in, said.tokens_out
    db.add(Spent(dollars=said.dollars))
