// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { useEffect, useRef, useState } from 'react';
import { type Beginning, type Kept, type Living, type Mistake, type Pair, type Picture as Img, Refusal, type Share, api, photoUrl } from '../api';
import { head } from '../arrange';
import { membrane, outline } from '../membrane';
import { rest, stirring } from '../mover';
import { FormulaField, Picture, PhotoButton, SAMPLE, Saying, Switch, Trouble, Waiting, useMe, useSize, useWork } from '../pieces';
import { PHOTO, photoOf } from '../photo';
import { go } from '../place';
import { Outside, Sides } from './Garden';
import { photosOf } from './Pool';
import { type Sorted, fill, ratio, sort } from '../studio';
import { useLeftHere } from '../trail';
import { explain, useWords } from '../words';

type Origin = Beginning['origin'];
type First = { seed: number; source: Living | null; images: Living[]; sorted: Sorted; asked: Beginning; photos: string[]; ratio: number; symbionts: string[] };
const SHARES = ['none', 'few', 'many'] as const satisfies Share[];

const CHARACTERS = ['everything', 'tissue', 'land', 'ink', 'geometry'];
const EXAMPLE =
  '(image (form (ridge (shell 4.957 10.686 1))) (light (relief form 0.35 0.736)) (colour (dissolve (palette form rebeccapurple mediumpurple lightsteelblue) teal inner)))';
export const CHANCE = ['image', ['form', ['ridge', ['shell', 4.957, 10.686, 1]]], ['light', ['relief', ['form'], 0.35, 0.736]], ['colour', ['palette', ['form'], { rgb: [0.4, 0.2, 0.6] }, { rgb: [0, 0.5, 0.5] }, { rgb: [0.69, 0.77, 0.87] }]]] as Img['tree'];

/** The formula one writes, its mistake marked. */
function Written({ text, wrong, onType }: { text: string; wrong?: Partial<Mistake>; onType: (text: string) => void }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  return (
    <div ref={ref}>
      <FormulaField text={text} width={width} mark={wrong?.at ?? undefined} wrong={!!wrong} onType={onType} onLay={onType} />
    </div>
  );
}

/** What would grow, sorted for showing, the same for the same seed. Nothing is saved yet. */
export async function firstOf(asked: Beginning, pair: Pair, seed?: number): Promise<First> {
  const answer = await api.first(asked, seed);
  const photos = photosOf(pair, answer.source ? [answer.source, ...answer.images] : answer.images);
  const sorted = fill(await sort(answer.images.map((i) => i.tree), photos));
  return { ...answer, sorted, asked, photos, ratio: await ratio(photos) };
}

/** Begin the evolution that was shown, and go to it. */
export async function beginWith({ asked, seed, sorted, symbionts }: First): Promise<void> {
  const e = await api.begin({ ...asked, symbionts }, seed, sorted);
  go({ screen: 'pool', evolution: e.id, generation: null, image: null });
}

