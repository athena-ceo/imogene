// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Where a creature comes from: its family as a tree, from the first ancestors to the youngest.
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { type Stand, line, stand } from '../creatures/family';
import { type Home, type Kind, gather, relatives, remember } from '../creatures/home';
import type { Sitter } from '../creatures/portraits';
import { membrane, outline } from '../membrane';
import { Link, Trouble, Waiting, useMe, useSize, useGathered, useWork } from '../pieces';
import { descent, go, menagerie } from '../place';
import { useWords } from '../words';
import { anySeed } from '../world/land';
import { Outside } from './Garden';
import { useBodies } from './Menagerie';

const WIDE = 600; // from there the generations go from left to right, and below it from top to bottom
const NAMED = 44; // the room a name takes under a portrait

/** It needs an account, as the garden does. */
export function Descent({ creature }: { creature: string }) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Family of={creature} /> : <Outside />;
}

function Family({ of }: { of: string }) {
  const t = useWords();
  const say = t.menagerie;
  const { busy, trouble, work } = useWork();
  const [home, setHome] = useGathered(gather, work);
  const all = useMemo(() => (home ? relatives(of, home, t) : []), [home, of, t]);
  const chosen = all.find((k) => k.key === of);
  useEffect(() => {
    if (home && !chosen) go(menagerie(), true); // an address that leads nowhere, or no longer
  }, [home, chosen]);
  const faces = useFaces(all, home);

  if (!home || !chosen)
    return (
      <main className="descent">
        <Trouble with={trouble} />
        <Waiting when={!trouble} />
      </main>
    );
  const kept = !chosen.beast || chosen.beast.kept;
  const bringBack = (): void =>
    void work(async () => {
      const beast = await remember(chosen, { kept: true });
      setHome({ ...home, beasts: home.beasts.map((b) => (b.id === beast.id ? beast : b)) });
    });
  const breed = (): void =>
    void work(async () => {
      if (!chosen.beast) await remember(chosen, {});
      go(menagerie(null, { of: [chosen.key], seed: anySeed() }));
    });
  return (
    <main className="descent">
      <nav className="tabs">
        <Link to={menagerie()}>{say.back}</Link>
      </nav>
      <h2>{say.originOf(chosen.name)}</h2>
      <Trouble with={trouble} />
      <Tree all={all} chosen={chosen} faces={faces} />
      <aside aria-live="polite">
        <span className="face">{faces[chosen.key] && <img src={faces[chosen.key]} alt="" />}</span>
        <h3>{chosen.name}</h3>
        <p>
          {chosen.parents.length ? say.childOf : say.oneOfFirst}
          {chosen.parents.map((p, i) => (
            <span key={p}>
              {i ? ` ${say.and} ` : ' '}
              <button onClick={() => go(descent(p), true)}>{all.find((k) => k.key === p)!.name}</button>
            </span>
          ))}
        </p>
        {!kept && <p>{say.gone}</p>}
        <div className="acts">
          <button className="go" disabled={busy} onClick={kept ? () => go(menagerie(chosen.key)) : bringBack}>
            {kept ? say.visit : say.bringBack}
          </button>
          <button className="quiet" disabled={busy} onClick={breed}>
            {say.seeYoung}
          </button>
        </div>
      </aside>
    </main>
  );
}

