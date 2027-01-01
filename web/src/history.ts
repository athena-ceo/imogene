// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What a member does, of which the server notes most by itself: here is what only the browser knows of, and how the days are told.
// Nothing is sent of who did not say that it may be seen.
import { type Deed, type Noted, type Visit, api } from './api';
import { stageOf } from './journey/stages';
import { type Place, write } from './place';

let followed = false;
let last = '';
/** Whether the person lets their steps be seen. */
export const follows = (yes: boolean): void => void ((followed = yes), (last = ''));

export function did(what: Noted): void {
  if (followed) api.did(what).catch(() => undefined); // nobody waits for it
}

/** What opening a page is: a new litter is young that are bred, and all the rest a part of Imogene that is opened. */
export function opening(p: Place): Noted {
  if (p.screen === 'menagerie' && ((p.young && 'of' in p.young) || p.litter !== undefined)) return 'young';
  const stage = stageOf(p);
  return stage ? `opened ${stage}` : p.screen === 'about' || p.screen === 'guide' || p.screen === 'ideas' ? 'opened guide' : 'opened';
}

/** A page is opened. Going from one image to another, or looking at one of a litter, opens nothing new. */
export function opens(p: Place): void {
  const what = opening(p);
  const which = what === 'young' && p.screen === 'menagerie' ? `${what} ${write({ ...p, creature: null })}` : what;
  if (!followed || which === last) return;
  last = which;
  did(what);
}

const DAYS = 30;
/** How many things were done on each of the last thirty days, as the clock says here. */
export function strip(visits: Visit[], now = new Date()): { day: Date; many: number }[] {
  const days = Array.from({ length: DAYS }, (_, k) => ({ day: new Date(now.getFullYear(), now.getMonth(), now.getDate() - DAYS + 1 + k), many: 0 }));
  for (const v of visits) {
    const found = days.find((d) => d.day.toDateString() === new Date(v.since).toDateString());
    if (found) found.many += v.many;
  }
  return days;
}

const BEGINNINGS: Deed[] = ['chance', 'photo', 'formula', 'again'];
/** What was done, a line for each: growing some images and breeding them on is one thing. */
export function lines(visit: Visit): Visit['did'][] {
  return visit.did.reduce<Visit['did'][]>((all, d) => {
    const before = all.at(-1);
    if (d.what === 'bred' && before?.length === 1 && BEGINNINGS.includes(before[0]!.what as Deed)) before.push(d);
    else all.push([d]);
    return all;
  }, []);
}
