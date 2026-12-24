// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Lets an image move, one at a time in a page: drawing a pool of them at every moment would be too much for most
// computers, and for the eye. A canvas comes over the still image and goes away again, so the still one never changes.
import type { Living } from './api';
import { LivingEngine } from './drawing/living';
import { moved } from './drawing/motion';
import { even, load } from './studio';

export type Moving = Pick<Living, 'tree' | 'motion'>;

const WIDEST = 1400; // dots
const SLOW = 28; // milliseconds between two moments: more, for a while, and the image is drawn less finely
const PATIENCE = 30; // slow moments before that
const COARSEST = 0.5;
const FADE = 600; // milliseconds, as in the style sheet

let engine: LivingEngine | undefined;
let photosIn = '';
let current: { stop: () => void } | null = null;
let fineness = 1;

/** Whether the device asks for less motion. */
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Bring whatever moves to rest. */
export const rest = (): void => current?.stop();

/** Let an image move in the element that holds it, until it is told to stop, another one moves, or the element goes. */
export function move(at: HTMLElement, { tree, motion }: Moving, photos: string[]): () => void {
  rest();
  const canvas = Object.assign(document.createElement('canvas'), { className: 'mover' });
  canvas.setAttribute('aria-hidden', 'true');
  let frame = 0;
  const mine = {
    stop: (): void => {
      if (current !== mine) return;
      current = null;
      cancelAnimationFrame(frame);
      canvas.classList.remove('on');
      setTimeout(() => canvas.remove(), FADE);
    },
  };
  current = mine;

  const run = async (): Promise<void> => {
    const pictures = await Promise.all(photos.map(load));
    if (current !== mine) return;
    engine ??= new LivingEngine();
    const e = engine;
    if (photos.length && photos.join() !== photosIn) {
      e.setPhotos(pictures);
      photosIn = photos.join();
    }
    await e.prepare([moved(tree, motion, 0)]);
    if (current !== mine) return;
    e.settle();
    at.append(canvas);
    const g = canvas.getContext('2d')!;
    const life = { ticks: 6 + 10 * motion.pace, stir: 0.002 + 0.006 * motion.reach };
    let [start, last, slow] = [0, 0, 0];
    const step = (now: number): void => {
      if (!at.isConnected) return mine.stop();
      frame = requestAnimationFrame(step);
      start ||= now;
      slow = last && now - last > SLOW ? slow + 1 : Math.max(0, slow - 1);
      last = now;
      if (slow > PATIENCE && fineness > COARSEST) [fineness, slow] = [fineness * 0.8, 0];
      const { clientWidth, clientHeight } = at;
      if (!clientWidth) return;
      const dots = Math.min(devicePixelRatio, WIDEST / clientWidth) * fineness;
      const [width, height] = [even(clientWidth * dots), even(clientHeight * dots)];
      const seconds = (now - start) / 1000;
      e.moment(moved(tree, motion, seconds), seconds, life, width, height);
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      g.drawImage(e.canvas, 0, 0);
      canvas.classList.add('on');
    };
    frame = requestAnimationFrame(step);
  };
  // an image that cannot move stays as it is
  run().catch(mine.stop);
  return mine.stop;
}

/** What makes an image move while the mouse is over it or the keyboard is on it. A finger only opens it. */
export const stirring = (on: boolean, image: Moving, photos: string[]) => {
  if (!on) return {};
  const wake = (e: { currentTarget: HTMLElement }): void => void (calm() || move(e.currentTarget, image, photos));
  return {
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => e.pointerType === 'mouse' && wake(e),
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => e.pointerType === 'mouse' && rest(),
    onFocus: (e: React.FocusEvent<HTMLElement>) => e.currentTarget.matches(':focus-visible') && wake(e),
    onBlur: rest,
  };
};
