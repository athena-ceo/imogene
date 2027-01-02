// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The images of a generation, or the portraits of all that lives somewhere: all together, then as a flower around the one that was touched. The same view shows that
// one alone, as large as it can be, and the family tree it comes from. Images are never taken away and put back: they move.
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type Spots, alone, descent, flower, head, kinOf, neighbour, petalsOf } from '../arrange';
import { Drift } from '../drift';
import { rest } from '../mover';
import { useSize } from '../pieces';
import { useWords } from '../words';
import { Sign } from './Choosing';

export type Way = 'flower' | 'alone' | 'tree';
/** What one cell of it is, whatever is drawn there. */
export type Cell = { id: string; parents: string[] };

type Props<C extends Cell> = {
  name: string;
  cells: C[];
  /** What is drawn in one of them, so large. */
  draw: (cell: C, width: number, height: number, alone: boolean) => ReactNode;
  /** What to call looking at one, and choosing it. */
  says: (cell: C) => { look: string; choose: string };
  /** What it does under the mouse. */
  stirs?: (cell: C) => object;
  shape: number;
  even?: boolean;
  heart: string | null; // the image that was touched, while there is one
  way: Way;
  family?: C[] | null; // of the heart, itself first
  as?: number; // the shape of the one that is alone
  chosen: readonly string[] | null; // null where there is nothing to choose
  /** No other can be chosen. */
  full?: boolean;
  /** Lets the heart move where it lies, until it is told to stop, if it can. `lively` is what that depends on. */
  live?: (at: HTMLElement, heart: C) => () => void;
  lively?: string;
  onLook: (id: string) => void;
  onChoose: (id: string) => void;
  onLarger?: () => void;
  onLess: () => void; // one step back
};

const NOWHERE: Spots = new Map();
const TURNED = 8; // dots a finger may slip without meaning to drag
const SWIPED = 40;
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Whether what is typed goes to a field, which has its own use for the arrows. */
const writing = (e: Event): boolean => !!(e.target as Element | null)?.closest?.('input,textarea,select,.formula');

