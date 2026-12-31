// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The warm pond: pieces of images, bodies and minds that did well float there until an image or an animal takes them in.
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Sort, api } from '../api';
import { useFaces } from '../creatures/faces';
import { type Kind, everyone, gather } from '../creatures/home';
import { membrane, outline } from '../membrane';
import { SymbiontMenu } from '../menu/symbiont';
import { calm } from '../mover';
import { Link, Picture, Trouble, Waiting, useGathered, useMe, useSize, useWork } from '../pieces';
import { go, menagerie, pond } from '../place';
import { FLAT, type Spot, TOGETHER, float, grouped, stir } from '../pond';
import { type Known, SORTS, called, hosted, hostsAmong, known, sitterOf } from '../symbionts';
import { useLeft, useSign } from '../trail';
import { useWords } from '../words';
import { Sides } from './Garden';
import { photosOf } from './Pool';
import { AROUND, Face, Open, split } from './Symbiont';

const NONE: string[] = [];
const BESIDE = 8; // others that stay in sight below it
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

export function Pond({ symbiont }: { symbiont: string | null }) {
  const t = useWords();
  const { me } = useMe();
  const { busy, trouble, work } = useWork();
  const [found, setFound] = useGathered(async () => known((await stir(hosted)) ?? (await api.pond())), work);
  const [home, setHome] = useState<Awaited<ReturnType<typeof gather>> | null>(null); // their animals, once the pond is there
  const some = !!found?.length && !!me?.email;
  useEffect(() => {
    let gone = false;
    if (some) void work(async () => gather().then((h) => gone || setHome(h)));
    return () => void (gone = true);
  }, [some]); // eslint-disable-line
  const all = useMemo(() => found ?? [], [found]);
  const names = useMemo(() => called(all, t), [all, t]);
  const kinds = useMemo(() => (home ? everyone(home, t) : []), [home, t]);
  const hosts = useMemo(() => hostsAmong(all, kinds), [all, kinds]);
  const sitters = useMemo(() => Object.fromEntries(all.flatMap((s) => (s.rule === null ? [] : [[s.id, sitterOf(s, hosts[s.id]!, kinds)] as const]))), [all, hosts, kinds]);
  const open = all.find((s) => s.id === symbiont) ?? null;
  const around = open ? split(open.hosts.length, hosts[open.id]!.length) : null;
  const shown = useMemo(() => [...Object.values(sitters).flatMap((k) => (k ? [k] : [])), ...(open ? hosts[open.id]!.slice(0, AROUND) : [])], [sitters, hosts, open]);
  const faces = useFaces(shown, home).of;
  const letter = useRef<HTMLDialogElement>(null);
  const full = all.length > (matchMedia('(max-width:860px)').matches ? TOGETHER / 2 : TOGETHER); // a phone has room for half as many labels
  const [near, setNear] = useLeft<Sort | null>('the sort of the pond', null); // the group one is close to, in a full pond
  const sort = full ? (open?.sort ?? near) : null;
  const seen = useMemo(() => (sort ? all.filter((s) => s.sort === sort) : all), [all, sort]);
  const closer = (to: Sort | null): void => {
    setNear(to);
    if (open) go(pond(), true);
  };
  useSign(open ? { tree: open.image.tree, photos: NONE } : null);
  const takeOut = (id: string): void =>
    void work(async () => {
      await api.takeOut(id);
      setFound((now) => now && now.filter((s) => s.id !== id));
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
        <div>
          {full && (
            <div className="characters sorts" role="group" aria-label={t.pond.which}>
              {[null, ...SORTS].map((s) => (
                <button key={s} aria-pressed={s === sort} onClick={() => closer(s)}>
                  {s ? t.pond.sortsOf[s] : t.pond.all}
                </button>
              ))}
            </div>
          )}
          <Water
            all={seen}
            far={full && !sort}
            close={full && !!sort}
            names={names}
            open={open}
            faceOf={(s) => faces[sitters[s.id]?.key ?? '']}
            living={(s) => s.living + hosts[s.id]!.length}
            animals={open ? hosts[open.id]!.slice(0, around!.animals).map((k) => ({ kind: k, face: faces[k.key] })) : []}
            onCloser={(s) => closer(s)}
            onOpen={(s) => sort && setNear(s.sort)}
          />
        </div>
        <div className="pond-side" aria-live="polite">
          {open ? (
            <Open key={open.id} one={open} name={names[open.id]!} animals={hosts[open.id]!} />
          ) : (
            found && (
              <>
                <h2>{sort ? t.pond.group(seen.length, sort) : t.pond.many(all.length)}</h2>
                <p>{!all.length ? t.pond.empty : full && !sort ? t.pond.closer : t.pond.touch}</p>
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
      {open && <SymbiontMenu key={open.id} one={open} name={names[open.id]!} home={home} setHome={setHome} kinds={kinds} onTakeOut={() => takeOut(open.id)} onShut={() => go(pond(), true)} />}
      <Waiting when={busy && !found} />
    </main>
  );
}

type Afloat = {
  all: Known[];
  /** Whether each sort keeps to its own group, and whether one is close to one of them. */
  far: boolean;
  close: boolean;
  names: Record<string, string>;
  open: Known | null;
  faceOf: (s: Known) => string | undefined;
  living: (s: Known) => number;
  animals: { kind: Kind; face: string | undefined }[];
  onCloser: (sort: Sort) => void;
  onOpen: (s: Known) => void;
};

/** The pond itself. One that is open comes to the middle with images and animals it lives in, and the others make room below. */
function Water({ all, far, close, names, open, faceOf, living, animals, onCloser, onOpen }: Afloat) {
  const t = useWords();
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const small = width < 620;
  const many = all.map(living);
  const { spots, names: pills } = useMemo(
    () => (far ? grouped(all.map((s) => s.sort), width, height) : { spots: float(many, width, height), names: {} as ReturnType<typeof grouped>['names'] }),
    [all, far, width, height, many.join()], // eslint-disable-line
  );
  const at = useRef(new Map<string, Spot>()); // where each one is now, on its way to where it goes
  const [ring, setRing] = useState<{ x: number; y: number; n: number } | null>(null);
  const hosts = open ? open.hosts.slice(0, AROUND - animals.length) : [];
  const [images, around] = [hosts.length, hosts.length + animals.length];
  const place = (k: number): [number, number] => {
    if (around === 1) return [width / 2 + width * 0.31, height * 0.3];
    return [width / 2 + [-1, 1, 1, -1][k]! * width * (small ? 0.33 : 0.31), height * 0.43 + [-1, -1, 1, 1][k]! * height * 0.235];
  };

  useEffect(() => {
    if (!width) return;
    const still = calm();
    const box = ref.current!;
    const buttons = new Map([...box.querySelectorAll<HTMLElement>('[data-symbiont]')].map((b) => [b.dataset.symbiont!, b]));
    const ties = [...box.querySelectorAll('.ties path')];
    const middle = open ? all.indexOf(open) : -1;
    const goal = (i: number, now: number): Spot => {
      const sway = (slow: number, by: number): number => (still ? 0 : Math.sin(now / slow + i * 1.8) * by * (far ? 0.35 : 1));
      const s = spots[i]!;
      if (middle < 0) return { x: s.x + sway(3100, small ? 5 : 11), y: s.y + sway(3700, small ? 4 : 9), d: s.d };
      if (i === middle) return { x: width / 2, y: height * 0.43, d: small ? 150 : 230 };
      const others = all.length - 1;
      const last = Math.max(1, Math.min(BESIDE, others) - 1);
      // of many, only the nearest: half of them come before it, and half after
      const k = others <= BESIDE ? (i > middle ? i - 1 : i) : (((i - middle - 1 + all.length) % all.length) + BESIDE / 2) % others;
      if (k > last) return { x: width / 2, y: height * 0.5, d: 8 };
      const across = others < 2 ? 0 : k / last - 0.5;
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
        style.opacity = to.d < 10 ? '0' : '';
        style.pointerEvents = to.d < 10 ? 'none' : '';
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
  }, [all, spots, open, around, width, height]);

  const choose = (s: Known): void => {
    if (far) return onCloser(s.sort);
    onOpen(s);
    const spot = at.current.get(s.id);
    if (spot && !calm()) setRing({ ...spot, n: (ring?.n ?? 0) + 1 });
    go(pond(s === open ? null : s.id), !!open);
  };
  const wide = small ? 92 : 150;
  return (
    <div className="pond" ref={ref} data-near={!!open || undefined} data-far={far || undefined} data-close={close || undefined} onClick={(e) => e.target === e.currentTarget && open && go(pond(), true)}>
      <svg className="ties" aria-hidden="true">
        {Array.from({ length: around }, (_, k) => (
          <path key={k} />
        ))}
      </svg>
      {ring && <i key={ring.n} className="ring" style={{ left: ring.x, top: ring.y }} onAnimationEnd={() => setRing(null)} />}
      {all.map((s) => (
        <button key={s.id} data-symbiont={s.id} className="symbiont" aria-label={`${names[s.id]}, ${t.pond.sorts[s.sort]}`} title={names[s.id]} data-sort={s.sort} aria-pressed={s === open} onClick={() => choose(s)}>
          <span style={{ borderRadius: outline(membrane(s.id)) }}>
            {faceOf(s) ? <img src={faceOf(s)} alt="" /> : <Picture later tree={s.image.tree} width={small ? 150 : 230} height={(small ? 150 : 230) * FLAT} photos={NONE} />}
          </span>
          {!open && !far && <i>{close ? names[s.id] : t.pond.sorts[s.sort]}{s.fresh && <b>{t.pond.fresh}</b>}</i>}
        </button>
      ))}
      {!open && Object.entries(pills).map(([sort, { x, y }]) => (
        <button key={sort} className="shoal" style={{ left: x, top: y }} onClick={() => onCloser(sort as Sort)}>
          {t.pond.group(all.filter((s) => s.sort === sort).length, sort as Sort)}
        </button>
      ))}
      {animals.map(({ kind, face }, k) => {
        const [x, y] = place(images + k);
        return (
          <div key={kind.key} className="host" style={{ left: x - wide * 0.47, top: y - wide * 0.47, width: wide * 0.94, height: wide * 0.94, animationDelay: `${0.25 + (images + k) * 0.09}s`, borderRadius: outline(membrane(kind.key)) }}>
            <Link to={menagerie(kind.key)} aria-label={t.pond.animal(kind.name)}>
              <Face of={kind} face={face} />
            </Link>
          </div>
        );
      })}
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
