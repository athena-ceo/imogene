// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menu of an image, wherever it is touched: in its evolution, alone on a page, or worn by the island. What needs the image to be
// kept keeps it first, and asks for an account where there is none.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type Individual, type Kept, type Pair, type Part, Refusal, api, photoUrl } from '../api';
import { Formula } from '../Explained';
import { Offers } from '../journey/Offers';
import { type Tone, propose, tone } from '../naming';
import { photoOf } from '../photo';
import { Link, Picture, PhotoButton, Trouble, Waiting, useGathered, useMe, useWork } from '../pieces';
import { go, island, menagerie } from '../place';
import { stir } from '../pond';
import { Speak } from '../screens/Described';
import { photosOf } from '../screens/Pool';
import { until } from '../guest';
import { SignIn } from '../screens/SignIn';
import { beginWith, firstOf } from '../screens/Start';
import { canShare, downloads } from '../sharing';
import { load, picture, pixels } from '../studio';
import { hosted } from '../symbionts';
import { type Language, languageOf, useWords } from '../words';
import { FORMATS, type Format, Formats } from './Formats';
import { THUMB } from './Wear';
import { type Doings, Menu, type MenuProps, type Open, Said, Tray, type Way, useOpen } from './Menu';

const GLANCE = 900; // milliseconds: an image that is only passed by is not named by Claude
const SMALL = 52; // pixels
const BOLD = 0.4; // how far the young of an image go, where nobody chose

/** `imogenes` is the name of one of Imogene's own, which the server does not know until something is done with it. */
export type Subject = { image: Individual; photos: string[]; shape: number; imogenes?: string };

/** What a screen adds to the menu of an image, or does better by itself. None of it changes what is offered. */
export type Here = Partial<Pick<MenuProps<'image'>, 'also' | 'onShut' | 'onCover' | 'about'>> & {
  /** What is open at first. */
  first?: Open;
  /** What the menu stands for, where that can wear another image while the menu is open. */
  at?: string;
  /** It is the one thing on the screen: Claude looks for a name, and what it could become is shown once it is kept. */
  alone?: boolean;
  large?: Way;
  tree?: Way;
  formula?: Way;
  island?: Way;
  /** Others that it can be crossed with, and how their young are bred. */
  around?: Individual[];
  how?: { keep: Part[]; boldness: number };
  extra?: ReactNode;
  onKept?: (kept: Kept) => void;
  onLeft?: () => void;
};

/** What is known and said of one image. Of another one, it starts again. */
type State = {
  of: string | null;
  typed: string | null; // the name, once it is the person's own
  seen: { tone: Tone; taken: string[] } | null; // what a name is proposed from, once the person's own names are known
  evoked: Partial<Record<Language, string>>;
  real: string | null; // what the server calls it
  kept: string | null; // what the server calls it among those that are kept
  left: { name: string; worn: string[] } | null; // it was let go, from these places of the island
  photo: { url: string } | null; // another photo that a filter is tried on
  size: [number, number] | null; // of the photo, which a filter keeps
  asked: boolean; // to sign in, before the image can be kept
};
const fresh = (of: string | null, imogenes?: string): State => ({ of, typed: imogenes ?? null, seen: null, evoked: {}, real: imogenes === undefined ? of : null, kept: null, left: null, photo: null, size: null, asked: false });

export type ImageMenu = {
  menu: ReactNode;
  /** The way into a garden, when keeping needs one. */
  signIn: ReactNode;
  /** How the image is to be shown meanwhile. */
  shape: number;
  photos: string[];
  /** Another image is awaited, to cross this one with. */
  crossing: ((mate: string) => void) | null;
};