export function Start({ from }: { from?: 'photo' | 'words' }) {
  const t = useWords();
  const { me } = useMe();
  /** What costs something waits for an account: the page that asks for one is the way there. */
  const needs = (o: Origin): 'photo' | 'words' | null => (!me?.email && (o === 'photo' || o === 'words') ? o : null);
  const [origin, setOrigin] = useLeftHere<Origin>('origin', from ?? 'chance');
  const [character, setCharacter] = useLeftHere('character', 'everything');
  const [own, setOwn] = useLeftHere<string[]>('own', []); // the person's photo, and a second one
  const [said, setSaid] = useLeftHere('said', '');
  const [asking, setAsking] = useLeftHere<string | null>('asking', null); // what came of the words, on the server
  const [shelf, setShelf] = useState<Kept[]>([]);
  const [image, setImage] = useLeftHere<string | null>('image', null);
  const [formula, setFormula] = useLeftHere('formula', EXAMPLE);
  const [moving, setMoving] = useLeftHere('moving', false);
  const [share, setShare] = useLeftHere<Share>('share', 'few'); // of the images, that take something in from the pond
  const [throws, setThrows] = useLeftHere('throws', 0);
  const [first, setFirst] = useLeftHere<(First & { of: string; thrown: string }) | null>('first', null); // and what it was asked with
  const { busy, trouble, work } = useWork();
  const [wrong, setWrong] = useState<Refusal | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    void api.kept().then((all) => {
      const k = all.filter((i) => !photoOf(i)); // photos have a way of their own
      setShelf(k);
      setImage((now) => now ?? k[0]?.id ?? null);
    }, () => undefined);
  }, []);

  useEffect(() => {
    if (from && needs(from)) return;
    const mine = ++latest.current;
    const asked: Beginning = {
      chance: { origin, character },
      words: { origin, asking: asking ?? undefined },
      photo: { origin, photos: own },
      kept: { origin, image: image ?? undefined },
      formula: { origin, formula },
    }[origin];
    const thrown = JSON.stringify([asked, throws]);
    asked.pond = share;
    const of = JSON.stringify([asked, throws]);
    if (first?.of === of) return; // one has come back to it
    setWrong(null);
    if (origin === 'words' && !asking) return setFirst(null);
    const look = async (): Promise<void> => {
      const kept = shelf.find((k) => k.id === image);
      const pair: Pair = origin === 'photo' ? [own[0] ?? null, own[1] ?? null] : ((origin === 'kept' && kept?.photos) || [null, null]);
      try {
        const found = await firstOf(asked, pair, first?.thrown === thrown ? first.seed : undefined); // the same images, but for the pond
        if (mine === latest.current) setFirst({ ...found, of, thrown });
      } catch (e) {
        if (mine !== latest.current) return;
        if (!(e instanceof Refusal) || e.code !== 'formula') throw e;
        setFirst(null);
        setWrong(e);
      }
    };
    // while a formula is being typed, wait for a pause
    const timer = setTimeout(() => void work(look), origin === 'formula' ? 350 : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line
  }, [origin, character, asking, own, image, formula, throws, share, me?.email]);

  const choose = (o: Origin): void => (needs(o) ? go({ screen: 'start', from: needs(o)! }) : setOrigin(o));
  const add = (file: File, place = 0): void =>
    needs('photo') ? choose('photo') : void work(async () => {
      const { id } = await api.addPhoto(file);
      setOwn((now) => (place ? [now[0]!, id] : [id, ...now.slice(1)]));
      setOrigin('photo');
    });

  const imagine = (): void => void work(async () => setAsking((await api.imagine(said)).id));

  const begin = (): void => void work(() => beginWith({ ...first!, asked: { ...first!.asked, moving } }));

  const wanted = from && needs(from);
  if (wanted) return <Outside why={wanted} />;

  const origins: [Origin, React.ReactNode][] = [
    ['chance', <Picture tree={CHANCE} width={70} height={70} photos={[]} />],
    ...(me?.words ? ([['words', <i className="say" aria-hidden="true">“</i>]] as [Origin, React.ReactNode][]) : []),
    ['photo', <Picture tree={PHOTO} width={70} height={70} photos={[own[0] ? photoUrl(own[0]) : SAMPLE]} />],
    ...(shelf[0]
      ? ([['kept', <Picture tree={shelf[0].tree} width={70} height={70} photos={photosOf(shelf[0].photos, shelf)} />]] as [Origin, React.ReactNode][])
      : []),
    ['formula', <i aria-hidden="true">( )</i>],
  ];

  return (
    <main
      className="start"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file) add(file);
      }}
    >
      <Sides at="start" />
      <Stem to={origin} />
      <section className="origins">
        <h2>{t.growFrom}</h2>
        {origins.map(([o, sign]) => (
          <div key={o}>
            <button className="origin" data-origin={o} aria-pressed={o === origin} onClick={() => choose(o)}>
              {sign}
              <b>
                {t.origins[o]}
                {needs(o) && <small>{t.withGarden}</small>}
              </b>
            </button>
            {o === origin && o !== 'chance' && (
              <div className="more">
                {o === 'words' && (
                  <form
                    className="saying"
                    onSubmit={(e) => {
                      e.preventDefault();
                      imagine();
                    }}
                  >
                    <Saying label={t.describe} example={t.forInstance} value={said} onChange={setSaid} />
                    <button className="quiet" disabled={busy || !said.trim()}>
                      {t.imagine}
                    </button>
                  </form>
                )}
                {o === 'photo' && (
                  <>
                    <PhotoButton onPhoto={add} />
                    {own[0] && !own[1] && <PhotoButton label={t.addSecond} onPhoto={(f) => add(f, 1)} />}
                    {own[1] && (
                      <div className="second">
                        <Picture tree={PHOTO} width={44} height={44} photos={[photoUrl(own[1])]} />
                        <button className="quiet" aria-label={t.removeSecond} onClick={() => setOwn(own.slice(0, 1))}>
                          {t.removeIt}
                        </button>
                      </div>
                    )}
                    <span>{t.private}</span>
                  </>
                )}
                {o === 'kept' && (
                  <div className="shelf">
                    {shelf.map((k) => (
                      <button key={k.id} aria-label={k.name || t.untitled} aria-pressed={k.id === image} onClick={() => setImage(k.id)}>
                        <Picture tree={k.tree} width={84} height={64} photos={photosOf(k.photos, [k])} />
                      </button>
                    ))}
                  </div>
                )}
                {o === 'formula' && (
                  <>
                    <Written text={formula} wrong={wrong?.detail} onType={setFormula} />
                    <p className="trouble" role="status">
                      {wrong && explain(t, wrong)}
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
        {!!first?.symbionts.length && !first.photos.length && origin !== 'words' && (
          <div className="characters shares" role="group" aria-label={t.pond.share}>
            <span>{t.pond.share}</span>
            {SHARES.map((s) => (
              <button key={s} aria-pressed={s === share} onClick={() => setShare(s)}>
                {t.pond.shares[s]}
              </button>
            ))}
          </div>
        )}
        <Trouble with={trouble} />
      </section>
      <FirstImages first={first} moving={moving} />
      <div className="foot">
        {origin === 'chance' && (
          <div className="characters" role="group">
            {CHARACTERS.map((c) => (
              <button key={c} aria-pressed={c === character} onClick={() => setCharacter(c)}>
                {t.characters[c]}
              </button>
            ))}
          </div>
        )}
        <Switch
          on={moving}
          says={t.moving}
          onTurn={() => {
            rest();
            setMoving(!moving);
          }}
        />
        {origin !== 'formula' && (
          <button className="quiet afresh" disabled={busy || !first} onClick={() => setThrows(throws + 1)}>
            {t.again}
          </button>
        )}
        <button className="go" disabled={!first || busy} onClick={begin}>
          {t.begin}
        </button>
      </div>
      <Waiting when={busy} />
    </main>
  );
}

function FirstImages({ first, moving }: { first: First | null; moving: boolean }) {
  const t = useWords();
  const [ref, { width, height }] = useSize<HTMLElement>();
  const single = first?.source && first.asked.origin === 'formula' ? first.source : null;
  const at = head(first && width ? first.sorted.shown.map(String) : [], { width, height, shape: first?.ratio ?? 1 });
  const big = Math.min(width * 0.72, height * 1.05);
  return (
    <section className="pool" ref={ref} aria-label={t.firstImages}>
      {first && single && (
        <div className="cell" style={{ width: big, height: big / first.ratio, left: '50%', top: '50%', borderRadius: outline(membrane('single')) }} {...stirring(moving, single, first.photos)}>
          <Picture tree={single.tree} width={big} height={big / first.ratio} photos={first.photos} />
        </div>
      )}
      {first &&
        !single &&
        first.sorted.shown.map((k, i) => {
          const image = first.images[k]!;
          const spot = at.get(String(k));
          if (!spot) return null;
          const place = { left: spot.x, top: spot.y, width: spot.w, height: spot.h };
          return (
            <div key={image.formula} className="cell" style={{ ...place, borderRadius: outline(membrane(image.formula)), animationDelay: `${i * 35}ms` }} {...stirring(moving, image, first.photos)}>
              <Picture tree={image.tree} width={place.width} height={place.height} photos={first.photos} />
            </div>
          );
        })}
    </section>
  );
}

/** A stem runs from what was chosen into the pool. */
function Stem({ to }: { to: Origin }) {
  const [ref, size] = useSize<HTMLDivElement>();
  const [path, setPath] = useState('');
  useEffect(() => {
    const home = ref.current!.getBoundingClientRect();
    const seed = ref.current!.parentElement!.querySelector(`[data-origin=${to}]`)!.firstElementChild!.getBoundingClientRect();
    const pool = ref.current!.parentElement!.querySelector('.pool')!.getBoundingClientRect();
    const [x, y] = [seed.left - home.left, seed.top - home.top + seed.height / 2];
    const [X, Y] = [pool.left - home.left + 6, pool.top - home.top + pool.height * 0.52];
    const deep = home.height;
    setPath(`M${x - 8} ${y}C${x - 46} ${y + 10} ${x - 40} ${deep - 20} ${x + 90} ${deep - 26}C${X - 60} ${deep - 34} ${X - 70} ${Y} ${X} ${Y}`);
  }, [to, size.width, size.height]);
  return (
    <div className="stem" ref={ref} aria-hidden="true">
      <svg>
        <path d={path} />
      </svg>
    </div>
  );
}
