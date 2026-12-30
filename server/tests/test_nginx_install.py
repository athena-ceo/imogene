# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""certbot writes in the installed nginx file too: our part goes in, and nothing else moves."""

import importlib.util
from pathlib import Path

import pytest

ROOT = Path(__file__).parent.parent.parent
spec = importlib.util.spec_from_file_location("nginx_install", ROOT / "scripts" / "nginx_install.py")
script = importlib.util.module_from_spec(spec)
spec.loader.exec_module(script)
NAME = (ROOT / "web" / "address").read_text().strip()
CONF = (ROOT / "nginx" / NAME).read_text()

REDIRECT = "    location / {\n        return 302 https://apps.athenadecisions.com/imogene$request_uri;\n    }\n"
CERTBOT = """
    listen [::]:443 ssl ipv6only=on; # managed by Certbot
    listen 443 ssl; # managed by Certbot
    ssl_certificate /etc/letsencrypt/live/it/fullchain.pem; # managed by Certbot
    add_header X-Odd "}{";  # not a brace: }
"""
BARE = f"server {{\n    server_name {NAME};\n{CERTBOT}\n}}\n"
HTTPS = BARE.replace(CERTBOT, REDIRECT + CERTBOT)
HTTP = f"server {{\n    if ($host = {NAME}) {{\n        return 301 https://$host$request_uri;\n    }} # managed by Certbot\n\n    listen 80;\n    server_name {NAME};\n    return 404; # managed by Certbot\n}}\n"
ELSEWHERE = f"server {{\n    server_name www.{NAME} other.example;\n    listen 443 ssl;\n}}\n"


def test_the_file_for_the_server_is_for_the_address():
    assert f"server_name {NAME};" in CONF and script.PART.search(CONF)


@pytest.mark.parametrize("site", [HTTPS, HTTPS + HTTP, HTTP + HTTPS, ELSEWHERE + HTTP + HTTPS, "# server {\n" + HTTPS + ELSEWHERE, BARE + HTTP])
def test_it_takes_the_place_of_the_redirect_and_nothing_else_changes(site):
    new = script.install(site, CONF)
    part = script.PART.search(new)
    assert new.replace(part.group(), "") == site.replace(REDIRECT, "")
    before = new[: part.start()]
    assert before.rfind(f"server_name {NAME}") > before.rfind("\nserver {") and "listen 443" in before[before.rfind("server {") :]
    assert script.install(new, CONF) == new  # again changes nothing


def test_a_later_version_takes_the_place_of_the_earlier_one():
    old = script.install(HTTPS, CONF.replace("3070", "9999"))
    assert "9999" in old and script.install(old, CONF) == script.install(HTTPS, CONF)


@pytest.mark.parametrize(
    "site",
    ["", HTTP, ELSEWHERE, HTTPS + HTTPS, HTTPS.replace("302", "301"), f"server {{ server_name {NAME}; listen 443 ssl; }}\n"],
)
def test_in_doubt_nothing_is_written(site):
    with pytest.raises(SystemExit):
        script.install(site, CONF)
