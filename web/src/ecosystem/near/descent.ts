// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An animal of the island goes to the menagerie, with every kind between it and the creature that came ashore.
import { type Beast, api } from '../../api';
import { type Creature, genesOf, same } from '../../creatures/genes';

const LONGEST = 60; // letters in a name

/** `kinds` go from the first that branched off to the animal's own. Those that are there already are not kept twice. */
export async function keepLine(from: Beast, kinds: { kind: number; creature: Creature }[], beasts: readonly Beast[], server: Pick<typeof api, 'bear' | 'changeCreature'> = api): Promise<Beast> {
  let parent = from;
  for (const [k, { kind, creature }] of kinds.entries()) {
    const genes = genesOf(creature);
    const last = k === kinds.length - 1;
    const known = beasts.find((b) => !b.founder && same(b.genes, genes));
    if (known && last && !known.kept) await server.changeCreature(known.id, { kept: true });
    const end = ` ${kind}`;
    parent = known ? { ...known, kept: known.kept || last } : await server.bear({ genes, name: from.name.slice(0, LONGEST - end.length) + end, skin: from.skin, parents: [parent.id], kept: last });
  }
  return parent;
}
