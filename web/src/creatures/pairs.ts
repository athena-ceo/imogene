// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Who has young with whom, when several are chosen to breed together.

/** How many are born at once. */
export const BROOD = 6;

/** Each young one has one parent, or two: which of the `chosen` they are. Everyone is a parent, as long as there are at most two of
 * them for each young one, and no two young ones have the same pair before every pair was there. */
export function pairs(chosen: number, young: number): number[][] {
  if (chosen < 3) return Array.from({ length: young }, () => Array.from({ length: chosen }, (_, i) => i));
  const all = Array.from({ length: chosen - 1 }, (_, gap) => Array.from({ length: chosen }, (_, i) => [i, (i + gap + 1) % chosen])).flat();
  if (chosen <= young) {
    const met = new Set<string>();
    const fresh = all.filter((p) => !met.has(p.toSorted().join()) && met.add(p.toSorted().join()));
    return Array.from({ length: young }, (_, i) => fresh[i % fresh.length]!);
  }
  return Array.from({ length: young }, (_, i) => [i, i + young < chosen ? i + young : (i + 1) % young]);
}
