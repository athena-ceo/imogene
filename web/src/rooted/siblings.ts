// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Two young of the same litter can be crossed. The first takes its parent's place and is kept there; the other is known to nobody but this
// page, and is remembered for as long as it stays open, so that their young are the same when it is loaded again.
import type { Plant } from '../flora/genome';

const PLACE = 'imogene young plants';
const MOST = 40;

const all = (): [id: string, genes: Plant][] => {
  try {
    return JSON.parse(sessionStorage.getItem(PLACE) ?? '[]');
  } catch {
    return [];
  }
};
export const siblingOf = (id: string): Plant | undefined => all().find(([of]) => of === id)?.[1];
export function remember(id: string, genes: Plant): void {
  try {
    sessionStorage.setItem(PLACE, JSON.stringify([...all().filter(([of]) => of !== id), [id, genes]].slice(-MOST)));
  } catch {
    // without it, the first has its young alone
  }
}
