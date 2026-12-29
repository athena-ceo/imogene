// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The warm pond: parts of images that did well float there until another image takes them in.
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { type Kept, type Living, type Symbiont, api } from '../api';
import { Formula } from '../Explained';
import { membrane, outline } from '../membrane';
import { calm } from '../mover';
import { type Tone, propose, tone } from '../naming';
import { Link, Picture, SureButton, Trouble, Waiting, useGathered, useSize, useWork } from '../pieces';
import { photoOf } from '../photo';
import { go, pond } from '../place';
import { FLAT, type Spot, float, stir } from '../pond';
import { pixels } from '../studio';
import { useSign } from '../trail';
import { type Words, useWords } from '../words';
import { Sides } from './Garden';
import { photosOf } from './Pool';

const NONE: string[] = [];
const AROUND = 4; // images shown around the one that is open
const LETTER = 'https://epsilon.ac.uk/view/dcp-data/letters/DCP-LETT-7471';
/** The opening clause alone: it is the only one that was checked word for word (2026-12-29). */
const QUOTE = '“But if (& oh what a big if) we could conceive in some warm little pond with all sorts of ammonia & phosphoric salts…”';

/** What Darwin wrote, and to whom. */
export function Letter() {
  const { letter } = useWords().pond;
  return (
    <>
      <blockquote lang="en">{QUOTE}</blockquote>
      <p>
        {letter.who} <a href={LETTER}>{letter.read}</a>
      </p>
      <p className="fine">{letter.symbionts}</p>
    </>
  );
}

type Found = { all: Symbiont[]; tones: Record<string, Tone> };
async function gather(all: Symbiont[]): Promise<Found> {
  const tones: Found['tones'] = {};
  for (const s of all) tones[s.id] = tone(await pixels(s.image.tree, NONE));
  return { all, tones };
}

/** A name for each, from what it draws and its colour, never the same twice. */
function called({ all, tones }: Found, t: Words): Record<string, string> {
  const names: Record<string, string> = {};
  for (const s of all) names[s.id] = propose(t.naming, s.image.tree, tones[s.id]!, s.id, Object.values(names));
  return names;
}

export function Pond({ symbiont }: { symbiont: string | null }) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [found, setFound] = useGathered(async () => gather((await stir()) ?? (await api.pond())), work);
  const names = useMemo(() => (found ? called(found, t) : {}), [found, t]);
  const letter = useRef<HTMLDialogElement>(null);
  const open = found?.all.find((s) => s.id === symbiont) ?? null;
  useSign(open ? { tree: open.image.tree, photos: NONE } : null);
  const takeOut = (id: string): void =>
    void work(async () => {
      await api.takeOut(id);
      setFound((now) => now && { ...now, all: now.all.filter((s) => s.id !== id) });
      go(pond(), true);
    });
  return (
    <main className="pond-of">
      <Sides at="pond" />
      <div className="pond-top">
        <h2>
          <button aria-haspopup="dialog" onClick={() => letter.current!.showModal()}>
            {t.pond.title}
          </button>
        </h2>
        <p>{t.pond.lead}</p>
      </div>
      <Trouble with={trouble} />
      <div className="pond-stage">
        <Water found={found} names={names} open={open} />
        <div className="pond-side" aria-live="polite">
          {open ? (
            <Open key={open.id} one={open} name={names[open.id]!} onTakeOut={() => takeOut(open.id)} />
          ) : (
            found && (
              <>
                <h2>{t.pond.many(found.all.length)}</h2>
                <p>{found.all.length ? t.pond.touch : t.pond.empty}</p>
              </>
            )
          )}
        </div>
      </div>
      <div className="pond-ways">
        {t.pond.ways.map(([title, ...text]) => (
          <section key={title}>
            <h3>{title}</h3>
            {text.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
        ))}
      </div>
      <dialog className="goodbye letter" ref={letter} aria-label={t.pond.letter.title}>
        <Letter />
        <button className="quiet" onClick={() => letter.current!.close()}>
          {t.pond.close}
        </button>
      </dialog>
      <Waiting when={busy && !found} />
    </main>
  );
}