export function useImage(subject: Subject | null, here: Here = {}): ImageMenu {
  const t = useWords();
  const say = t.menu;
  const { me, speaks } = useMe();
  const id = subject?.image.id ?? null;
  const [state, setState] = useState(() => fresh(id, subject?.imogenes));
  if (state.of !== id) setState(fresh(id, subject?.imogenes));
  const s = state.of === id ? state : fresh(id, subject?.imogenes);
  // an answer that comes once another image is there changes nothing
  const set = (more: Partial<State> | ((now: State) => Partial<State>)): void =>
    setState((now) => (now.of === id ? { ...now, ...(typeof more === 'function' ? more(now) : more) } : now));
  const [open, setOpen] = useOpen(here.at ?? id, here.first);
  const [format, setFormat] = useState<Format>('screen');
  const { busy, trouble, work } = useWork();
  const { busy: asking, work: learn } = useWork(); // whether it is kept: nothing else on the screen waits for that
  const waiting = useRef<((id: string) => unknown) | null>(null); // what goes on once there is an account

  const photos = subject ? (s.photo ? subject.photos.with(0, s.photo.url) : subject.photos) : [];
  const filter = photos.length > 0;

  useEffect(() => {
    if (!subject) return;
    const { image } = subject;
    void learn(async () => {
      if (photos[0]) {
        const { width, height } = await load(photos[0]);
        set({ size: [width, height] });
      }
      const shelf = await api.kept().catch(() => []);
      const found = shelf.find((k) => k.id === image.id || (subject.imogenes !== undefined && k.formula === image.formula));
      set((now) => (now.typed === null ? { typed: found?.name ?? null } : {})); // what is written meanwhile stays
      if (found) set({ kept: found.kept, real: found.id });
      else set({ seen: { tone: tone(await pixels(image.tree, photos)), taken: shelf.map((k) => k.name) } });
    });
    // eslint-disable-next-line
  }, [id]);

  const language = languageOf(t);
  const evokes = s.evoked[language];
  const proposed = !s.seen || !subject ? '' : evokes && !s.seen.taken.includes(evokes) ? evokes : propose(t.naming, subject.image.tree, s.seen.tone, subject.image.id, s.seen.taken);
  const name = s.typed ?? proposed;

  // Claude looks at it for a better name. Nothing waits for that, and an image made from a photo is not shown
  const wanted = !!here.alone && !!subject && !!s.seen && !filter && speaks && s.typed === null && evokes === undefined;
  useEffect(() => {
    if (!wanted) return;
    const { image } = subject!;
    const tell = (found: string): void => set((now) => ({ evoked: { ...now.evoked, [language]: found } }));
    const soon = setTimeout(() => void api.evoke(image.id, language, picture(image.tree)).then((f) => tell(f.name), () => tell('')), GLANCE);
    return () => clearTimeout(soon);
    // eslint-disable-next-line
  }, [id, wanted, language]);

  if (!subject) return { menu: null, signIn: null, shape: 1, photos, crossing: null };
  const { image, imogenes } = subject;
  const size: [number, number] = filter ? (s.size ?? [3, 2]) : FORMATS[format];

  /** What the server calls it: one of Imogene's own is only made the person's now. */
  const real = async (): Promise<string> => {
    if (s.real) return s.real;
    const { image: made } = await api.makeMine(image.formula);
    set({ real: made });
    return made;
  };
  /** Keeps it, then goes on. Without an account, that waits until there is one. */
  const keep = async (as: string, then?: (id: string) => unknown): Promise<void> => {
    const it = await real();
    set({ typed: as });
    try {
      const kept = await api.keep(it, as);
      set({ asked: false, kept: kept.kept, left: null });
      here.onKept?.(kept);
    } catch (e) {
      if (!(e instanceof Refusal) || e.code !== 'account_needed') throw e;
      waiting.current = then ?? null;
      return set({ asked: true });
    }
    void stir(hosted).catch(() => undefined); // it may have brought something that is worth keeping by itself
    await then?.(it);
  };
  const needs = (then: (id: string) => unknown): Way => ({ does: () => void work(async () => (s.kept ? then(await real()) : keep(name, then))) });
  const letGo = (): void =>
    void work(async () => {
      const { worn } = await api.island();
      await api.letGo(s.kept!);
      set({ kept: null, typed: name, left: { name: name || t.untitled, worn: Object.keys(worn).filter((place) => (worn[place] as { kept?: string }).kept === s.kept) } });
      setOpen(null);
      here.onLeft?.();
    });
  /** As it was, and where it was. */
  const bringBack = (): void =>
    void work(async () => {
      const { kept } = await api.keep(await real(), name);
      for (const place of s.left!.worn) await api.wear(place, { kept });
      set({ kept, left: null });
      here.onLeft?.();
    });
  /** The young of this image, with another or not, or as was said: the next generation of its evolution, or a new one where that
   * does not go on. */
  const breed = async (mate: string | null, said?: string): Promise<void> => {
    const it = await real();
    const { keep, boldness } = here.how ?? { keep: [], boldness: BOLD };
    const both = mate ? [it, mate] : [it];
    const asking = said && (await api.imagine(said, both, keep)).id;
    const family = await api.family(it);
    const { evolution, generation } = family.images[0]!;
    if (family.grows && (!mate || here.around?.some((i) => i.id === mate && i.generation === generation))) {
      const next = await api.breed(generation, both, keep, boldness, asking || undefined);
      return go({ screen: 'pool', evolution, generation: next.generation.id, image: null });
    }
    await beginWith(await firstOf(asking ? { origin: 'words', asking } : { origin: 'kept', image: it, ...(mate && { mate }) }, family.photos));
  };
  const cross = (mate: string): void => (setOpen(null), void work(() => breed(mate)));

  const takes = (how: 'share' | 'download'): Way => ({ shows: () => <Formats {...{ how, image, photos, name, format, size, filter }} onFormat={setFormat} /> });
  const does: Doings<'image'> = {
    look: { large: here.large ?? { does: () => void work(async () => go({ screen: 'keep', image: await real() })) } },
    breed: {
      young: { does: () => void work(() => breed(null)) },
      cross: { shows: () => <Mates of={image} photos={photos} around={here.around ?? []} busy={busy} onPick={cross} /> },
    },
    change: {
      say: speaks ? { shows: () => <Speak title={t.change} example={t.changeFor} about={say.said} busy={busy} onSay={(said) => void work(() => breed(null, said))} onShut={() => setOpen(null)} /> } : me?.words ? { says: t.sayInGarden } : null,
      edit: { does: () => void work(async () => (await api.take(await real()), go({ screen: 'playground' }))) },
    },
    place: {
      creature: needs((it) => go({ ...menagerie(), wear: it })),
      island: here.island ?? needs((it) => go(island({ image: it }))),
      shape: needs((it) => go(island({ reshape: { from: it } }))),
      pond: { does: () => void work(async () => (await api.take(await real()), go({ screen: 'playground' }))) },
    },
    family: { tree: imogenes === undefined ? (here.tree ?? { shows: () => <Line of={image.id} /> }) : { says: say.first } },
    inside: { formula: here.formula ?? { shows: () => <Formula text={image.formula} photos={photos} /> } },
    share: { share: canShare() ? takes('share') : null, download: downloads() ? takes('download') : null },
    keep: { keep: { does: s.kept ? letGo : () => (setOpen(null), void work(() => keep(name))) } },
  };
  const another = (f: File): void =>
    void work(async () => {
      const added = await api.addPhoto(f);
      set({ photo: { url: photoUrl(added.id) }, size: [added.width, added.height] });
    });
  const { also, onShut, onCover } = here;
  const menu = (
    <>
      <Menu
        sort="image"
        id={image.id}
        name={name}
        picture={<Picture tree={image.tree} width={SMALL} height={SMALL} photos={photos} />}
        about={here.about ?? (imogenes !== undefined && !s.kept ? say.is.imogenes : me?.email ? say.kept(filter ? say.is.filter : say.is.image, !!s.kept) : say.until(say.is.image, until()))}
        kept={!!s.kept}
        does={does}
        open={open}
        onOpen={setOpen}
        onName={(typed) => (s.kept ? void work(async () => (await api.keep(await real(), typed), set({ typed }))) : set({ typed }))}
        onEnter={(typed) => s.kept || busy || asking || void work(() => keep(typed))}
        busy={busy || asking}
        {...{ also, onShut, onCover, trouble }}
      >
        {s.left || (here.alone && (s.kept || filter)) || here.extra ? (
          <>
            {s.left && <Said onUndo={bringBack}>{say.imageLeft(s.left.name)}</Said>}
            {here.alone && s.kept && (
              <>
                <p className="kept" role="status">
                  {t.inGarden} <Link className="quiet" to={{ screen: 'garden', kept: true }}>{t.seeGarden}</Link>
                </p>
                <Offers key={image.id} image={image.id} />
              </>
            )}
            {here.alone && filter && me?.email && <PhotoButton label={t.another} onPhoto={another} />}
            {here.extra}
          </>
        ) : null}
      </Menu>
      <Waiting when={busy} />
    </>
  );
  const goOn = (): void => void work(() => keep(name, waiting.current ?? undefined));
  return {
    menu,
    signIn: s.asked ? <SignIn why="keep" beside={image} photos={photos} onDone={goOn} /> : null,
    shape: open?.act === 'share' && open.way ? size[0] / size[1] : filter ? size[0] / size[1] : subject.shape,
    photos,
    crossing: open?.act === 'breed' && open.way === 'cross' ? cross : null,
  };
}

