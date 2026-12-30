// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What goes on in the mind of the animal one follows: a brain where its senses are joined to its urges, live, and the
// formula of the urge one touches, in its own words and in plain ones.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type Brain, SIGNS, type Way, beside, brain, draw } from '../brain';
import { clamp } from '../ecosystem/genes';
import { BORN_WITH, HEARD, SENSES, type Sense, type Thinking, type Thought, URGES, type Urge, isCall, long, rounded, said, strength } from '../ecosystem/mind';
import type { One } from '../ecosystem/near/living';
import type { Covered } from '../ecosystem/near/view';
import { pretty, standing } from '../formula';
import { Toned, useColumns, useSize } from '../pieces';
import { type Said, gauge, partAt, rule } from '../telling';
import { useWords } from '../words';

const HUNTS = URGES.indexOf('hunt');
const SETTLES = 5; // how fast what is shown follows what is felt, in a second

type Props = { one: One; onCover: (covered: Covered) => void; onShut: () => void };

export function Mind({ one: { id, mind, now, diet }, onCover, onShut }: Props) {
  const t = useWords();
  const say = t.life.mind;
  const urges = useMemo(() => mind.urges.map(rounded), [mind]);
  const idle = useMemo(() => (diet === 'grazers' ? [HUNTS] : []), [diet]); // it never hunts, whatever this one says
  // the urge with the most to say is open first
  const [urge, setUrge] = useState(() => urges.reduce((best: number, u, k) => (!idle.includes(k) && long(u) > long(urges[best]!) ? k : best), 0));
  const [way, setWay] = useState<Way | null>(null); // the part of its formula that is told
  const [over, setOver] = useState<{ urge: number; way: Way } | null>(null); // the node one rests on
  useEffect(() => (setWay(null), setOver(null), idle.includes(urge) ? setUrge(0) : undefined), [id, mind]); // eslint-disable-line

  const box = useRef<HTMLElement>(null);
  const [place, { width }] = useSize<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(0); // the names are measured again once the letters are there
  useEffect(() => void document.fonts.ready.then(() => setReady(1)), []);
  const its = useMemo((): Brain | null => (width ? brain({ ...mind, urges }, idle, Math.round(width), say) : null), [mind, urges, idle, width, say, ready]);

  // the island goes on in what is left of the screen
  useEffect(() => {
    const said = box.current!.parentElement!;
    const card = said.querySelector('.one'); // what is said of the animal, at the left; folded, it hides nothing
    const cover = (): void => {
      const { left, top } = box.current!.getBoundingClientRect();
      const before = card && !card.matches('.small') ? card.getBoundingClientRect().right : 0;
      const above = said.querySelector('.when')?.getBoundingClientRect().bottom ?? 0;
      onCover(left > innerWidth * 0.2 ? { right: innerWidth - left - before, bottom: 0 } : { right: 0, bottom: innerHeight - top - above });
    };
    cover();
    const sizes = new ResizeObserver(cover);
    for (const e of [card, box.current]) if (e) sizes.observe(e);
    addEventListener('resize', cover);
    return () => (sizes.disconnect(), removeEventListener('resize', cover), onCover({ right: 0, bottom: 0 }));
  }, [onCover]);

  // what it feels changes with each step of its life, and what is shown follows smoothly
  const latest = useRef(now);
  latest.current = now ?? latest.current;
  const shown = useRef<{ id: number; felt: number[]; rising: number[] } | null>(null);
  const lit = over ?? { urge, way };
  const state = useRef({ its, lit, urges });
  state.current = { its, lit, urges };
  useEffect(() => {
    let [frame, last] = [0, performance.now()];
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const next = (time: number): void => {
      frame = requestAnimationFrame(next);
      const dt = Math.min(0.1, Math.max(0, time - last) / 1000);
      last = time;
      const [{ its, lit, urges }, felt] = [state.current, latest.current];
      if (!its || !felt || !canvas.current) return;
      const was = shown.current?.id === id ? shown.current : null;
      const share = 1 - Math.exp(-SETTLES * dt);
      const near = (to: readonly number[], from?: number[]): number[] => to.map((v, k) => (from ? from[k]! + (v - from[k]!) * share : v));
      const now = { id, felt: near(felt.felt, was?.felt), rising: near(felt.rising, was?.rising) };
      shown.current = now;
      draw(canvas.current, its, { urges, now }, lit, calm ? 0 : time / 1000, calm ? 0 : dt);
      fill(box.current!, urges, now);
    };
    frame = requestAnimationFrame(next);
    return () => cancelAnimationFrame(frame);
  }, [id]);

  // a bar that has just come is filled before it is seen
  useLayoutEffect(() => void (shown.current?.id === id && fill(box.current!, urges, shown.current)));

  const wordOf = (part: Thought): string => (isCall(part) ? part[0] : typeof part === 'number' ? 'number' : part);
  const thought = urges[urge]!;
  const told = way && partAt(thought, way);
  const node = over && its?.nodes.find((n) => n.urge === over.urge && n.way.join() === over.way.join());
  const open = (urge: number, way: Way | null): void => (setUrge(urge), setWay(way));
  const first = BORN_WITH.urges[urge]!;
  return (
    <aside className="mind" aria-label={say.title} ref={box}>
      <header>
        <h2>{say.title}</h2>
        <button className="quiet" onClick={onShut}>
          {say.shut}
        </button>
      </header>
      <div className="brain" ref={place} style={{ height: its?.height }}>
        <canvas ref={canvas} role="img" aria-label={say.brain} />
        {its?.organs.map(
          (o) =>
            o.is === 'urge' &&
            o.lit && <button key={o.name} aria-label={say.formulaOf(say.urges[o.name]!)} aria-pressed={o.k === urge} style={{ left: o.x - 24, top: Math.min(o.y, o.tag.y) - 24, width: its.width - o.x + 20, height: 48 }} onClick={() => open(o.k, null)} />,
        )}
        {its?.nodes.map((n) => {
          const at = { urge: n.urge, way: n.way };
          const r = its.small ? 15 : 18;
          return (
            <button
              key={`${n.urge}:${n.way}`}
              data-node={n.part[0]}
              aria-label={say.nodeOf(SIGNS[n.part[0]]!, say.urges[URGES[n.urge]!]!)}
              style={{ left: n.x - r, top: n.y - r, width: 2 * r, height: 2 * r }}
              onPointerEnter={(e) => e.pointerType !== 'touch' && setOver(at)}
              onPointerLeave={(e) => e.pointerType !== 'touch' && setOver(null)}
              onFocus={(e) => e.target.matches(':focus-visible') && setOver(at)}
              onBlur={() => setOver(null)}
              onClick={() => (open(n.urge, n.way), setOver(at))}
            />
          );
        })}
        {its && node && <Note key={`${node.urge}:${node.way}`} brain={its} node={node} thought={urges[node.urge]!} />}
      </div>
      <div className="urge">
        <h3>{say.urges[URGES[urge]!]}</h3>
        <div>
          <Words thought={thought} way={way} onWord={setWay} />
          <p className="was">
            {said(thought) === said(first) ? say.same : <>{say.first} <code>{said(first)}</code></>}
          </p>
        </div>
        <div>
          <Rule urge={urge} thought={thought} way={way} />
          <div className="part-told">
            {told !== null && (
              <>
                <b>{said(isCall(told) ? told[0] : told)}</b>
                <span>{say.about[wordOf(told)]}</span>
                <Used part={told} used={mind.used} />
              </>
            )}
            <Level urge={urge} thought={thought} way={way} />
          </div>
        </div>
      </div>
    </aside>
  );
}