/** The pond itself. One that is open comes to the middle with images it lives in, and the others make room below. */
function Water({ found, names, open }: { found: Found | null; names: Record<string, string>; open: Symbiont | null }) {
  const t = useWords();
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const all = found?.all ?? [];
  const small = width < 620;
  const spots = useMemo(() => float(all.map((s) => s.living), width, height), [found, width, height]); // eslint-disable-line
  const at = useRef(new Map<string, Spot>()); // where each one is now, on its way to where it goes
  const [ring, setRing] = useState<{ x: number; y: number; n: number } | null>(null);
  const hosts = open ? open.hosts.slice(0, AROUND) : [];
  const place = (k: number): [number, number] => {
    if (hosts.length === 1) return [width / 2 + width * 0.31, height * 0.3];
    return [width / 2 + [-1, 1, 1, -1][k]! * width * (small ? 0.33 : 0.31), height * 0.43 + [-1, -1, 1, 1][k]! * height * 0.235];
  };

  useEffect(() => {
    if (!width || !found) return;
    const still = calm();
    const box = ref.current!;
    const buttons = new Map([...box.querySelectorAll<HTMLElement>('[data-symbiont]')].map((b) => [b.dataset.symbiont!, b]));
    const ties = [...box.querySelectorAll('.ties path')];
    const middle = open ? all.indexOf(open) : -1;
    const goal = (i: number, now: number): Spot => {
      const sway = (slow: number, far: number): number => (still ? 0 : Math.sin(now / slow + i * 1.8) * far);
      const s = spots[i]!;
      if (middle < 0) return { x: s.x + sway(3100, small ? 5 : 11), y: s.y + sway(3700, small ? 4 : 9), d: s.d };
      if (i === middle) return { x: width / 2, y: height * 0.43, d: small ? 150 : 230 };
      const [k, last] = [i > middle ? i - 1 : i, Math.max(1, all.length - 2)];
      const across = all.length < 3 ? 0 : k / last - 0.5;
      return { x: width * (0.5 + 0.56 * across) + sway(2600, 3), y: height * (0.93 - 0.12 * across * across), d: Math.min(small ? 30 : 50, (width * 0.5) / last) };
    };
    let [frame, was] = [0, 0];
    const draw = (now: number): void => {
      const step = still || !was ? 0.02 : 1 - Math.exp(-(now - was) / 260);
      was = now;
      all.forEach((s, i) => {
        const to = goal(i, now);
        const from = at.current.get(s.id);
        const share = still ? 1 : step;
        const is = from ? { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, d: from.d + (to.d - from.d) * share } : to;
        at.current.set(s.id, is);
        const style = buttons.get(s.id)?.style;
        if (!style) return;
        style.width = `${is.d}px`;
        style.height = `${is.d * FLAT}px`;
        style.transform = `translate(${is.x}px,${is.y}px) translate(-50%,-50%) rotate(${still ? 0 : Math.sin(now / 4300 + i) * 4}deg)`;
      });
      const heart = open && at.current.get(open.id);
      if (heart)
        ties.forEach((path, k) => {
          const [x, y] = place(k);
          const bend = still ? 0 : Math.sin(now / 1700 + k * 2) * 10;
          path.setAttribute('d', `M${heart.x} ${heart.y}Q${(heart.x + x) / 2 + bend} ${(heart.y + y) / 2 + (k < 2 ? -26 : 26) + bend} ${x} ${y}`);
        });
      if (!still) frame = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line
  }, [found, open, width, height]);

  const choose = (s: Symbiont): void => {
    const spot = at.current.get(s.id);
    if (spot && !calm()) setRing({ ...spot, n: (ring?.n ?? 0) + 1 });
    go(pond(s === open ? null : s.id), !!open);
  };
  const wide = small ? 92 : 150;
  return (
    <div className="pond" ref={ref} data-near={!!open || undefined} onClick={(e) => e.target === e.currentTarget && open && go(pond(), true)}>
      <svg className="ties" aria-hidden="true">
        {hosts.map((h) => (
          <path key={h.id} />
        ))}
      </svg>
      {ring && <i key={ring.n} className="ring" style={{ left: ring.x, top: ring.y }} onAnimationEnd={() => setRing(null)} />}
      {all.map((s) => (
        <button key={s.id} data-symbiont={s.id} className="symbiont" aria-label={names[s.id]} title={names[s.id]} aria-pressed={s === open} onClick={() => choose(s)}>
          <span style={{ borderRadius: outline(membrane(s.id)) }}>
            <Picture later tree={s.image.tree} width={small ? 150 : 230} height={(small ? 150 : 230) * FLAT} photos={NONE} />
          </span>
          {s.fresh && !open && <i>{t.pond.fresh}</i>}
        </button>
      ))}
      {hosts.map((h, k) => {
        const [x, y] = place(k);
        return (
          <div key={h.id} className="host" style={{ left: x - wide / 2, top: y - wide * 0.39, width: wide, height: wide * 0.78, animationDelay: `${0.25 + k * 0.09}s`, borderRadius: outline(membrane(h.id)) }}>
            <Link to={{ screen: 'keep', image: h.id }} aria-label={h.name || t.pond.host}>
              <Picture later tree={h.tree} width={wide} height={wide * 0.78} photos={photosOf(h.photos, [h])} />
            </Link>
          </div>
        );
      })}
    </div>
  );
}

/** What one is, where it came from, and what can be done with it. */
function Open({ one, name, onTakeOut }: { one: Symbiont; name: string; onTakeOut: () => void }) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [line, setLine] = useState<Living[]>([]);
  const [putting, setPutting] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  // on a phone it is below the pond; where it is already in sight, nothing moves
  useEffect(() => void title.current!.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }), []);
  useEffect(() => {
    let gone = false;
    void api.line(one.id).then((l) => !gone && setLine(l), () => undefined);
    return () => void (gone = true);
  }, [one.id]);
  const play = (): void =>
    void work(async () => {
      await api.write({ text: one.image.formula, step: true });
      go({ screen: 'playground' });
    });
  const from = one.name || null;
  const came = { hand: t.pond.byHand(from), popular: t.pond.popular(from, one.images, one.evolutions), interesting: t.pond.interesting(from) }[one.why];
  return (
    <>
      <h2 ref={title}>{name}</h2>
      <p>
        {came} {t.pond.lives(one.living, Math.min(AROUND, one.hosts.length))}
      </p>
      {!putting && <Formula text={one.formula} />}
      {putting ? (
        <Put one={one} name={name} onBack={() => setPutting(false)} />
      ) : (
        <>
          {line.length > 1 && (
            <div className="line" role="img" aria-label={t.pond.line}>
              {line.map((l) => (
                <span key={l.formula} className="organism" style={{ borderRadius: outline(membrane(l.formula), 0.8) }}>
                  <Picture later tree={l.tree} width={86} height={66} photos={NONE} />
                </span>
              ))}
            </div>
          )}
          <button className="go" onClick={() => setPutting(true)}>
            {t.pond.put}
          </button>
          <div className="acts">
            <button className="quiet" disabled={busy} onClick={play}>
              {t.genes.open}
            </button>
            <SureButton label={t.pond.takeOut} sure={t.pond.takeOutSure} onSure={onTakeOut} />
          </div>
          <Trouble with={trouble} />
        </>
      )}
    </>
  );
}

