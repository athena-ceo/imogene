// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The parts of Imogene in the order they feed each other: what someone has of each, and what draws them on.
import type { Journey } from '../api';
import { type Place, island, life, menagerie } from '../place';

/** Those that are here, then those that are still to come: they are shown where Imogene opens, and lead nowhere. A part
 * arrives by moving from one list to the other; what it needs below, and in the words, is then asked for by its type. */
const HERE = ['images', 'creatures', 'island', 'life'] as const;
const COMING = ['album'] as const;
export const STAGES = [...HERE, ...COMING] as const;
export type Here = (typeof HERE)[number];
export type Stage = (typeof STAGES)[number];
export const isHere = (s: Stage): s is Here => (HERE as readonly Stage[]).includes(s);
export { HERE };

/** Whether someone has something of their own there. */
export const has = (j: Journey): Record<Here, boolean> => ({ images: j.kept > 0, creatures: !!j.creature, island: j.shaped, life: j.alive });

/** Where each part opens. Without an account, one goes on from the last images. */
export const opens = (j: Journey, account: boolean): Record<Here, Place> => ({
  images: account ? { screen: 'garden', kept: j.kept > 0 } : j.image ? { screen: 'pool', evolution: j.image.evolution, generation: null, image: null } : { screen: 'start' },
  creatures: menagerie(),
  island: island(),
  life: life(),
});

/** What is said on the button of a step. */
export type Step = 'images' | 'choose' | 'creatures' | 'island' | 'life' | 'more';
/** The one step that is held out to someone, on the part it belongs to. None of the others is closed. */
export function next(j: Journey): { on: Here; say: Step; to: Place } {
  const own = has(j);
  if (!j.image) return { on: 'images', say: 'images', to: { screen: 'start' } };
  if (!own.images) return { on: 'images', say: 'choose', to: { screen: 'pool', evolution: j.image.evolution, generation: null, image: null } };
  if (!own.creatures) return { on: 'creatures', say: 'creatures', to: { screen: 'keep', image: j.image.id } };
  // another land would end the life on the one there is
  if (!own.island && !own.life) return { on: 'island', say: 'island', to: island({ reshape: { from: j.image.id } }) };
  if (!own.life) return { on: 'life', say: 'life', to: life() };
  return { on: 'images', say: 'more', to: { screen: 'start' } };
}

const OF: Partial<Record<Place['screen'], Here>> = { start: 'images', pool: 'images', garden: 'images', keep: 'images', genes: 'images', playground: 'images', menagerie: 'creatures', descent: 'creatures', island: 'island', life: 'life' };
/** The part that a screen belongs to. */
export const stageOf = (p: Place): Here | null => OF[p.screen] ?? null;
