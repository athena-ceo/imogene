// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { useEffect, useRef, useState } from 'react';
import { type Evolution, type Family, type Generation, type Individual, type Pair, type Part, Refusal, api, photoUrl } from '../api';
import { ancestry, kinOf } from '../arrange';
import { calm, rest } from '../mover';
import { Formula } from '../Explained';
import { Link, Picture, SAMPLE, Switch, Trouble, Waiting, useMe, useSize, useWork } from '../pieces';
import { above, go } from '../place';
import { POOL, fill, ratio, sort } from '../studio';
import { useLeft, useLeftHere, useSign } from '../trail';
import { useWords } from '../words';
import type { Marks } from '../drawing/wishes';
import { Aside, needsEye, setAside } from './Aside';
import { Flower, type Way } from './Flower';
import { useTaking } from './taking';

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

/** The family of an image, once it is known. */
function useFamily(image: string | null): Family | null {
  const [family, setFamily] = useState<Family | null>(null);
  useEffect(() => {
    if (!image) return;
    let gone = false;
    api.family(image).then((f) => gone || setFamily(f), () => undefined); // without it, the image is seen all the same
    return () => void (gone = true);
  }, [image]);
  return family?.images[0]?.id === image ? family : null;
}

type Props = { evolution: string; generation: string | null; image: string | null; aside?: boolean; large?: boolean; tree?: boolean };

