// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The island that grows from the images someone kept. Imogene proposes what each becomes, and they choose otherwise.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Kept, Refusal, type Wearing, api } from '../api';
import { Link, Trouble, Waiting, useMe, useWork } from '../pieces';
import { go, island } from '../place';
import { load, looks } from '../studio';
import { useWords } from '../words';
import { type Nature, PLACES, ROLES, type Role, isGrown, propose } from '../world/places';
import type { Image } from '../world/skins';
import type { Hint, World } from '../world/world';
import { Outside, Sides } from './Garden';
import { ImageCard, PlaceCard } from './IslandCard';
import { photosOf } from './Pool';

type At = { ashore: boolean; image: string | null; place: string | null };
/** A kept image as the island knows it. */
export type Keepsake = Kept & Nature & { urls: string[]; worn: Image };
/** One of Imogene's own, known by the place where it grows wild. */
export type Own = Nature & Pick<Image, 'formula' | 'tree'> & { id: Role; own: Role; urls: string[]; worn: Image };
export type Wearable = Keepsake | Own;
export const isOwn = (image: Wearable): image is Own => 'own' in image;
type Wild = Readonly<Record<Role, Own>>;
/** A garden, from the oldest image, and what was chosen in it. */
type Garden = { images: Keepsake[]; chosen: Partial<Record<string, Wearing>>; wild: Wild };

/** It needs an account, as the garden does. */
export function Island(at: At) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Grown {...at} /> : <Outside />;
}

async function gather(): Promise<Garden> {
  const [kept, chosen, { WILD }] = await Promise.all([api.kept(), api.island(), import('../world/wild')]);
  const found = kept.reverse().map((k) => ({ ...k, urls: photosOf(k.photos, [k]) }));
  const measured = await looks(found.map(({ tree, urls }) => ({ tree, photos: urls })));
  const images = await Promise.all(
    found.map(async (k, i): Promise<Keepsake> => {
      const photos = await Promise.all(k.urls.map(load));
      return { ...k, detail: measured[i]!.detail, grown: isGrown(k.tree), worn: { formula: k.formula, tree: k.tree, motion: k.motion, photos } };
    }),
  );
  const wild = Object.fromEntries(ROLES.map((r) => [r, { ...PLACES[r], id: r, own: r, urls: [], formula: WILD[r].formula, tree: WILD[r].tree, worn: WILD[r] } satisfies Own])) as unknown as Wild;
  return { images, chosen, wild };
}

function Grown({ ashore, image, place }: At) {
  const t = useWords();
  const [garden, setGarden] = useState<Garden | null>(null);
  const { trouble, work } = useWork();
  useEffect(() => void work(async () => setGarden(await gather())), []); // eslint-disable-line

  const { images = [], chosen = {}, wild } = garden ?? {};
  const proposed = useMemo(() => propose(images), [images]);
  const on = (role: Role, all: Wild): Wearable => {
    const its = chosen[role];
    const own = its && 'own' in its ? all[its.own as Role] : images.find((k) => k.kept === its?.kept);
    return own ?? proposed[role] ?? all[role];
  };
  const [world, stage, hint, unseen] = useWorld(wild && Object.fromEntries(ROLES.map((r) => [r, on(r, wild).worn])) as Worn | undefined, ashore);

  const role = ROLES.find((r) => r === place);
  const open = images.find((k) => k.id === image);
  const covered = !!(role || open);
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
  const home = open && wild && ROLES.find((r) => on(r, wild) === open);
  useEffect(() => void (home && world?.show(home)), [world, open]); // eslint-disable-line

  const choose = (r: Role, image: Wearable | null): void =>
    void work(async () => {
      const its = image ? (isOwn(image) ? { own: image.own } : { kept: image.kept }) : undefined;
      await (its ? api.wear(r, its) : api.asProposed(r));
      setGarden((g) => g && { ...g, chosen: { ...g.chosen, [r]: its } });
      if (open) world?.show(r);
    });

  return (
    <main className={ashore ? 'isle ashore' : 'isle'}>
      <div className="sea" ref={stage} />
      {ashore ? (
        <Link className="back" to={island()}>
          {t.backTo.garden}
        </Link>
      ) : (
        <nav className="tabs">
          <Sides at="island" />
        </nav>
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
          <Link className="go" to={island({}, true)}>
            {t.island.ashore}
          </Link>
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
      {garden && role && <PlaceCard key={role} role={role} on={on(role, garden.wild)} images={images} own={Object.values(garden.wild)} chosen={!!chosen[role]} onChoose={(image) => choose(role, image)} onShut={shut} />}
      {garden && !role && open && <ImageCard key={open.id} image={open} places={ROLES.filter((r) => on(r, garden.wild) === open)} onChoose={(r) => choose(r, open)} onShut={shut} />}
      <Waiting when={!world && !trouble && !unseen} />
    </main>
  );
}

/** What each place wears, as the island needs it. */
type Worn = Readonly<Record<Role, Image>>;

/** What to do, said for a mouse or for fingers. */
function Told({ mouse, fingers }: { mouse: string; fingers: string }) {
  return (
    <>
      <span className="keys">{mouse}</span>
      <span className="touch">{fingers}</span>
    </>
  );
}

/** The island on the screen, for as long as the screen is there. The code that draws it is only fetched here. */
function useWorld(worn: Worn | undefined, ashore: boolean): [World | null, React.RefObject<HTMLDivElement | null>, Hint, Refusal | null] {
  const stage = useRef<HTMLDivElement>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [hint, setHint] = useState<Hint>(null);
  const [unseen, setUnseen] = useState<Refusal | null>(null);
  const [times, setTimes] = useState(0); // it was opened: more than once if the graphics card was taken back
  const now = useRef({ worn, ashore });
  now.current = { worn, ashore };
  const ready = !!worn;
  useEffect(() => {
    if (!ready) return;
    let gone = false;
    let opened: World | undefined;
    void (async () => {
      const { World } = await import('../world/world');
      if (gone) return;
      opened = await World.open(stage.current!, now.current.worn!, {
        onPick: (place) => go(island({ place }, now.current.ashore), true),
        onHint: setHint,
        onLost: () => setTimes((n) => n + 1),
      });
      if (gone) opened.close();
      else setWorld(opened);
    })().catch((e: unknown) => {
      console.error(e);
      if (!gone) setUnseen(new Refusal('island_undrawn'));
    });
    return () => {
      gone = true;
      setWorld(null);
      opened?.close();
    };
  }, [ready, times]);
  useEffect(() => void (worn && world && ROLES.forEach((r) => world.dress(r, worn[r]))));
  useEffect(() => world?.land(ashore), [world, ashore]);
  return [world, stage, hint, unseen];
}
