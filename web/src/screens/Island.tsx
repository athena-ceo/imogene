// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Someone's island, which grows from the images they kept. Imogene proposes what each becomes, and they choose otherwise.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Refusal, api } from '../api';
import { Link, Trouble, Waiting, useMe, useGathered, useWork } from '../pieces';
import { photoOf } from '../photo';
import { type Place, type Shaping, go, island, life } from '../place';
import { useWords } from '../words';
import { type Each, type Garden, type Keepsake, type Making, type Own, type Wearable, dress, each, gather, grownWild, isOwn, keepsakes } from '../world/garden';
import { ROLES, type Role } from '../world/places';
import type { Seedling } from '../world/terrain';
import type { Hint, World } from '../world/world';
import { Outside } from './Garden';
import { ImageCard, PlaceCard, type Photos } from './IslandCard';
import { photosOf } from './Pool';
import { Reshape } from './Reshape';

type At = Omit<Place & { screen: 'island' }, 'screen'>;

/** It needs an account, as the garden does. */
export function Island(at: At) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Grown {...at} /> : <Outside />;
}

function Grown({ ashore, image, place, reshape }: At) {
  const t = useWords();
  const { trouble, work } = useWork();
  const [garden, setGarden] = useGathered(async () => gather(await api.kept()), work);

  const { images = NONE, chosen = {}, own } = garden ?? {};
  const [land, tried] = useLand(garden, reshape, work);
  const wild = useMemo(() => (garden && land ? grownWild(garden, land) : undefined), [garden?.making, land?.seed]); // eslint-disable-line
  const dressed = useMemo(() => (garden && land && wild ? dress(garden, land, wild) : undefined), [garden, land, wild]); // eslint-disable-line
  const [world, stage, hint, unseen] = useWorld(garden?.making, land, dressed, ashore, !!reshape);

  const role = ROLES.find((r) => r === place);
  const open = images.find((k) => k.id === image);
  const covered = !!(role || open || reshape);
  const shut = useCallback((): void => {
    world?.show(null);
    go(island({}, ashore), true);
  }, [world, ashore]);
  useEffect(() => {
    if (world) world.aside = covered;
    if (!covered) return;
    const key = (e: KeyboardEvent): void => void (e.key === 'Escape' && shut());
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [world, covered, shut]);
  // an image that is opened is shown where it grows
  const home = open && dressed && ROLES.find((r) => dressed[r] === open);
  useEffect(() => void (home && world?.show(home)), [world, open]); // eslint-disable-line

  const wear = async (r: Role, image: Keepsake | Own | null): Promise<void> => {
    const its = image ? (isOwn(image) ? { own: image.own } : { kept: image.kept }) : undefined;
    await (its ? api.wear(r, its) : api.asProposed(r));
    setGarden((g) => g && { ...g, chosen: { ...g.chosen, [r]: its } });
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
      {ashore && (
        <Link className="back" to={island()}>
          {t.island.aloft}
        </Link>
      )}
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
      {dressed && role && <PlaceCard key={role} role={role} on={dressed[role]} images={images} own={Object.values(own!)} chosen={!!chosen[role]} photos={photosFor(role)} onChoose={(image) => choose(role, image)} onShut={shut} />}
      {dressed && !role && open && <ImageCard key={open.id} image={open} places={ROLES.filter((r) => dressed[r] === open)} onChoose={(r) => choose(r, open)} onShut={shut} />}
      {garden && reshape && <Reshape alive={garden.alive} making={garden.making} mine={garden.land} shown={land} tried={tried} from={typeof reshape === 'object' && 'from' in reshape ? reshape.from : null} images={images.filter((k) => !photoOf(k))} onSettle={settle} onShut={shut} />}
      <Waiting when={!world && !trouble && !unseen} />
    </main>
  );
}

const NONE: Keepsake[] = [];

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
  return [world, stage, hint, unseen];
}
