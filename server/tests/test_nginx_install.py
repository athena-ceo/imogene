# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The nginx file belongs to every application on the server: ours goes in, and nothing else moves."""

import importlib.util
from pathlib import Path

import pytest

ROOT = Path(__file__).parent.parent.parent
spec = importlib.util.spec_from_file_location("nginx_install", ROOT / "scripts" / "nginx_install.py")
script = importlib.util.module_from_spec(spec)
spec.loader.exec_module(script)
CONF = (ROOT / "nginx" / "imogene-apps-location.conf").read_text()

OTHERS = """
    location ^~ /hearts/ {
        proxy_pass http://127.0.0.1:3050/;  # not a brace: }
        add_header X-Odd "}{";
    }
    location / { try_files $uri /index.html; }
"""
HTTPS = f"server {{\n    server_name apps.athenadecisions.com;\n{OTHERS}\n    listen 443 ssl; # managed by Certbot\n}}\n"
HTTP = "server {\n    if ($host = apps.athenadecisions.com) {\n        return 301 https://$host$request_uri;\n    }\n    listen 80;\n    server_name apps.athenadecisions.com;\n}\n"
ELSEWHERE = "server {\n    server_name www.apps.athenadecisions.com other.example;\n    listen 443 ssl;\n}\n"


@pytest.mark.parametrize("site", [HTTPS, HTTPS + HTTP, HTTP + HTTPS, ELSEWHERE + HTTP + HTTPS, "# server {\n" + HTTPS + ELSEWHERE])
def test_it_goes_into_the_right_block_and_nothing_else_changes(site):
    new = script.install(site, CONF)
    part = script.PART.search(new)
    assert new.replace(part.group(), "") == site
    before = new[: part.start()]
    assert before.rfind("server_name apps.athenadecisions.com") > before.rfind("\nserver {") and "listen 443" in before[before.rfind("server {") :]
    assert script.install(new, CONF) == new  # again changes nothing


def test_a_later_version_takes_the_place_of_the_earlier_one():
    old = script.install(HTTPS, CONF.replace("3070", "9999"))
    assert "9999" in old and script.install(old, CONF) == script.install(HTTPS, CONF)


@pytest.mark.parametrize(
    "site",
    ["", HTTP, ELSEWHERE, HTTPS + HTTPS, HTTPS.replace("/hearts/", "/imogene/"), "server { server_name apps.athenadecisions.com; listen 443 ssl; }\n"],
)
def test_in_doubt_nothing_is_written(site):
    with pytest.raises(SystemExit):
        script.install(site, CONF)
