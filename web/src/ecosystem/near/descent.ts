// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An animal of the island goes to the menagerie, with every kind between it and the creature that came ashore.
import { type Beast, type Dress, api } from '../../api';
import { type Genes, genesOf, same } from '../../creatures/genes';
import type { Cloth } from '../../creatures/garden';
import type { Descendant } from './living';

/** `kinds` go from the first that branched off to the animal's own. Those that are there already are not kept twice, and `call` names
 * the others; `home` says what each wears there. */
export async function keepLine(from: Beast, kinds: Descendant[], beasts: readonly Beast[], call: (some: { genes: Genes; seed: number; skin: Cloth }[]) => Promise<string[]>, home: (skin: Cloth, first: Dress) => Promise<Dress>, server: Pick<typeof api, 'bear' | 'changeCreature'> = api): Promise<Beast> {
  const knownAs = (genes: Genes): Beast | undefined => beasts.find((b) => !b.founder && same(b.genes, genes));
  const names = await call(kinds.map(({ kind, creature, skin }) => ({ genes: genesOf(creature), seed: kind, skin })).filter((k) => !knownAs(k.genes)));
  let parent = from;
  for (const [k, { creature, skin }] of kinds.entries()) {
    const genes = genesOf(creature);
    const last = k === kinds.length - 1;
    const known = knownAs(genes);
    if (known && last && !known.kept) await server.changeCreature(known.id, { kept: true });
    parent = known ? { ...known, kept: known.kept || last } : await server.bear({ genes, name: names.shift()!, skin: await home(skin, from.skin), parents: [parent.id], kept: last });
  }
  return parent;
}
