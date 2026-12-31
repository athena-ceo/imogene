# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""A stand-in for Claude, so that the tests call nobody and cost nothing. It answers over HTTP as the real one does."""

import json
from base64 import b64decode
from io import BytesIO
from pathlib import Path

from fastapi import APIRouter, Request, Response
from PIL import Image, ImageStat

CORAL = "(image (form (tone (reef (noise 1.4 31) 3 4.5 12))) (light (relief form 0.5 0.9)) (colour (palette form midnightblue sienna gold)))"
VEINS = "(image (form (veins 2.4 88)) (light (relief form 0.45 0.7)) (colour (palette form maroon peru lightsalmon)))"
SHELL = "(image (form (ridge (shell 3.2 24 3))) (light (relief form 0.4 0.8)) (colour (palette inner indigo chocolate burlywood)))"
UNREADABLE = ["(image (form (unicorn 3)) (light 1) (colour teal))", "(free (look photo))", "hello"]

WISHES = {
    "cold": {"name": "Cold", "lacking": "Warm", "measure": None},
    "calm": {"name": "Calm", "lacking": "Not calm", "measure": "calm"},
    "symmetrical": {"name": "Not symmetrical", "lacking": "Symmetrical", "measure": "not symmetrical"},
}

DESCRIBED = {name: (Path(__file__).parent / "written" / f"{name}.txt").read_text().strip().split("\n") for name in ("dragon", "heron", "tortoise")}

router = APIRouter()
asked: list[dict] = []


def _marks(content: list[dict]) -> dict:
    """An eye for cold and warm: ten for an image with more blue than red, and nought for the others."""
    names = content[-1]["text"].split("looks for:\n")[1].split("\n\n")[0].split("\n")
    images = []
    for label, image in zip(content[0:-1:2], content[1:-1:2], strict=True):
        red, _, blue = ImageStat.Stat(Image.open(BytesIO(b64decode(image["source"]["data"]))).convert("RGB")).mean
        images.append({"image": int(label["text"][6:-1]), "marks": [10 if blue > red else 0] * len(names)})
    return {"images": [*images, {"image": 999, "marks": [5]}]}


def _name(content: list[dict]) -> dict:
    """What a blue image evokes, and what the others do."""
    red, _, blue = ImageStat.Stat(Image.open(BytesIO(b64decode(content[0]["source"]["data"]))).convert("RGB")).mean
    names = ("Low tide", "Embers") if "in English" in content[-1]["text"] else ("Marée basse", "Braises")
    return {"name": f" « {names[0] if blue > red else names[1]} ». "}


def _wishes(said: str) -> dict:
    return {"criteria": [w for word, w in WISHES.items() if word in said]}


def _creatures(said: str) -> list[str]:
    """Six, among lines that are none. A change makes the pattern on them larger, and keeps the skin except for one."""
    if "nonsense" in said:
        return ["Here they are:", '{"name": "Nobody"}', '{"name": "Endless", "trunk": {"length": Infinity}}']
    six = DESCRIBED[next((name for name in DESCRIBED if name in said), "tortoise")]
    if "quick" in said:  # Mosswick and Hush, the first to know how to walk
        six = six[:2]
    if "statue" in said:  # and one that has nothing to walk on
        six = [*six[:2], '{"name": "Statue", "trunk": {}}']
    if "<change>" in said:
        skin = json.loads(said.split("<creature>\n")[1].split("\n")[0])["skin"]
        six = [json.dumps({**json.loads(line), "grain": 2.6, **({"skin": skin} if i else {})}) for i, line in enumerate(six)]
    return ["Here they are:", *six[:3], '{"name": "Broken", "trunk"', *six[3:]]


def _streamed(message: dict, text: str) -> Response:
    """The same answer in small pieces, as it comes while it is being written."""
    start = {**message, "content": [], "stop_reason": None, "usage": {**message["usage"], "output_tokens": 1}}
    pieces = [text[i : i + 700] for i in range(0, len(text), 700)]
    events = [
        {"type": "message_start", "message": start},
        {"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}},
        *({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": p}} for p in pieces),
        {"type": "content_block_stop", "index": 0},
        {"type": "message_delta", "delta": {"stop_reason": message["stop_reason"], "stop_sequence": None}, "usage": message["usage"]},
        {"type": "message_stop"},
    ]
    return Response("".join(f"event: {e['type']}\ndata: {json.dumps(e)}\n\n" for e in events), media_type="text/event-stream")


@router.post("/v1/messages")
async def answer(request: Request) -> Response:
    body = await request.json()
    asked.append(body)
    said = body["messages"][0]["content"]
    if "breakdown" in said:
        return Response(json.dumps({"type": "error", "error": {"type": "invalid_request_error", "message": "no"}}), 400)
    formulas = UNREADABLE if "nonsense" in said else [CORAL, *UNREADABLE, VEINS, CORAL, SHELL]
    if "<images>" in said:
        first = said.split("<images>\n")[1].split("\n")[0]
        blue = "(colour (palette form midnightblue steelblue azure)))"
        formulas = [first, CORAL, first[: first.index("(colour ")] + blue] if "(colour " in first else [CORAL, f"(free (dissolve {first[6:-1]} teal 0.3))"]
    naming = isinstance(said, list) and "Name it" in said[-1]["text"]
    written = _name(said) if naming else _marks(said) if isinstance(said, list) else _wishes(said) if "<looks_for>" in said else {"formulas": formulas}
    message = {
        "id": "msg_1", "type": "message", "role": "assistant", "model": body["model"], "stop_sequence": None,
        "stop_reason": "refusal" if "forbidden" in said else "end_turn",
        "content": [] if "forbidden" in said else [{"type": "text", "text": json.dumps(written)}],
        "usage": {"input_tokens": 20, "cache_read_input_tokens": 3000, "cache_creation_input_tokens": 0, "output_tokens": 900},
    }  # fmt: skip
    if body.get("stream"):
        return _streamed(message, "" if "forbidden" in said else "\n".join(_creatures(said)))
    return Response(json.dumps(message), media_type="application/json")
