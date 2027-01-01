// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Someone's island, which grows from the images they kept. Imogene proposes what each becomes, and they choose otherwise.
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Individual, Refusal, api } from '../api';
import { type Here, useImage } from '../menu/image';
import { Stem, type Way } from '../menu/Menu';
import { PhotoMenu } from '../menu/photo';
import { type Photos, Places, Wardrobe } from '../menu/Wear';
import { Link, Trouble, Waiting, useMe, useGathered, useWork } from '../pieces';
import { photoOf } from '../photo';
import { type Place, type Shaping, go, island, life, rooted } from '../place';
import type { Planted } from '../rooted/garden';
import { bredIn } from '../rooted/patches';
import { useWords } from '../words';
import { type Each, type Garden, type Keepsake, type Making, type Own, type Wearable, dress, each, gather, gatherAgain, grownWild, isOwn, isWild, keepsakes } from '../world/garden';
import { ROLES, type Role, imagesFor } from '../world/places';
import type { Seedling } from '../world/terrain';
import type { Hint, World } from '../world/world';
import { Outside } from './Garden';
import { photosOf } from './Pool';
import { Reshape } from './Reshape';

type At = Omit<Place & { screen: 'island' }, 'screen'>;

/** It needs an account, as the garden does. */
export function Island(at: At) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Grown {...at} /> : <Outside why="island" />;
}

function Grown({ ashore, image, place, reshape }: At) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [garden, setGarden] = useGathered(async () => gather(await api.kept()), work);

  const { images = NONE, chosen = {}, own } = garden ?? {};
  const [land, tried] = useLand(garden, reshape, work);
  const wild = useMemo(() => (garden && land ? grownWild(garden, land) : undefined), [garden?.making, land?.seed]); // eslint-disable-line
  const dressed = useMemo(() => (garden && land && wild ? dress(garden, land, wild) : undefined), [garden, land, wild]); // eslint-disable-line
  const [world, stage, hint, unseen] = useWorld(garden?.making, land, dressed, ashore, !!reshape);

  const role = ROLES.find((r) => r === place);
  const open = images.find((k) => k.id === image);
  const key = role ?? open?.id ?? image ?? '';
  // what was let go stays in the menu, which says so and brings it back, until something else is touched
  const [gone, setGone] = useState<{ key: string; it: Wearable } | null>(null);
  const subject = reshape ? undefined : gone?.key === key ? gone.it : role ? dressed?.[role] : open;
  const covered = !!(subject || reshape);
  const shut = useCallback((): void => {
    world?.show(null);
    go(island({}, ashore), true);
  }, [world, ashore]);
  useEffect(() => {
    if (!covered) return;
    const key = (e: KeyboardEvent): void => void (e.key === 'Escape' && shut());
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [world, covered, shut]);
  useEffect(() => {
    if (world && reshape) world.covers = innerWidth < innerHeight * UPRIGHT ? { right: 0, bottom: innerHeight * 0.54 } : { right: 400, bottom: 0 };
    return () => void (world && (world.covers = NOTHING));
  }, [world, !!reshape]); // eslint-disable-line
  // an image that is opened is shown where it grows
  const home = open && dressed && ROLES.find((r) => dressed[r] === open);
  useEffect(() => void (home && world?.show(home)), [world, open]); // eslint-disable-line

  const again = async (): Promise<void> => {
    const now = await gatherAgain(garden!);
    setGone((was) => (was || !subject || !('kept' in subject) || now.images.some((k) => k.kept === subject.kept) ? null : { key, it: subject }));
    setGarden(now);
  };
  const wear = async (r: Role, image: Keepsake | Own | null): Promise<void> => {
    const its = image ? (isOwn(image) ? { own: image.own } : { kept: image.kept }) : undefined;
    await (its ? api.wear(r, its) : api.asProposed(r));
    setGarden((g) => g && { ...g, chosen: { ...g.chosen, [r]: its } });
    setGone(null);
    if (open) world?.show(r);
  };
  const choose = (r: Role, image: Keepsake | Own | null): void => void work(() => wear(r, image));
  const wearPhoto = async (r: Role, id: string): Promise<void> => {
    let image = images.find((k) => photoOf(k) === id);
    if (!image) {
      const [found] = await keepsakes([await api.keepPhoto(id)]);
      image = found!;
      setGarden((g) => g && { ...g, images: [...g.images, found!] });
    }
    await wear(r, image);
  };
  const named = (k: Keepsake): Keepsake => ({ ...k, name: k.name || t.untitled });
  const photosFor = (r: Role): Photos => ({
    photos: garden?.photos ?? [],
    onPhoto: (id) => void work(() => wearPhoto(r, id)),
    onAdd: (file) =>
      void work(async () => {
        const photo = await api.addPhoto(file);
        setGarden((g) => g && { ...g, photos: [photo, ...g.photos] });
        await wearPhoto(r, photo.id);
      }),
  });

  const settle = (): void =>
    void work(async () => {
      await api.reshape(land!);
      setGarden((g) => g && { ...g, land: land!, free: [], alive: false });
      go(island(), true);
    });

  return (
    <main className={`isle${ashore ? ' ashore' : ''}${world ? '' : ' rising'}`}>
      <div className="sea" ref={stage} />
      <Trouble with={trouble ?? unseen} />
      {world && !ashore && !covered && (
        <div className="shore">
          {!images.length && <p>{t.island.wild}</p>}
          {hint === 'fly' && (
            <p>
              <Told {...t.island.fly} />
            </p>
          )}
          <div className="choices">
            <Link className="go" to={island({}, true)}>
              {t.island.ashore}
            </Link>
            <Link className="quiet" to={life()}>
              {t.life.title}
            </Link>
            <Link className="quiet" to={island({ reshape: 'nothing' })}>
              {t.island.reshape.title}
            </Link>
          </div>
        </div>
      )}
      {world && ashore && !covered && (
        <>
          {hint === 'walk' && (
            <div className="gestures">
              <p>{t.island.stick}</p>
              <p>
                <i />
                {t.island.look}
              </p>
            </div>
          )}
          {hint === 'walk' && <p className="hint keys">{t.island.keys}</p>}
          {hint === 'touch' && (
            <p className="hint">
              <Told {...t.island.wear} />
            </p>
          )}
        </>
      )}
      {garden && dressed && subject && (
        <Worn
          at={key}
          it={subject}
          role={role}
          places={ROLES.filter((r) => dressed[r] === subject)}
          wardrobe={
            role && (
              <Wardrobe<(Keepsake | Own) & { name: string }> on={subject.id} photo={isOwn(subject) || isWild(subject) ? undefined : photoOf(subject)} yours={imagesFor(role, images.filter((i) => !photoOf(i))).map(named)} imogenes={imagesFor(role, Object.values(own!)).map((i) => ({ ...i, name: t.island.names[i.own] }))} photos={photosFor(role)} busy={busy} onWear={(i) => choose(role, i)}>
                {chosen[role] && (
                  <button type="button" className="quiet" onClick={() => choose(role, null)}>
                    {t.island.proposed}
                  </button>
                )}
              </Wardrobe>
            )
          }
          onChoose={(r) => choose(r, subject as Keepsake | Own)}
          onAgain={() => void work(again)}
          onShut={shut}
          onCover={(bottom) => world && (world.covers = { right: 0, bottom })}
        />
      )}
      {world && subject && <Stem at={() => world.whereabouts(role ?? home ?? null)} />}
      {garden && reshape && <Reshape alive={garden.alive} making={garden.making} mine={garden.land} shown={land} tried={tried} from={typeof reshape === 'object' && 'from' in reshape ? reshape.from : null} images={images.filter((k) => !photoOf(k))} onSettle={settle} onShut={shut} />}
      <Waiting when={!world && !trouble && !unseen} />
    </main>
  );
}

