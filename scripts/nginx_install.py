# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Put Imogene's part into the nginx file of a site that serves other applications too.

    python3 scripts/nginx_install.py SITE > NEW      ./imogene.sh nginx prod does this, checks it and reloads

The part goes at the end of the https server block for apps.athenadecisions.com, between two markers, and takes the
place of an earlier copy. Everything else in the file stays as it was. When in doubt, nothing is written.
"""

import re
import sys
from pathlib import Path

NAME = "apps.athenadecisions.com"
CONF = Path(__file__).parent.parent / "nginx" / "imogene-apps-location.conf"
PART = re.compile(r"^[ \t]*# BEGIN imogene$.*?^[ \t]*# END imogene\n", re.S | re.M)


def bare(text: str) -> str:
    """The text with comments and quoted strings blanked out, every other character still in its place."""
    return re.sub(r""""[^"\n]*"|'[^'\n]*'|(?<!\S)#[^\n]*""", lambda m: " " * len(m.group()), text)


def servers(text: str) -> list[tuple[int, int]]:
    """Where each server block starts, and where its closing brace is."""
    found = []
    for m in re.finditer(r"\bserver\s*\{", text):
        depth = 0
        for brace in re.finditer(r"[{}]", text[m.start() :]):
            depth += 1 if brace.group() == "{" else -1
            if depth == 0:
                found.append((m.start(), m.start() + brace.start()))
                break
    return found


def install(site: str, conf: str) -> str:
    part = PART.search(conf)
    assert part, "the markers are missing from the location file"
    site = PART.sub("", site)
    plain = bare(site)
    if re.search(r"location[^{]*/imogene", plain):
        raise SystemExit("This site already has a location for /imogene, outside the markers. Remove it, then run this again.")
    blocks = [
        end
        for start, end in servers(plain)
        if re.search(rf"\bserver_name\s[^;]*(?<![\w.-]){re.escape(NAME)}(?![\w.-])", plain[start:end])
        and re.search(r"\blisten\s[^;]*\b443\b", plain[start:end])
    ]
    if len(blocks) != 1:
        raise SystemExit(f"{len(blocks)} https server blocks are for {NAME}, not one. Paste {CONF.name} by hand.")
    line = site.rfind("\n", 0, blocks[0]) + 1
    if site[line : blocks[0]].strip():
        raise SystemExit(f"The server block for {NAME} does not end on a line of its own. Paste {CONF.name} by hand.")
    return site[:line] + part.group() + site[line:]


if __name__ == "__main__":
    sys.stdout.write(install(Path(sys.argv[1]).read_text(), CONF.read_text()))