type Mate = { id: string; name: string; says?: string; image: Pick<Individual, 'tree' | 'formula'>; photos: string[] };
/** Whom an image can be crossed with: those around it, then those that are kept. */
function Mates({ of, photos, around, busy, onPick }: { of: Individual; photos: string[]; around: Individual[]; busy: boolean; onPick: (id: string) => void }) {
  const t = useWords();
  const { trouble, work } = useWork();
  const [shelf] = useGathered(() => api.kept(), work);
  // two images that are made from different photos have no young together
  const suits = (k: Mate): boolean => k.id !== of.id && (!k.photos.length || !photos.length || k.photos.join() === photos.join());
  const near = around.map((i): Mate => ({ id: i.id, name: '', says: t.choose((i.shown ?? 0) + 1), image: i, photos }));
  const kept = (shelf ?? []).filter((k) => !photoOf(k) && !around.some((i) => i.id === k.id)).map((k): Mate => ({ id: k.id, name: k.name || t.untitled, image: k, photos: photosOf(k.photos, [k]) }));
  const all = [...near, ...kept].filter(suits);
  return (
    <>
      {shelf && <p>{all.length ? t.menu.crossImage : t.menu.alone}</p>}
      <Tray label={t.menu.ways.image.breed.cross} all={all} busy={busy} picture={(k) => <Picture later tree={k.image.tree} {...THUMB} photos={k.photos} />} onPick={(k) => onPick(k.id)} />
      <Trouble with={trouble} />
    </>
  );
}

/** Where an image comes from, and the way to its tree if its evolution can be opened. */
function Line({ of }: { of: string }) {
  const t = useWords();
  const { trouble, work } = useWork();
  const [family] = useGathered(() => api.family(of), work);
  if (!family) return <Trouble with={trouble} />;
  const [itself, ...before] = family.images as [Individual, ...Individual[]];
  if (!before.length) return <p role="status">{t.menu.first}</p>;
  const pair: Pair = family.photos;
  return (
    <>
      <p>{t.menu.from}</p>
      <Tray label={t.parentsOf(2)} all={before.map((image, n) => ({ id: image.id, name: '', says: itself.parents.includes(image.id) ? t.toParent(n + 1) : t.lookCloser, image }))} picture={({ image }) => <Picture later tree={image.tree} {...THUMB} photos={photosOf(pair, [image])} />} onPick={({ id }) => go({ screen: 'keep', image: id })} />
      {family.grows && (
        <Link className="quiet" to={{ screen: 'pool', evolution: itself.evolution, generation: itself.generation, image: itself.id, tree: true }}>
          {t.tree}
        </Link>
      )}
    </>
  );
}
