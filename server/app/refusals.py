# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""A refusal the person can understand. The browser turns the code into a sentence in their language."""

from fastapi import HTTPException


def refuse(status: int, code: str, **more: object) -> HTTPException:
    return HTTPException(status, {"code": code, **more})
