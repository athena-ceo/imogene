# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Asking Claude: one way to call it, to say it cannot be reached, and to count what each person asks."""

import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

import anthropic
import httpx2  # what anthropic calls with
from fastapi import HTTPException
from pydantic import BaseModel, ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import Asking, Person, Spent
from .refusals import refuse
from .settings import settings

log = logging.getLogger("uvicorn.error")
Kind = Literal["formulas", "criteria", "creatures", "eye", "name"]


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


def _request(model: str, content: str | list[dict], system: str, effort: str, fallback: bool) -> dict[str, Any]:
    r: dict[str, Any] = {"model": model, "max_tokens": 16_000, "messages": [{"role": "user", "content": content}], "output_config": {"effort": effort}}
    if system:
        r["system"] = [{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}]
    if fallback:
        # what is refused by mistake is tried once more, by the model Anthropic advises
        r |= {"betas": ["server-side-fallback-2026-07-01"], "fallbacks": "default"}
    return r


def _claude() -> anthropic.Anthropic:
    return anthropic.Anthropic(api_key=settings.anthropic_api_key, timeout=90, max_retries=1)


def _said[T](answer: T | None, r: Any) -> Said[T]:
    if answer is None:
        log.warning("Claude wrote nothing: %s", r.stop_reason)
    u = r.usage
    tokens = u.input_tokens, u.cache_read_input_tokens or 0, u.cache_creation_input_tokens or 0
    return Said(answer, r.model, sum(tokens), u.output_tokens, _price(r.model, *tokens, u.output_tokens))


def _unavailable(e: Exception) -> HTTPException:
    log.error("Claude did not answer: %s", e)
    return refuse(503, "words_unavailable")


def ask[T: BaseModel](
    model: str, content: str | list[dict], shape: type[T], system: str = "", effort: str = "medium", fallback: bool = False
) -> Said[T]:
    try:
        r = _claude().beta.messages.parse(output_format=shape, **_request(model, content, system, effort, fallback))
    except (anthropic.APIError, ValidationError) as e:
        raise _unavailable(e) from None
    return _said(r.parsed_output if r.stop_reason == "end_turn" else None, r)


def listen(model: str, content: str, each: Callable[[str], None], system: str = "", effort: str = "medium", fallback: bool = False) -> Said[str]:
    """The same for an answer in lines, each of them given to `each` as soon as it is written."""
    line = ""
    try:
        with _claude().beta.messages.stream(**_request(model, content, system, effort, fallback)) as answer:
            for some in answer.text_stream:
                *whole, line = (line + some).split("\n")
                for w in whole:
                    each(w)
            r = answer.get_final_message()
    except (anthropic.APIError, httpx2.HTTPError) as e:
        raise _unavailable(e) from None
    if r.stop_reason == "end_turn":
        each(line)
    return _said("" if r.stop_reason == "end_turn" else None, r)


def _day() -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=1)


def spent(db: Session) -> float:
    """Dollars, over the last day, for everyone together."""
    return db.scalar(select(func.sum(Spent.dollars)).where(Spent.created > _day())) or 0


def count(db: Session, person: Person, kind: Kind, said: str) -> Asking:
    """Every request counts, also one that fails: it is the asking that costs. Judging images has a limit
    of its own, and so do naming them and describing creatures. Every way to Claude leads through here, and none is open
    to a visitor: whoever has no account costs nothing."""
    if person.email is None:
        raise refuse(403, "account_needed")
    if not settings.anthropic_api_key:
        raise refuse(503, "words_unavailable")
    alike, most, over = {
        "eye": (["eye"], settings.looks_a_day, "eye_limit"),
        "name": (["name"], settings.names_a_day, "name_limit"),
        "creatures": (["creatures"], settings.creatures_a_day, "creatures_limit"),
    }.get(kind, (["formulas", "criteria"], settings.words_a_day, "words_limit"))
    if spent(db) >= settings.claude_a_day:
        raise refuse(429, "claude_limit" if over in ("words_limit", "creatures_limit") else over)
    db.get(Person, person.id, with_for_update=True)  # one at a time, so that nobody asks twice at the limit
    mine = select(func.count()).select_from(Asking).where(Asking.person_id == person.id, Asking.created > _day())
    if (db.scalar(mine.where(Asking.kind.in_(alike))) or 0) >= most:
        raise refuse(429, over)
    asking = Asking(person_id=person.id, kind=kind, said=said, formulas=[])
    db.add(asking)
    db.commit()  # nothing is held while Claude writes
    return asking


def note(db: Session, asking: Asking, said: Said) -> None:
    """What the answer cost."""
    asking.model, asking.tokens_in, asking.tokens_out = said.model, said.tokens_in, said.tokens_out
    db.add(Spent(dollars=said.dollars))
