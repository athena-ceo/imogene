# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
from fastapi import FastAPI
from sqlalchemy import text

from . import account, album, creatures, described, evolutions, island, journey, leaving, life, people, photos, playground, pond, seabed
from .account import Database

app = FastAPI(title="Imogene", docs_url="/api/docs", openapi_url="/api/openapi.json")
for part in (account, leaving, photos, evolutions, island, seabed, creatures, described, life, album, journey, playground, pond, people):
    app.include_router(part.router)


@app.get("/api/health")
def health(db: Database) -> dict[str, str]:
    db.execute(text("select 1"))
    return {"status": "ok"}
