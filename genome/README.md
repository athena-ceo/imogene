<!-- Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE. -->

# imogene-genome

The genotype of Imogene: a small typed Lisp whose expressions describe images, and the ways they vary and mate.
It works on expressions only and never draws. MIT licence.

```bash
python3 -m venv .venv && .venv/bin/pip install -e '.[test]' && .venv/bin/pytest
```

```python
from random import Random
from imogene_genome import Rules, breed, first, write

rng = Random(1)
brood = first(12, rng)
children = breed([brood[2].expression, brood[7].expression], 12, rng, Rules(keep=frozenset({"form"})))
print(write(children[0].expression), children[0].changes)
```

- `genes.json`: every gene once, with the types it takes and gives, its cost and its drawing code. The drawing library
  reads the same file.
- `language.py`: reading, writing, checking and measuring expressions.
- `breeding.py`: chance, mutation and mating, after Karl Sims, « Artificial Evolution for Computer Graphics », 1991.

The library lives inside the application's repository while both change together. It has no dependency on it, so it can
move to its own.