export function Pool({ evolution, generation, image, aside, large, tree }: Props) {
  const t = useWords();
  const [e, setE] = useState<Evolution | null>(null);
  const [shape, setShape] = useState(1.3);
  const [short, setShort] = useState<Short>({});
  const { me } = useMe();
  // how one breeds belongs to the evolution
  const [keep, setKeep] = useLeft<Part[]>(`${evolution} keep`, []);
  const [boldness, setBoldness] = useLeft(`${evolution} boldness`, 0.4);
  const { busy, trouble, work } = useWork();
  const [reading, setReading] = useLeftHere('reading', false);
  const [lively, setLively] = useState(() => !calm()); // whether the image one looks at may move

  const latest = useRef(0);

  /** Show what the server answers, unless something else was asked for since. The generation that is shown, or nothing. */
  const receive = async (asked: Promise<Evolution>): Promise<string | null> => {
    const mine = ++latest.current;
    const next = await asked;
    if (mine !== latest.current) return null;
    const photos = photosOf(next.photos, next.generation.images);
    const [settled, short] = await settle(next, photos);
    const shape = await ratio(photos);
    if (mine !== latest.current) return null;
    setShape(shape);
    setE(settled);
    setShort(short);
    return settled.generation.id;
  };

  useEffect(() => {
    // breeding brings its own generation: it is not fetched again
    if (e && (generation ? e.generation.id === generation : e.generation.place === e.stem.at(-1)!.place)) return;
    void work(() => receive(api.evolution(evolution, generation)));
    // eslint-disable-next-line
  }, [evolution, generation]);

  const here = e?.generation.id ?? '';
  // what is chosen belongs to a generation, and so does what one asks of its children
  const [chosen, setChosen] = useLeft<string[]>(`${here} chosen`, []);
  const [change, setChange] = useLeft(`${here} change`, '');
  const toggle = (id: string): void => setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  useEffect(() => {
    // the address says which generation this is, so that one comes back to it once there are others
    if (e && !generation && e.generation.place === e.stem.at(-1)!.place) go({ screen: 'pool', evolution, generation: here, image, aside, large, tree }, true);
    // eslint-disable-next-line
  }, [e, generation]);

  // the image that is looked at. While another generation is on its way, the one before stays
  const all = e?.generation.images;
  const heart = useRef<string | null>(null);
  if (!image) heart.current = null;
  else if (all?.some((i) => i.id === image)) heart.current = image;
  const looked = all?.find((i) => i.id === heart.current) ?? null;
  const family = useFamily(looked?.id ?? null);
  useEffect(() => {
    // an image has a generation, whatever the address says
    if (!e || !image || busy || (generation && generation !== here) || all!.some((i) => i.id === image)) return;
    let gone = false;
    api.family(image).then((f) => gone || visit(f.images[0]!, true), () => undefined); // of one that is not there, all are shown
    return () => void (gone = true);
    // eslint-disable-next-line
  }, [image, generation, here, busy]);

  /** Look at an image where it grew. */
  const visit = (i: Individual, replace = false): void => go({ screen: 'pool', evolution: i.evolution, generation: i.generation, image: i.id }, replace);
  const at = { screen: 'pool', evolution, generation } as const;
  /** One step back from the image that is alone, from the tree or from the flower. What was opened by its address has nothing before it. */
  const less = (): void => {
    const from = above({ ...at, image, large, tree });
    if (from) go(from, true);
  };

  const grow = (asked: Promise<Evolution>): void =>
    void work(async () => {
      const generation = await receive(asked);
      if (generation) go({ screen: 'pool', evolution, generation, image: null });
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

  const shown = e ? e.generation.images.filter((i) => i.shown !== null || i === looked).sort((a, b) => (a.shown ?? POOL * 9) - (b.shown ?? POOL * 9)) : [];
  const photos = e ? photosOf(e.photos, shown) : [];
  const away = e ? setAside(e.generation) : [];
  const alone = !!large && !!looked;
  const taking = useTaking(alone ? { image: looked, photos: photosOf(e!.photos, [looked]), shape } : null);
  const way: Way = alone ? 'alone' : tree && family ? 'tree' : 'flower';
  const theirs = family ? photosOf(family.photos, family.images) : [];
  // what it is known by from the next page: the image one looked at, or the first of those chosen
  const sign = looked ?? shown.find((i) => i.id === chosen[0]) ?? shown[0];
  useSign(e && sign ? { tree: sign.tree, photos: photosOf(e.photos, [sign]), generation: e.generation.place + 1 } : null);
  const parents = family ? family.images.filter((i) => looked!.parents.includes(i.id)) : [];
  const line = looked && family ? ancestry(looked.id, kinOf(family.images)) : [];
  const turn = (): void =>
    void work(async () => {
      const moving = !e!.moving;
      await api.change(e!.id, { moving });
      if (!moving) rest();
      setE((now) => now && { ...now, moving });
    });
  const update = (generation: Generation): void => setE((now) => now && { ...now, generation });

  if (taking.signIn) return taking.signIn;
  if (e && aside)
    return (
      <Aside
        e={e}
        photos={photosOf(e.photos, e.generation.images)}
        ratio={shape}
        words={!!me?.words}
        onPutBack={update}
        onChange={(c) => setE((now) => now && { ...now, ...c })}
      />
    );
  return (
    <main className={['evolution', looked && 'looking', looked && reading && !alone && 'spelt'].filter(Boolean).join(' ')}>
      {e && !(looked && reading && !alone) && <Stem e={e} />}
      {looked && reading && !alone && <Formula text={looked.formula} photos={photosOf(e!.photos, [looked])} />}
      <Flower
        name={e ? t.generation(e.generation.place + 1) : t.pool}
        images={shown}
        photos={photos}
        shape={shape}
        heart={looked?.id ?? null}
        way={way}
        family={family && { images: family.images, photos: theirs }}
        as={alone ? taking : null}
        chosen={chosen}
        moving={!!e?.moving}
        lively={lively}
        onLook={(id) => {
          const relative = !shown.some((i) => i.id === id) && family?.images.find((i) => i.id === id);
          if (relative) return visit(relative);
          if (id === looked?.id) return less();
          go({ ...at, image: id, large }, !!looked);
        }}
        onChoose={toggle}
        onLarger={() => go({ ...at, image, large: true })}
        onLess={less}
      />
      {alone ? (
        <div className="foot take">
          {taking.bar}
        </div>
      ) : (
        <form
          className="foot"
          onSubmit={(x) => {
            x.preventDefault();
            if (chosen.length && !busy) breed();
          }}
        >
          {looked ? (
            <div className="steps">
              {way === 'tree' ? (
                <span className="count">{t.ancestors(line.flat().length - 1, line.length - 1)}</span>
              ) : (
                <>
                  {parents.length > 0 && (
                    <span className="parents">
                      {t.parentsOf(parents.length)}
                      {parents.map((p, n) => (
                        <button type="button" key={p.id} aria-label={t.toParent(n + 1)} onClick={() => visit(p)}>
                          <Picture tree={p.tree} width={44} height={44} photos={theirs} />
                        </button>
                      ))}
                    </span>
                  )}
                  {parents.length > 0 && (
                    <button type="button" className="quiet" onClick={() => go({ ...at, image, tree: true })}>
                      {t.tree}
                    </button>
                  )}
                  <button type="button" className="quiet" aria-pressed={reading} onClick={() => setReading(!reading)}>
                    {reading ? t.hideFormula : t.formula}
                  </button>
                  {reading && (
                    <button
                      type="button"
                      className="quiet"
                      onClick={() =>
                        void work(async () => {
                          await api.take(looked.id);
                          go({ screen: 'playground' });
                        })
                      }
                    >
                      {t.genes.open}
                    </button>
                  )}
                  {e!.moving && (
                    <button type="button" className="quiet" onClick={() => setLively(!lively)}>
                      {lively ? t.holdStill : t.letMove}
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <>
            {e && (me?.words || away.length > 0) && (
              <Link className="quiet" to={{ ...at, image: null, aside: true }}>
                {me?.words ? t.lookFor : t.setAsideCount(away.length)}
              </Link>
            )}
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
            </>
          )}
          <Trouble with={trouble ?? short.unseen ?? null} />
          <button className="go" disabled={!chosen.length || busy}>
            {chosen.length ? t.breed(chosen.length) : t.pick}
          </button>
        </form>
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
