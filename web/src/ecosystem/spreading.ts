// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What many of the living carry in more than one family, so that it gets into the warm pond: nobody chose it but the island.
import { alikeShapes, behaviours, shapes, travels } from '../creatures/guests';
import type { Genes } from '../creatures/genes';
import { kindOf, rounded, type Thought } from '../thought';
import type { Animal } from './ecosystem';
import { type Urge, URGES } from './mind';

/** A behaviour if it has an urge, and else a body shape. */
export type Spread = { urge: Urge | ''; rule: Thought; animals: number; families: number };
const [MANY, FAMILY] = [30, 6]; // that have it, and of a family for this to count
type Carrier = Pick<Animal, 'line' | 'mind' | 'kind'>;

/** `bodyOf` is the body of a kind, where that is known. The most widespread first. */
export function spreading(animals: readonly Carrier[], bodyOf: (kind: number) => Pick<Genes, 'trunk' | 'outline'> | undefined): Spread[] {
  const found: { urge: Urge | ''; rule: Thought; lines: Map<number, number> }[] = [];
  const met = (urge: Urge | '', rule: Thought, line: number, many: number, same: (a: Thought) => boolean): void => {
    let its = found.find((f) => f.urge === urge && same(f.rule));
    if (!its) found.push((its = { urge, rule, lines: new Map() }));
    its.lines.set(line, (its.lines.get(line) ?? 0) + many);
  };
  const kinds = new Map<number, { line: number; many: number }>();
  for (const { line, mind, kind } of animals) {
    for (const { urge, rule } of behaviours(Object.fromEntries(URGES.map((u, k) => [u, mind.urges[k]!])))) met(urge, rounded(rule), line, 1, (r) => kindOf(r) === kindOf(rule));
    kinds.set(kind, { line, many: (kinds.get(kind)?.many ?? 0) + 1 });
  }
  for (const [kind, { line, many }] of kinds) {
    const body = bodyOf(kind);
    for (const { rule } of body ? shapes(body) : []) if (travels(rule)) met('', rounded(rule), line, many, (r) => alikeShapes(r, rule));
  }
  return found
    .map(({ urge, rule, lines }) => ({ urge, rule, animals: [...lines.values()].reduce((a, b) => a + b, 0), families: [...lines.values()].filter((n) => n >= FAMILY).length }))
    .filter((s) => s.animals >= MANY && s.families > 1)
    .sort((a, b) => b.animals - a.animals);
}
