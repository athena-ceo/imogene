// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { useEffect, useRef, useState } from 'react';
import { type Evolution, type Generation, type Pair, type Part, Refusal, api, photoUrl } from '../api';
import { membrane, outline } from '../membrane';
import { rest, stirring } from '../mover';
import { Link, Picture, SAMPLE, Switch, Trouble, Waiting, useMe, useSize, useWork } from '../pieces';
import { go } from '../place';
import { POOL, fill, ratio, sort } from '../studio';
import { useWords } from '../words';
import type { Marks } from '../drawing/wishes';
import { Aside, needsEye, setAside } from './Aside';
import { CloseUp } from './CloseUp';
import { scatter } from './Start';

const ROUNDS = 3; // how many times more candidates are asked for before the pool is filled with the nearest

/** What a sorting could not do: Claude's eye was missing, or too few images were all that was asked for. */
type Short = { unseen?: Refusal; few?: boolean };

/** Sort a generation the server has bred but nobody has seen yet. */
async function settle(e: Evolution, photos: string[]): Promise<[Evolution, Short]> {
  let g = e.generation;
  if (g.sorted) return [e, {}];
  const short: Short = {};
  const marks: Marks = {};
  const judged = needsEye(e) && (!photos.length || e.photo_seen);
  /** Each image is looked at once, and the images are sorted without the eye when it is missing. */
  const eye = async (pictures: Record<number, string>): Promise<Marks> => {
    const fresh = Object.entries(pictures).filter(([place]) => !marks[Number(place)]);
    if (!fresh.length || short.unseen) return marks;
    try {
      Object.assign(marks, await api.marks(g.id, Object.fromEntries(fresh)));
    } catch (wrong) {
      if (!(wrong instanceof Refusal)) throw wrong;
      short.unseen = wrong.code === 'words_unavailable' ? new Refusal('eye_unavailable') : wrong;
    }
    return marks;
  };
  const again = () => sort(g.images.map((i) => i.tree), photos, e.checks_off, { criteria: e.criteria, eye: judged ? eye : undefined });
  let sorted = await again();
  for (let i = 0; i < ROUNDS && sorted.shown.length < POOL; i++) {
    try {
      g = await api.more(g.id);
    } catch (wrong) {
      if (wrong instanceof Refusal && wrong.code === 'enough') break;
      throw wrong;
    }
    sorted = await again();
  }
  short.few = sorted.shown.length < POOL && e.criteria.some((c) => c.always);
  return [{ ...e, generation: await api.show(g.id, fill(sorted)) }, short];
}

/** The photos to draw some images with: none if they use none, and the sample where the first is missing. */
export const photosOf = ([one, two]: Pair, images: { formula: string }[]): string[] =>
  images.some((i) => /\bphoto2?\b/.test(i.formula)) ? [one ? photoUrl(one) : SAMPLE, ...(two ? [photoUrl(two)] : [])] : [];

