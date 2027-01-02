// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What is said of something that stays in one place.
import type { Words } from '../words';
import { type Birth, type PatchName, mates } from './patches';

type Said = { name: string; is: string; about: string };
export const wordsOf = (kind: string, where: PatchName, t: Words): Said => (t[where].kinds as Record<string, Said>)[kind]!;
/** What one is called: after its kind, and the last of another kind that it was crossed with. */
export function nameOf(kind: string, births: readonly Birth[], where: PatchName, t: Words): string {
  const mate = mates(births).findLast((m) => m !== kind);
  const { name } = wordsOf(kind, where, t);
  return mate ? t.rooted.crossed(name, wordsOf(mate, where, t).name) : name;
}