function Tree({ all, chosen, faces }: { all: Kind[]; chosen: Kind; faces: Record<string, string> }) {
  const [ref, { width: W, height: H }] = useSize<HTMLDivElement>();
  const here = useRef<HTMLButtonElement>(null);
  const mine = useMemo(() => line(chosen.key, all), [chosen, all]);
  const { stands, stems, generations, wide } = useMemo(() => stand(all), [all]);
  const lying = W >= WIDE;
  useEffect(() => {
    const [frame, one] = [ref.current, here.current];
    if (!frame || !one) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // the tree alone moves, not the page
    frame.scrollTo({ left: one.offsetLeft + (one.offsetWidth - frame.clientWidth) / 2, top: one.offsetTop + (one.offsetHeight - frame.clientHeight) / 2, behavior: still ? 'auto' : 'smooth' });
  }, [chosen.key, lying, W > 0]); // eslint-disable-line

  const size = lying ? 128 : 88;
  // as much room as there is, but relatives stay near one another
  const share = (room: number, many: number, least: number, most: number): number => Math.max(least, Math.min(most, room / many));
  const along = lying ? share(W, generations, size * 1.5, size * 2.6) : share(H, generations, size * 1.75, size * 2.2);
  const across = lying ? share(H, wide, size + NAMED + 10, size * 2) : share(W, wide, size + 18, size * 1.9);
  const [long, broad] = [along * generations, across * wide];
  const [width, height] = lying ? [long, broad] : [broad, long];
  const spot = ({ generation, across: c }: Stand): { x: number; y: number } => {
    const [a, b] = [(generation + 0.5) * along, (c + 0.5) * across];
    return lying ? { x: a, y: b } : { x: b, y: a };
  };
  const paths = stems.map(({ from, to, way }) => {
    const [first, ...rest] = [stands.get(from)!, ...way, stands.get(to)!].map(spot) as [ReturnType<typeof spot>, ...ReturnType<typeof spot>[]];
    let a = first;
    const curves = rest.map((b) => {
      const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      const curve = `C${lying ? `${x} ${a.y} ${x} ${b.y}` : `${a.x} ${y} ${b.x} ${y}`} ${b.x} ${b.y}`;
      a = b;
      return curve;
    });
    return { key: `${from} ${to}`, on: mine.has(to), d: `M${first.x} ${first.y}${curves.join('')}` };
  });
  return (
    <div className="lineal" ref={ref}>
      {W > 0 && (
        <div style={{ width, height, '--size': `${size}px` } as CSSProperties}>
          <svg aria-hidden="true">
            {paths
              .sort((a, b) => Number(a.on) - Number(b.on))
              .map((s) => (
                <path key={s.key} className={s.on ? 'on' : ''} d={s.d} />
              ))}
          </svg>
          {all.map((k) => {
            const { x, y } = spot(stands.get(k.key)!);
            const state = [mine.has(k.key) ? 'line' : 'off', k.beast && !k.beast.kept && 'gone'].filter(Boolean).join(' ');
            return (
              <button key={k.key} ref={k === chosen ? here : undefined} className={state} aria-pressed={k === chosen} style={{ left: x, top: y }} onClick={() => go(descent(k.key), true)}>
                <span className="face" style={{ borderRadius: outline(membrane(k.key)) }}>
                  {faces[k.key] && <img src={faces[k.key]} alt="" />}
                </span>
                <b>{k.name}</b>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const taken = new Map<string, string>(); // portraits, for as long as the page is open: a creature never changes but for its skin

/** The portraits of these creatures, as they are taken. */
function useFaces(all: Kind[], home: Home | null): Record<string, string> {
  const [, setCount] = useState(0);
  const as = (k: Kind): string => `${k.key} ${k.skin.id}`;
  const missing = useMemo(() => all.filter((k) => !taken.has(as(k))), [all]);
  const bodies = useBodies(missing, null, home?.wardrobe);
  const ready = missing.length > 0 && missing.every((k) => bodies[k.key]);
  useEffect(() => {
    if (!ready) return;
    const gone = new AbortController();
    const sitters = missing.filter((k) => !taken.has(as(k))).map((k): Sitter => ({ key: as(k), born: bodies[k.key]!, skin: k.skin }));
    void Promise.all([import('../creatures/portraits'), import('../creatures/shore')])
      .then(([{ portraits }, { shore }]) => portraits(shore(home!.beach), sitters, (key, url) => (taken.set(key, url), setCount((n) => n + 1)), gone.signal))
      .catch((e: unknown) => console.error(e)); // the tree can be read without them
    return () => gone.abort();
  }, [ready, missing]); // eslint-disable-line
  return Object.fromEntries(all.flatMap((k) => (taken.has(as(k)) ? [[k.key, taken.get(as(k))!]] : [])));
}
