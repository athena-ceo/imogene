# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""Breed from the command line: `python -m imogene_genome --count 100 --seed 1 [--photos 1] [parent …]`, as JSON."""

import argparse
import json
from dataclasses import asdict
from random import Random

from . import GENES, VERSION, Rules, breed, read, tree, write


def main() -> None:
    p = argparse.ArgumentParser(prog="imogene_genome", description=__doc__)
    p.add_argument("parents", nargs="*", help="expressions to breed from; none for a first generation")
    p.add_argument("--count", type=int, default=12)
    p.add_argument("--seed", type=int, default=1)
    p.add_argument("--photos", type=int, default=0, choices=(0, 1, 2), help="how many photos the images are made from")
    p.add_argument("--keep", action="append", default=[], choices=("form", "light", "colour"))
    p.add_argument("--boldness", type=float, default=0.4)
    p.add_argument("--genes", nargs="+", choices=sorted(GENES), help="the only genes allowed")
    a = p.parse_args()
    rules = Rules(photos=a.photos, keep=frozenset(a.keep), boldness=a.boldness, genes=frozenset(a.genes) if a.genes else None)
    births = breed([read(t) for t in a.parents], a.count, Random(a.seed), rules)
    out = [
        {"text": write(b.expression), "tree": tree(b.expression), "parents": b.parents, "changes": [asdict(c) for c in b.changes]}
        for b in births
    ]
    print(json.dumps({"version": VERSION, "images": out}))


if __name__ == "__main__":
    main()
