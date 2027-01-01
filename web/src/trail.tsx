// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The way one came: how each page was left, and the one button that leads back along it.
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { Tree } from './drawing/plan';
import { useMine } from './journey/mine';
import { Organism } from './journey/Organism';
import { stageOf } from './journey/stages';
import { membrane, outline } from './membrane';
import { Link, Picture } from './pieces';
import { type Place, above, cameFrom, step } from './place';
import { type Words, useWords } from './words';

const left = new Map<string, unknown>();
const listeners = new Set<() => void>();
const listen = (l: () => void): (() => void) => (listeners.add(l), () => void listeners.delete(l));
function leave(key: string, value: unknown): void {
  left.set(key, value);
  listeners.forEach((l) => l());
}

/** Something that is found again as it was left, by what it belongs to. It lasts as long as Imogene stays open. */
export function useLeft<T>(key: string, first: T): [T, (next: T | ((was: T) => T)) => void] {
  const start = useMemo(() => first, [key]); // eslint-disable-line -- the same one at every drawing, whatever is written there
  const now = (): T => (left.has(key) ? left.get(key) : start) as T;
  return [useSyncExternalStore(listen, now), (next) => leave(key, typeof next === 'function' ? (next as (was: T) => T)(now()) : next)];
}

/** The same, on the page one is on: another page at the same address has its own. */
export const useLeftHere = <T,>(name: string, first: T) => useLeft(`${step().id} ${name}`, first);

const PATIENCE = 3000; // milliseconds: what a page shows may have to come from the server first
const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** Put something back where it was scrolled to, once there is enough of it, and remember where it goes from then on. */
function hold(at: Element, key: string): () => void {
  const wanted = left.get(key) as { top: number; left: number } | undefined;
  const until = performance.now() + PATIENCE;
  const stop = new AbortController();
  let [settled, frame] = [!wanted, 0];
  const aim = (): void => {
    if (settled) return;
    at.scrollTo({ ...wanted!, behavior: 'instant' });
    settled = (Math.abs(at.scrollTop - wanted!.top) < 2 && Math.abs(at.scrollLeft - wanted!.left) < 2) || performance.now() > until;
    frame = requestAnimationFrame(aim);
  };
  aim();
  for (const hand of HANDS) addEventListener(hand, () => (settled = true), { signal: stop.signal, passive: true, capture: true });
  const target = at === document.scrollingElement ? document : at;
  target.addEventListener('scroll', () => settled && left.set(key, { top: at.scrollTop, left: at.scrollLeft }), { signal: stop.signal, passive: true });
  return () => {
    cancelAnimationFrame(frame);
    stop.abort();
  };
}

/** An element that is found again scrolled as it was left, once it is `ready`. */
export function useHeld(ref: RefObject<HTMLElement | null>, name: string, ready = true): void {
  const { id } = step();
  useLayoutEffect(() => (ready && ref.current ? hold(ref.current, `${id} ${name}`) : undefined), [id, name, ready]); // eslint-disable-line
}

/** The page itself: a new one opens at its top, and one that was left is found again as it was. */
export function useHeldPage(): void {
  const { id } = step();
  const { pathname } = location;
  const was = useRef(pathname);
  useLayoutEffect(() => {
    history.scrollRestoration = 'manual';
    if (was.current !== pathname) scrollTo({ top: 0, behavior: 'instant' });
    was.current = pathname;
    return hold(document.scrollingElement!, `${id} page`);
  }, [id, pathname]);
}

/** Whether one has been on this page before and comes back to it, so that it is found as it was left. */
export function useReturning(): boolean {
  return useMemo(() => left.has(`${step().id} page`), []);
}

/** What a page is known by from the next one: its picture, its number, and where it leads when nothing is before it. */
type Sign = { tree?: Tree; photos?: string[]; generation?: number; above?: Place };
const signOf = (id: string): string => `${id} sign`;
export function useSign(sign: Sign | null): void {
  const { id } = step();
  useEffect(() => {
    if (sign) leave(signOf(id), sign);
  }, [id, sign?.tree, sign?.photos?.join(), sign?.generation]); // eslint-disable-line
}

function called(p: Place, sign: Sign | undefined, { way }: Words): string {
  if (p.screen === 'pool') {
    if (p.aside) return way.aside;
    if (p.tree) return way.tree;
    return p.image ? way.image : sign?.generation ? way.generation(sign.generation) : way.images;
  }
  if (p.screen === 'genes') return p.gene ? way.gene(p.gene) : way.genes;
  if (p.screen === 'menagerie') return p.litter !== undefined ? way.bred : p.young ? way.young : way.menagerie;
  if (p.screen === 'island') return p.reshape ? way.reshape : way.island;
  return way[p.screen];
}

/** Back to where one came from. It is not there where nothing is before. */
export function WayBack({ place }: { place: Place }) {
  const t = useWords();
  const { journey } = useMine();
  const { id, from } = step();
  const [own] = useLeft<Sign | undefined>(signOf(id), undefined);
  const [sign] = useLeft<Sign | undefined>(signOf(from?.id ?? ''), undefined);
  const to = cameFrom() ?? own?.above ?? above(place);
  if (!to) return null;
  const stage = stageOf(to);
  const name = called(to, sign, t);
  return (
    <Link className="way-back" to={to} instead={!from} aria-label={name}>
      <svg viewBox="0 0 14 22" aria-hidden="true">
        <path d="M11 3 3 11l8 8" />
      </svg>
      {sign?.tree ? (
        <span className="organ" style={{ borderRadius: outline(membrane(from!.id)) }}>
          <Picture tree={sign.tree} width={44} height={36} photos={sign.photos ?? []} />
        </span>
      ) : (
        journey && stage && <Organism stage={stage} size={36} />
      )}
      <span>{name}</span>
    </Link>
  );
}