/** The mind that everyone comes ashore with, a little changed, at a moment when a hunter comes: for the guide. */
const SHOWN = { urges: [['less', 'hunger', 'flee'], ['max', 'hidden', 1], ['add', ['rising', 'danger'], 0.4], ['if', ['>', 'danger', 0.2], 1, 'company'], ['if', ['>', 'danger', 0.1], 0, 'tired']] as Thought[], used: SENSES.map(() => 0) };
const FEELS: Partial<Record<Sense | Urge, number>> = { hunger: 0.7, danger: 0.6, prey: 0.1, food: 0.4, company: 0.5, tired: 0.3, age: 0.3, hidden: 0.6, ripe: 0.2, flee: 0.5 };
const SCARED: Thinking = { felt: HEARD.map((s) => FEELS[s] ?? 0), rising: SENSES.map((s) => (s === 'danger' ? 0.5 : 0)) };
const FLEE = { urge: URGES.indexOf('flee'), way: null };
export function Example({ label }: { label?: string }) {
  const { mind: say } = useWords().life;
  const [place, { width }] = useSize<HTMLSpanElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const its = useMemo(() => (width ? brain(SHOWN, [], Math.round(width), say) : null), [width, say]);
  useEffect(() => {
    if (!its) return;
    const paint = (): void => void (canvas.current && draw(canvas.current, its, { urges: SHOWN.urges, now: SCARED }, FLEE, 0, 0));
    paint();
    void document.fonts.ready.then(paint);
  }, [its]);
  return (
    <span className="brain example" ref={place} style={{ height: its?.height }}>
      <canvas ref={canvas} role={label ? 'img' : undefined} aria-label={label} />
    </span>
  );
}

