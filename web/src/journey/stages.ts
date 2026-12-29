// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The parts of Imogene in the order they feed each other: what someone has of each, and what draws them on.
import type { Journey } from '../api';
import { type Place, album, island, life, menagerie } from '../place';

export const STAGES = ['images', 'creatures', 'island', 'life', 'album'] as const;
export type Stage = (typeof STAGES)[number];

/** Whether someone has something of their own there. */
export const has = (j: Journey): Record<Stage, boolean> => ({ images: j.kept > 0, creatures: !!j.creature, island: j.shaped, life: j.alive, album: j.portraits > 0 });

/** Where each part opens. Without an account, one goes on from the last images. */
export const opens = (j: Journey, account: boolean): Record<Stage, Place> => ({
  images: account ? { screen: 'garden', kept: j.kept > 0 } : j.image ? { screen: 'pool', evolution: j.image.evolution, generation: null, image: null } : { screen: 'start' },
  creatures: menagerie(),
  island: island(),
  life: life(),
  album: album(),
});

/** What is said on the button of a step. */
export type Step = 'images' | 'choose' | 'creatures' | 'island' | 'life' | 'changed' | 'more';
/** The one step that is held out to someone, on the part it belongs to. None of the others is closed. */
export function next(j: Journey): { on: Stage; say: Step; to: Place } {
  const own = has(j);
  // what the island made comes before all that could be made next
  if (j.changed) return { on: 'life', say: 'changed', to: life(null, { family: j.changed.line }) };
  if (!j.image) return { on: 'images', say: 'images', to: { screen: 'start' } };
  if (!own.images) return { on: 'images', say: 'choose', to: { screen: 'pool', evolution: j.image.evolution, generation: null, image: null } };
  if (!own.creatures) return { on: 'creatures', say: 'creatures', to: { screen: 'keep', image: j.image.id } };
  // another land would end the life on the one there is
  if (!own.island && !own.life) return { on: 'island', say: 'island', to: island({ reshape: { from: j.image.id } }) };
  if (!own.life) return { on: 'life', say: 'life', to: life() };
  return { on: 'images', say: 'more', to: { screen: 'start' } };
}

const OF: Partial<Record<Place['screen'], Stage>> = { start: 'images', pool: 'images', garden: 'images', keep: 'images', return: 'images', genes: 'images', pond: 'images', playground: 'images', menagerie: 'creatures', descent: 'creatures', island: 'island', life: 'life', portrait: 'album', album: 'album' };
/** The part that a screen belongs to. */
export const stageOf = (p: Place): Stage | null => OF[p.screen] ?? null;