export function Pool({ evolution, generation, image, aside }: { evolution: string; generation: string | null; image: string | null; aside?: boolean }) {
  const t = useWords();
  const [e, setE] = useState<Evolution | null>(null);
  const [shape, setShape] = useState(1.3);
  const [chosen, setChosen] = useState<string[]>([]);
  const [keep, setKeep] = useState<Part[]>([]);
  const [change, setChange] = useState('');
  const [short, setShort] = useState<Short>({});
  const { me } = useMe();
  const [boldness, setBoldness] = useState(0.4);
  const { busy, trouble, work } = useWork();
  const [ref, size] = useSize<HTMLElement>();

  const latest = useRef(0);

  /** Show what the server answers, unless something else was asked for since. True when it is shown. */
  const receive = async (asked: Promise<Evolution>): Promise<boolean> => {
    const mine = ++latest.current;
    const next = await asked;
    if (mine !== latest.current) return false;
    const photos = photosOf(next.photos, next.generation.images);
    const [settled, short] = await settle(next, photos);
    const shape = await ratio(photos);
    if (mine !== latest.current) return false;
    setShape(shape);
    setE(settled);
    setShort(short);
    setChosen([]);
    setChange('');
    return true;
  };

  useEffect(() => {
    // breeding brings its own generation: it is not fetched again
    if (e && (generation ? e.generation.id === generation : e.generation.place === e.stem.at(-1)!.place)) return;
    void work(() => receive(api.evolution(evolution, generation)));
    // eslint-disable-next-line
  }, [evolution, generation]);

  const toggle = (id: string): void => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  const grow = (asked: Promise<Evolution>): void =>
    void work(async () => {
      if (await receive(asked)) go({ screen: 'pool', evolution, generation: null, image: null });
    });

  /** The form or the colours, and with either, the motion where there is one. */
  const parts = ['form', 'colour', ...(e?.moving ? ['motion' as const] : [])] as const;
  const kept = keep.filter((p) => p !== 'motion' || e?.moving);
  const hold = (p: Part): void =>
    setKeep(keep.includes(p) ? keep.filter((x) => x !== p) : p === 'motion' ? [...keep, p] : [...keep.filter((x) => x === 'motion'), p]);

  const breed = (): void => {
    const [from, said] = [e!.generation.id, change.trim()];
    const children = async (): Promise<Evolution> => api.breed(from, chosen, kept, boldness, said ? (await api.imagine(said, chosen, kept)).id : undefined);
    grow(children());
  };

  const shown = e ? e.generation.images.filter((i) => i.shown !== null).sort((a, b) => a.shown! - b.shown!) : [];
  const photos = e ? photosOf(e.photos, shown) : [];
  const { at } = scatter(size.width, size.height, shape, shown.length);
  const away = e ? setAside(e.generation) : [];
  const turn = (): void =>
    void work(async () => {
      const moving = !e!.moving;
      await api.change(e!.id, { moving });
      if (!moving) rest();
      setE((now) => now && { ...now, moving });
    });
  const update = (generation: Generation): void => setE((now) => now && { ...now, generation });

  if (e && aside)
    return (
      <Aside
        e={e}
        photos={photosOf(e.photos, e.generation.images)}
        ratio={shape}
        words={!!me?.words}
        onPutBack={update}
        onChange={(c) => setE((now) => now && { ...now, ...c })}
        back={{ screen: 'pool', evolution, generation, image: null }}
      />
    );
  return (
    <main className="evolution">
      {e && <Stem e={e} />}
      <section className="pool" ref={ref} style={{ '--rows': Math.ceil(Math.max(shown.length, POOL) / 3) } as React.CSSProperties} aria-label={e ? t.generation(e.generation.place + 1) : t.pool}>
        {size.width > 0 &&
          shown.map((i, n) => {
            const place = at(n);
            return (
              <div key={i.id} className={`cell living ${chosen.includes(i.id) ? 'chosen' : ''}`} style={{ ...place, animationDelay: `${n * 45}ms` }}>
                <button
                  className="look"
                  aria-label={t.look(n + 1)}
                  style={{ borderRadius: outline(membrane(i.id)) }}
                  {...stirring(e!.moving && !image, i, photos)}
                  onClick={() => {
                    rest();
                    go({ screen: 'pool', evolution, generation, image: i.id });
                  }}
                >
                  <Picture tree={i.tree} width={place.width} height={place.height} photos={photos} />
                </button>
                <button className="bud" aria-label={t.choose(n + 1)} aria-pressed={chosen.includes(i.id)} onClick={() => toggle(i.id)} />
              </div>
            );
          })}
      </section>
      <form
        className="foot"
        onSubmit={(x) => {
          x.preventDefault();
          if (chosen.length && !busy) breed();
        }}
      >
        {e && (me?.words || away.length > 0) && (
          <Link className="quiet" to={{ screen: 'pool', evolution, generation, image: null, aside: true }}>
            {me?.words ? t.lookFor : t.setAsideCount(away.length)}
          </Link>
        )}
        <Trouble with={trouble ?? short.unseen ?? null} />
        {!trouble && !short.unseen && short.few && !chosen.length && <p className="few">{t.few}</p>}
        {chosen.length > 0 && (
          <div className="how">
            {parts.map((p) => (
              <button type="button" key={p} aria-pressed={keep.includes(p)} onClick={() => hold(p)}>
                {t.keepPart[p]}
              </button>
            ))}
            <label>
              {t.close}
              <input type="range" min={0} max={1} step={0.05} value={boldness} aria-label={t.surprise} onChange={(x) => setBoldness(Number(x.target.value))} />
              {t.surprise}
            </label>
          </div>
        )}
        {chosen.length > 0 && me?.words && (
          <input className="tell" aria-label={t.change} placeholder={t.changeFor} maxLength={300} value={change} onChange={(x) => setChange(x.target.value)} />
        )}
        {e && !chosen.length && <Switch on={e.moving} says={t.moving} disabled={busy} onTurn={turn} />}
        {e && !chosen.length && (
          <button type="button" className="quiet afresh" disabled={busy} onClick={() => grow(api.again(e.generation.id))}>
            {t.others}
          </button>
        )}
        <button className="go" disabled={!chosen.length || busy}>
          {chosen.length ? t.breed(chosen.length) : t.pick}
        </button>
      </form>
      {image && e && (
        <CloseUp
          key={evolution}
          image={image}
          pool={e.generation.id}
          chosen={chosen}
          moving={e.moving}
          onChoose={toggle}
          onMove={(i) => go({ screen: 'pool', evolution, generation, image: i }, true)}
          onClose={(i) => go({ screen: 'pool', evolution: i.evolution, generation: i.generation, image: null })}
        />
      )}
      <Waiting when={busy} />
    </main>
  );
}

