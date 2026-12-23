# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""A stand-in for Claude, so that the tests call nobody and cost nothing. It answers over HTTP as the real one does."""

import json

from fastapi import APIRouter, Request, Response

CORAL = "(image (form (tone (reef (noise 1.4 31) 3 4.5 12))) (light (relief form 0.5 0.9)) (colour (palette form midnightblue sienna gold)))"
VEINS = "(image (form (veins 2.4 88)) (light (relief form 0.45 0.7)) (colour (palette form maroon peru lightsalmon)))"
SHELL = "(image (form (ridge (shell 3.2 24 3))) (light (relief form 0.4 0.8)) (colour (palette inner indigo chocolate burlywood)))"
UNREADABLE = ["(image (form (unicorn 3)) (light 1) (colour teal))", "(free (look photo))", "hello"]

router = APIRouter()
asked: list[dict] = []


@router.post("/v1/messages")
async def answer(request: Request) -> Response:
    body = await request.json()
    asked.append(body)
    said = body["messages"][0]["content"]
    if "breakdown" in said:
        return Response(json.dumps({"type": "error", "error": {"type": "invalid_request_error", "message": "no"}}), 400)
    formulas = UNREADABLE if "nonsense" in said else [CORAL, *UNREADABLE, VEINS, CORAL, SHELL]
    if "<change>" in said:
        first = said.split("<images>\n")[1].split("\n")[0]
        blue = "(colour (palette form midnightblue steelblue azure)))"
        formulas = [first, CORAL, first[: first.index("(colour ")] + blue] if "(colour " in first else [CORAL, f"(free (dissolve {first[6:-1]} teal 0.3))"]
    message = {
        "id": "msg_1", "type": "message", "role": "assistant", "model": body["model"], "stop_sequence": None,
        "stop_reason": "refusal" if "forbidden" in said else "end_turn",
        "content": [] if "forbidden" in said else [{"type": "text", "text": json.dumps({"formulas": formulas})}],
        "usage": {"input_tokens": 20, "cache_read_input_tokens": 3000, "cache_creation_input_tokens": 0, "output_tokens": 900},
    }  # fmt: skip
    return Response(json.dumps(message), media_type="application/json")