/** One of the person's images takes it in. It is seen first, and is another image, so nothing is lost. */
function Put({ one, name, onBack }: { one: Symbiont; name: string; onBack: () => void }) {
  const t = useWords();
  const [ref, { width }] = useSize<HTMLDivElement>();
  const { busy, trouble, work } = useWork();
  const [mine] = useGathered(async () => (await api.kept()).filter((k) => !photoOf(k)), work);
  const [into, setInto] = useState<Kept | null>(null);
  const [seen, setSeen] = useState<(Living & { seed: number }) | null>(null);
  const settle = (k: Kept): void =>
    void work(async () => {
      if (k !== into) setSeen(null);
      setInto(k);
      setSeen(await api.settle(one.id, k.id));
    });
  const keep = (): void => void work(async () => go({ screen: 'keep', image: (await api.settled(one.id, into!.id, seen!.seed)).image }));
  let says: ReactNode = null;
  if (mine) says = !mine.length ? t.pond.nothingKept : into ? t.pond.itself(into.name || t.untitled) : t.pond.which;
  return (
    <div className="putting" ref={ref}>
      <div className="mine" role="group" aria-label={t.keptOnes}>
        {mine?.map((k) => (
          <button key={k.id} aria-pressed={k === into} disabled={busy} onClick={() => settle(k)}>
            <span className="organism" style={{ borderRadius: outline(membrane(k.id), 0.8) }}>
              <Picture later tree={k.tree} width={108} height={81} photos={photosOf(k.photos, [k])} />
            </span>
            {k.name || t.untitled}
          </button>
        ))}
      </div>
      {into && seen && width > 0 && (
        <div className="organism" role="img" aria-label={t.pond.with(into.name || t.untitled, name)} style={{ borderRadius: outline(membrane(into.id), 0.6) }}>
          <Picture tree={seen.tree} width={width} height={width * 0.75} photos={photosOf(into.photos, [seen])} />
        </div>
      )}
      {says && <p className="fine">{says}</p>}
      <Trouble with={trouble} />
      <div className="acts">
        {into && seen && (
          <>
            <button className="go" disabled={busy} onClick={keep}>
              {t.pond.keepThis}
            </button>
            <button className="quiet" disabled={busy} onClick={() => settle(into)}>
              {t.pond.elsewhere}
            </button>
          </>
        )}
        <button className="quiet" onClick={onBack}>
          {t.pond.notNow}
        </button>
      </div>
    </div>
  );
}