const NONE: Keepsake[] = [];

type WornProps = { at: string; it: Wearable; role: Role | undefined; places: Role[]; wardrobe: ReactNode; onChoose: (role: Role) => void; onAgain: () => void; onShut: () => void; onCover: (bottom: number) => void };
/** The menu of an image of the island, whether a place that wears it was touched or it is looking for a place. */
function Worn({ at, it, role, places, wardrobe, onChoose, onAgain, onShut, onCover }: WornProps) {
  const t = useWords();
  const say = t.island;
  const given = isWild(it) || isOwn(it);
  const photo = given ? undefined : photoOf(it);
  const names = places.map((r) => say.places[r]).join(', ');
  // one that grew with the land joins the garden before it goes anywhere else
  const there: Way | undefined = isWild(it) ? undefined : { shows: () => <Places of={it} on={places} onChoose={onChoose} /> };
  const here: Here & Record<'onShut' | 'onCover', unknown> = {
    at,
    about: role ? t.menu.wornBy(say.places[role]) : names ? say.on(names) : say.notOn,
    also: wardrobe ? { act: 'change', label: t.menu.here, way: { shows: () => wardrobe } } : undefined,
    island: there,
    first: role ? null : { act: 'place', way: 'island' },
    onShut,
    onCover,
  };
  const imogenes = isWild(it) ? say.born : isOwn(it) ? say.names[it.own] : undefined;
  const subject = { image: it as unknown as Individual, photos: it.urls, shape: 1, imogenes };
  const { menu, signIn } = useImage(photo ? null : subject, { ...here, onKept: onAgain, onLeft: onAgain });
  if (photo) return <PhotoMenu {...here} key={photo} id={photo} name={t.yourPhoto} first={role ? undefined : { act: 'place', way: 'island' }} onLeft={onAgain} />;
  return signIn ?? menu;
}