const STEP = 92;

/** The generations so far, with a fork wherever the person went back. It grows upward beside the pool, and to the right
 * above it where the screen is narrow. */
function Stem({ e }: { e: Evolution }) {
  const t = useWords();
  const [ref, { width, height }] = useSize<HTMLElement>();
  const photos = photosOf(e.photos, e.stem.flatMap((s) => s.images));
  const across = width > height;
  const long = Math.max(across ? width : height, e.stem.length * STEP + 40);
  const spot = (place: number): [number, number] =>
    across ? [39 + place * STEP, 48 + 8 * Math.sin(place * 1.3)] : [101 + 38 * Math.sin(place * 1.3), long - 39 - place * STEP];
  const root: [number, number] = across ? [0, 48] : [70, long];
  const places = new Map(e.stem.map((s) => [s.id, s.place]));
  const curve = (from: [number, number], to: [number, number]): string => {
    const [x, y] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    return across ? `M${from}C${x} ${from[1]} ${x} ${to[1]} ${to}` : `M${from}C${from[0]} ${y} ${to[0]} ${y} ${to}`;
  };
  useEffect(() => {
    ref.current!.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [ref, e.generation.id, across]);
  return (
    <nav className="lineage" ref={ref} aria-label={t.earlier}>
      <div style={across ? { width: long, height: 96 } : { height: long }}>
        <svg aria-hidden="true">
          {e.stem.map((s) => (
            <path key={s.id} d={curve(s.parent ? spot(places.get(s.parent)!) : root, spot(s.place))} />
          ))}
        </svg>
        {e.stem.map((s) => {
          const [x, y] = spot(s.place);
          const here = s.id === e.generation.id;
          const sign = s.images[0] ?? (here ? e.generation.images.find((i) => i.shown === 0) : undefined);
          return (
            <button
              key={s.id}
              className="node"
              aria-label={t.generation(s.place + 1)}
              aria-current={here ? 'step' : undefined}
              style={{ left: x - 31, top: y - 31 }}
              onClick={() => go({ screen: 'pool', evolution: e.id, generation: s.id, image: null })}
            >
              {sign && <Picture tree={sign.tree} width={62} height={62} photos={photos} />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
