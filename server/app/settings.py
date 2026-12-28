# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
from pathlib import Path

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://imogene:imogene@localhost:5470/imogene"
    photos: Path = Path("data/photos")
    invited_only: bool = True  # off on a developer's computer
    secure_cookies: bool = True  # off only where there is no https, on a developer's computer

    anthropic_api_key: str = ""  # without one, nothing can be described in words
    words_model: str = "claude-opus-5-6"
    words_a_day: int = 30  # for each person, about images
    creatures_a_day: int = 10  # for each person: six creatures cost several times what the formulas do
    eye_model: str = "claude-haiku-5-5"  # reads what someone looks for, and judges what cannot be measured
    looks_a_day: int = 200  # for each person: one for each generation it judges
    names_a_day: int = 100  # for each person: one for each image about to be kept
    claude_a_day: float = 5  # dollars, for everyone together

    contact: str = ""  # where people write about a lost password or their data; shown to everyone


settings = Settings()
