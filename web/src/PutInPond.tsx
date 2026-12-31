// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The way into the warm pond for a rule of a body or of a mind, wherever it is read.
import { useState } from 'react';
import { api } from './api';
import type { Urge } from './ecosystem/mind';
import { Link, Trouble, useWork } from './pieces';
import { pond } from './place';
import { said, type Thought } from './thought';
import { useWords } from './words';

/** `creature` is the one of the menagerie that has it, by what the server calls it. */
export function PutInPond({ rule, urge, creature }: { rule: Thought; urge: Urge | ''; creature: string | null }) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const formula = said(rule);
  const [there, setThere] = useState<{ formula: string; symbiont: string } | null>(null);
  if (there?.formula === formula)
    return (
      <Link className="quiet" to={pond(there.symbiont)}>
        {t.pond.isIn}
      </Link>
    );
  return (
    <>
      <button className="quiet" disabled={busy} onClick={() => void work(async () => setThere({ formula, symbiont: (await api.putInLiving(formula, urge, creature)).symbiont }))}>
        {t.pond.putIn}
      </button>
      <Trouble with={trouble} />
    </>
  );
}