/** The land to show: the person's, or one that is tried, which takes a moment when it is read from an image. Then those
 * that were tried by chance, the latest first. */
function useLand(garden: Garden | null, reshape: Shaping | null, work: (job: () => Promise<void>) => unknown): [Seedling | null, Seedling[]] {
  const [read, setRead] = useState<Record<string, Seedling>>({});
  const [tried, setTried] = useState<Seedling[]>([]);
  const mine = garden?.land;
  const seed = typeof reshape === 'object' && reshape && 'seed' in reshape ? reshape.seed : null;
  const known = tried.find((l) => l.seed === seed);
  const from = typeof reshape === 'object' && reshape && 'from' in reshape ? garden?.images.find((k) => k.id === reshape.from) : undefined;
  const key = from && `${mine?.seed} ${from.id}`;
  useEffect(() => {
    if (!reshape) setTried([]);
    else if (seed !== null) setTried((all) => (all.some((l) => l.seed === seed) ? all : [{ seed }, ...all]));
  }, [reshape, seed]);
  useEffect(() => {
    // whoever comes to the island sees its form: a private photo gives way to the sample picture, even for its owner
    if (garden && from && key && !read[key]) void work(async () => {
      const made = await garden.making.shaped(garden.land, from.tree, photosOf([null, null], [from]));
      setRead((all) => ({ ...all, [key]: made }));
    });
  }, [garden, key]); // eslint-disable-line
  if (!mine) return [null, tried];
  return [(seed !== null ? known : key ? read[key] : mine) ?? null, tried];
}


/** What to do, said for a mouse or for fingers. */
function Told({ mouse, fingers }: { mouse: string; fingers: string }) {
  return (
    <>
      <span className="keys">{mouse}</span>
      <span className="touch">{fingers}</span>
    </>
  );
}

const UPRIGHT = 0.8; // a screen narrower than this for its height shows the reshaping at its foot
const NOTHING = { right: 0, bottom: 0 };
const PAINTED = 40; // milliseconds after which a choice is seen, before the page is held up by the land it asks for

/** The island on the screen, for as long as the screen is there. The code that draws it is only fetched here. While another
 * land rises, the one before stays in sight. */
function useWorld(making: Making | undefined, land: Seedling | null, dressed: Each<Wearable> | undefined, ashore: boolean, trying: boolean): [World | null, React.RefObject<HTMLDivElement | null>, Hint, Refusal | null] {
  const stage = useRef<HTMLDivElement>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [hint, setHint] = useState<Hint>(null);
  const [unseen, setUnseen] = useState<Refusal | null>(null);
  const [times, setTimes] = useState(0); // it was opened: more than once if the graphics card was taken back
  const now = useRef({ dressed, ashore, trying });
  now.current = { dressed, ashore, trying };
  const standing = useRef<World | null>(null);
  const turn = useRef(Promise.resolve()); // one after the other: each holds the graphics card
  const clear = (): void => {
    standing.current?.close();
    standing.current = null;
  };
  useEffect(() => clear, []); // eslint-disable-line
  useEffect(() => {
    setWorld(null);
    if (!making || !land) return;
    let gone = false;
    const rise = async (): Promise<void> => {
      const { World } = await import('../world/world');
      await new Promise((done) => setTimeout(done, PAINTED));
      if (gone) return;
      const isle = making.isle(land);
      clear();
      const worn = each((r) => now.current.dressed![r].worn);
      const opened = await World.open(stage.current!, worn, isle, {
        // while another land is tried, nothing on it is changed
        onPick: (place) => void (now.current.trying || go(island({ place }, now.current.ashore), true)),
        onPlant: (kind) => void (now.current.trying || go(rooted(kind))),
        onHint: setHint,
        onLost: () => setTimes((n) => n + 1),
      });
      if (gone) return opened.close();
      standing.current = opened;
      setWorld(opened);
    };
    turn.current = turn.current.then(rise).catch((e: unknown) => {
      console.error(e);
      if (!gone) setUnseen(new Refusal('island_undrawn'));
    });
    return () => void (gone = true);
  }, [making, land, times]);
  useEffect(() => void (dressed && world && ROLES.forEach((r) => world.dress(r, dressed[r].worn))));
  useEffect(() => world?.land(ashore), [world, ashore]);
  const [bred, setBred] = useState<Planted[]>([]);
  // the island does without, if they cannot be known
  useEffect(() => void api.rooted().then((lines) => setBred(bredIn('meadow', lines)), () => undefined), []);
  useEffect(() => void world?.plant(bred), [world, bred]);
  return [world, stage, hint, unseen];
}