/** Which part a bar shows: the urge, then the way to it. */
const partName = (urge: number, way: Way | null): string => [urge, ...(way ?? [])].join('.');
const partOf = (urges: readonly Thought[], name: string): Thought => {
  const [urge, ...way] = name.split('.').map(Number) as [number, ...number[]];
  return partAt(urges[urge]!, way);
};

/** Every bar, as long as its part is strong. */
function fill(box: HTMLElement, urges: readonly Thought[], now: Thinking): void {
  for (const bar of box.querySelectorAll<HTMLElement>('[data-part]')) bar.style.width = `${(100 * clamp(strength(partOf(urges, bar.dataset.part!), now))).toFixed(1)}%`;
}

type Part = { urge: number; thought: Thought; way: Way | null };
const Told = ({ said }: { said: Said }) => said.map(({ text, tone }, k) => (tone ? <em key={k} className={`of-${tone}`}>{text}</em> : text));
function Rule({ urge, thought, way }: Part) {
  const { telling } = useWords().life.mind;
  return rule(URGES[urge]!, thought, way, telling).map((s, k) => <p key={k}><Told said={s} /></p>);
}
/** How strong the urge is now, or the part of it that is told. */
function Level({ urge, thought, way }: Part) {
  const { telling } = useWords().life.mind;
  return (
    <div className="level">
      <small><Told said={gauge(URGES[urge]!, thought, way, telling)} /></small>
      <span className="bar"><i data-part={partName(urge, way)} /></span>
    </div>
  );
}
/** A sense that feels change more than what stays the same. */
function Used({ part, used }: { part: Thought; used: readonly number[] }) {
  const say = useWords().life.mind;
  const much = Math.round(100 * (used[SENSES.indexOf(part as Sense)] ?? 0));
  return much > 0 && <span>{say.used(much)}</span>;
}

/** What a node does, beside it: the rule it is part of. */
function Note({ brain, node, thought }: { brain: Brain; node: Brain['nodes'][number]; thought: Thought }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ x: 0, y: 0 });
  useLayoutEffect(() => {
    const note = ref.current!;
    // in the part of the brain that is in sight: on a phone, only some of it is
    const [{ top }, sheet] = [note.parentElement!.getBoundingClientRect(), note.closest('.mind')!];
    const [from, to] = [sheet.querySelector('header')!.getBoundingClientRect().bottom - top, sheet.getBoundingClientRect().bottom - top];
    setAt(beside(brain, node, note.offsetWidth, note.offsetHeight, Math.max(0, from), Math.min(brain.height, to)));
  }, [brain, node]);
  return (
    <div className="note" role="status" ref={ref} style={{ left: at.x, top: at.y }}>
      <Rule urge={node.urge} thought={thought} way={node.way} />
      <Level urge={node.urge} thought={thought} way={node.way} />
    </div>
  );
}

/** The formula of an urge. Resting on a word, or touching it, tells what it does. */
function Words({ thought, way, onWord }: { thought: Thought; way: Way | null; onWord: (way: Way) => void }) {
  const t = useWords();
  const [ref, { width }] = useSize<HTMLPreElement>();
  const columns = useColumns(ref, width);
  const text = said(thought);
  // the words of a part are counted from none after its name, in the language of images
  const all = useMemo(() => standing(text).map((s) => ({ ...s, way: s.path ? s.path.split('.').map((k) => Number(k) + 1) : [] })), [text]);
  const its = way && all.find((s) => s.way.join() === way.join());
  return (
    <pre className="formula" ref={ref} aria-label={t.formula}>
      <Toned
        text={pretty(text, columns)}
        mark={[0, 0]}
        each={(w, n) => {
          const covered = its && n >= its.from && n < its.to && 'covered';
          if (w.kind === 'bracket') return { className: covered || undefined };
          const s = all[n]!;
          const tell = (): void => onWord(s.way);
          return { className: [covered, s === its || (its && s.way.join() === its.way.join()) ? 'told' : false].filter(Boolean).join(' '), 'data-word': n, role: 'button', tabIndex: 0, onClick: tell, onPointerEnter: (e) => e.pointerType !== 'touch' && tell(), onKeyDown: (e) => e.key === 'Enter' && tell() };
        }}
      />
    </pre>
  );
}
