// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What is different for whoever has no account yet.
import { type Why, api } from './api';

const LASTS = 30; // days since they last came, as `GUEST_LASTS` on the server

/** The day until which what they grew stays, if they don't come back before. */
export const until = (now = new Date()): string => new Date(now.getFullYear(), now.getMonth(), now.getDate() + LASTS).toISOString();

const known = new Set<Why>();
/** It is not counted from now on that someone wanted this. */
export const knows = (why: Why): void => void known.add(why);
/** Counts that someone wanted this, once as long as the page is open. */
export function wants(why: Why): void {
  if (known.has(why)) return;
  known.add(why);
  api.asked(why).catch(() => undefined); // nobody waits for a count
}
