# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
from pathlib import Path

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://imogene:imogene@localhost:5470/imogene"
    photos: Path = Path("data/photos")
    invited_only: bool = True  # off on a developer's computer
    secure_cookies: bool = True  # off only where there is no https, on a developer's computer


settings = Settings()