export function Flower<C extends Cell>({ name, cells, draw, says, stirs, shape, even, heart, way, family, as, chosen, full, live, lively, onLook, onChoose, onLarger, onLess }: Props<C>) {
  const t = useWords();
  const [ref, size] = useSize<HTMLElement>();
  const links = useRef<SVGSVGElement>(null);
  const [calmed, settle] = useState(0); // how many times everything came to rest
  const [fine, setFine] = useState<ReadonlyMap<string, [number, number]>>(new Map()); // the size each image is drawn at
  const petals = useRef<{ heart: string; around: string[]; turn: number } | null>(null);
  const goal = useRef<Spots>(NOWHERE);
  const joined = useRef<[string, string][]>([]);
  const field = { ...size, shape, even };

  const [drift] = useState(
    () =>
      new Drift(
        (at) => {
          const lines = joined.current.flatMap(([child, parent]) => {
            const [c, p] = [at.get(child), at.get(parent)];
            if (!c || !p) return [];
            const y = (c.y + p.y) / 2;
            return `<path d="M${c.x} ${c.y}C${c.x} ${y} ${p.x} ${y} ${p.x} ${p.y}" stroke-width="${Math.max(2, Math.min(4, p.w / 26))}" opacity="${p.seen}"/>`;
          });
          if (links.current) links.current.innerHTML = lines.join('');
        },
        (at) => {
          settle((n) => n + 1);
          // drawn again where it has become much larger or smaller, or of another shape
          setFine(
            (was) =>
              new Map(
                [...at].map(([id, s]): [string, [number, number]] => {
                  const [w, h] = was.get(id) ?? [0, 0];
                  const good = w > s.w * 0.9 && w < s.w * 2.5 && Math.abs(w / h / (s.w / s.h) - 1) < 0.02;
                  return [id, good ? [w, h] : [s.w, s.h]];
                }),
              ),
          );
        },
      ),
  );
  useEffect(() => () => drift.end(), [drift]);

  const ids = cells.map((c) => c.id);
  const everyone = useRef(new Map<string, C>()); // also those that are leaving
  for (const c of [...(family ?? []), ...cells]) everyone.current.set(c.id, c);
  const kin = kinOf(family ?? []);

  const layOut = (): Spots => {
    if (!heart) return head(ids, field);
    if (way === 'tree') return descent(heart, kin, field);
    const { around, turn } = petals.current!;
    return way === 'alone' ? alone(heart, around, turn, field, as) : flower(heart, around, turn, field);
  };
  const aim = useMemo((): Spots => {
    if (!size.width || !size.height || !cells.length) return NOWHERE;
    const was = petals.current;
    if (!heart) petals.current = null;
    else if (!was || was.around.length !== ids.length - 1 || !ids.every((id) => id === was.heart || was.around.includes(id)))
      petals.current = { heart, around: petalsOf(ids, heart, field), turn: 0 };
    // the one that was the heart takes the place of the one that is, and nobody else moves
    else if (was.heart !== heart) petals.current = { ...was, heart, around: was.around.map((id) => (id === heart ? was.heart : id)) };
    return layOut();
    // eslint-disable-next-line
  }, [size.width, size.height, shape, ids.join(), heart, way, as, way === 'tree' && family]);

  const before = ref.current?.getBoundingClientRect(); // an open flower may have more of the screen, and starts from where it was
  useLayoutEffect(() => {
    const after = ref.current!.getBoundingClientRect();
    if (before) drift.shift(before.left - after.left, before.top - after.top);
  }, [!heart]); // eslint-disable-line
  const send = (spots: Spots): void => {
    goal.current = spots;
    joined.current = way === 'tree' ? [...spots.keys()].flatMap((c) => kin.parents(c).map((p): [string, string] => [c, p])) : [];
    drift.aim(spots, { x: size.width / 2, y: size.height / 2 }, way === 'tree' ? null : heart);
  };
  const led = useRef('');
  useLayoutEffect(() => {
    if (aim !== NOWHERE) send(aim);
    // the keyboard follows the heart when there is another, unless it is somewhere else in the page; a new size alone leaves it on its petal
    const held = document.activeElement;
    const to = `${heart} ${way}`;
    const comes = led.current !== to;
    led.current = to;
    if (heart && (!held || held === document.body || (comes && ref.current!.contains(held)))) ref.current!.querySelector<HTMLElement>('.heart .look')?.focus({ preventScroll: true });
  }, [aim]); // eslint-disable-line

  useEffect(() => {
    if (!heart || way === 'tree' || !live || drift.moving()) return;
    const at = ref.current!.querySelector<HTMLElement>('.heart .look');
    if (at) return live(at, everyone.current.get(heart)!);
  }, [calmed, heart, way, !live, lively]); // eslint-disable-line

  // ---- by finger, mouse and key

  const held = useRef<{ x: number; y: number; turn: number } | null>(null);
  const dragged = useRef(false);
  const angle = (x: number, y: number): number => {
    const box = ref.current!.getBoundingClientRect();
    return Math.atan2(y - box.top - box.height / 2, x - box.left - box.width / 2) / (2 * Math.PI);
  };
  const next = (by: number): void => onLook(ids[(ids.indexOf(heart!) + by + ids.length) % ids.length]!);
  const latest = useRef({ drag: (_: PointerEvent): void => undefined, drop: (_: PointerEvent): void => undefined, key: (_: KeyboardEvent): void => undefined });
  latest.current = {
    drag: (e) => {
      const from = held.current;
      if (!from || (!dragged.current && Math.hypot(e.clientX - from.x, e.clientY - from.y) < TURNED)) return;
      dragged.current = true;
      if (way !== 'flower' || !petals.current) return;
      const by = angle(e.clientX, e.clientY) - angle(from.x, from.y);
      petals.current.turn = from.turn + by - Math.round(by);
      send(layOut());
    },
    drop: (e) => {
      const from = held.current;
      held.current = null;
      if (from && way === 'alone' && e.type === 'pointerup' && Math.abs(e.clientX - from.x) > SWIPED) next(e.clientX < from.x ? 1 : -1);
    },
    key: (e) => {
      if (!heart || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') return onLess();
      const to = ARROWS[e.key];
      if (!to || writing(e) || way === 'tree') return;
      e.preventDefault();
      if (way === 'alone') return void (to[0] && next(to[0]));
      const found = neighbour(goal.current, heart, to);
      if (found) onLook(found);
    },
  };
  useEffect(() => {
    const stop = new AbortController();
    const { signal } = stop;
    addEventListener('pointermove', (e) => latest.current.drag(e), { signal });
    for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, (e) => latest.current.drop(e), { signal });
    addEventListener('keydown', (e) => latest.current.key(e), { signal });
    return () => stop.abort();
  }, []);

  /** What a press does, unless it was the end of a drag, or the second of two that were quick: that one was meant for what was there before. */
  const press = (what: () => void) => (e: React.MouseEvent): void => {
    e.stopPropagation();
    if (e.detail > 1 || (e.detail && dragged.current)) return;
    what();
  };

  const there = [...new Set([...ids, ...aim.keys(), ...drift.seen()])].filter((id) => everyone.current.has(id) && (aim.has(id) || drift.seen().includes(id)));
  return (
    <section
      className={`pool ${heart ? way : 'together'}`}
      ref={ref}
      aria-label={name}
      onPointerDown={(e) => {
        dragged.current = false;
        held.current = heart ? { x: e.clientX, y: e.clientY, turn: petals.current?.turn ?? 0 } : null;
      }}
      onClick={press(() => heart && way !== 'alone' && onLess())}
    >
      <svg ref={links} aria-hidden="true" />
      {there.map((id) => {
        const cell = everyone.current.get(id)!;
        const [here, large] = [id === heart, way === 'alone'];
        const mine = !!chosen && ids.includes(id);
        const picked = mine && chosen.includes(id);
        const chooses = mine && here && way === 'flower';
        const [w, h] = fine.get(id) ?? [aim.get(id)?.w ?? 0, aim.get(id)?.h ?? 0];
        const { look, choose } = says(cell);
        const classes = (kind: string): string => [kind, 'living', here && 'heart', picked && 'chosen'].filter(Boolean).join(' ');
        const gone = !aim.has(id) || (large && !here);
        return (
          <Fragment key={id}>
            <div ref={(e) => drift.hold(id, e)} className={classes('cell')} inert={gone}>
              <button
                className="look"
                aria-label={chooses ? choose : look}
                title={stirs ? undefined : look}
                aria-pressed={chooses ? picked : undefined}
                aria-disabled={(here && large) || (chooses && full && !picked) ? true : undefined}
                {...(!heart && stirs?.(cell))}
                onClick={press(() => {
                  if (here && large) return; // it is there to be looked at
                  if (chooses) return onChoose(id);
                  rest();
                  onLook(id);
                })}
              >
                {draw(cell, w, h, here && large)}
              </button>
              {here && onLarger && way !== 'tree' && (
                <button className="larger" aria-label={large ? t.toFlower : t.larger} title={large ? t.toFlower : t.larger} onClick={press(large ? onLess : onLarger)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={large ? 'M19 10h-5V5M14 10l7-7M5 14h5v5M10 14l-7 7' : 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7'} />
                  </svg>
                </button>
              )}
            </div>
            {/* on the heart, which chooses too, it only shows whether it is chosen */}
            {mine && (
              <div ref={(e) => drift.hold(id, e, true)} className={classes('budding')} inert={gone}>
                <button className="bud" aria-label={choose} aria-pressed={picked} aria-hidden={here || undefined} tabIndex={here ? -1 : undefined} disabled={full && !picked} onClick={(e) => (e.stopPropagation(), onChoose(id))}>
                  <Sign on={picked} />
                </button>
              </div>
            )}
          </Fragment>
        );
      })}
    </section>
  );
}
