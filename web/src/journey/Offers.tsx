// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What an image that was kept could become, shown rather than told: two creatures in it, and the island in its form.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFaces } from '../creatures/faces';
import { type Home, type Kind, dressOf, everyone, gather, remember } from '../creatures/home';
import { membrane, outline } from '../membrane';
import { Link, Trouble, useGathered, useWork } from '../pieces';
import { go, island, menagerie } from '../place';
import { photosOf } from '../screens/Pool';
import { type Words, useWords } from '../words';
import { useMine } from './mine';

const [SHOWN, MAP] = [2, 240];
/** Those that show a skin best come first: large flanks before many legs. */
export const BEST = ['Longneck', 'Dome', 'Tusker', 'Reverie', 'Antler', 'Sail', 'Stalker', 'Hundred', 'Hopper', 'Quintet', 'Prowler', 'Halberd', 'Strutter', 'Carrier', 'Basker', 'Wader', 'Slither', 'Strider', 'Pip'];
const rank = (k: Kind): number => (BEST.indexOf(k.founder ?? '') + BEST.length + 1) % (BEST.length + 1); // those of the person's own last

/** Who could wear an image: first those that wear nothing of the person's yet, and not the same two for every image. */
export function sitters(home: Home, t: Words, image: string): Kind[] {
  const skin = home.wardrobe.all.find((c) => c.id === image);
  if (!skin) return [];
  const others = everyone(home, t).filter((k) => k.skin !== skin);
  const bare = others.filter((k) => 'own' in dressOf(k.skin));
  const from = (bare.length >= SHOWN ? bare : others).sort((a, b) => rank(a) - rank(b));
  const first = [...image].reduce((n, c) => n + c.charCodeAt(0), 0) % Math.max(1, Math.min(3, from.length - SHOWN + 1));
  return from.slice(first, first + SHOWN).map((k) => ({ ...k, skin }));
}

export function Offers({ image }: { image: string }) {
  const t = useWords();
  const say = t.journey;
  const { again } = useMine();
  const { busy, trouble, work } = useWork();
  const [home] = useGathered(gather, work);
  const kinds = useMemo(() => (home ? sitters(home, t, image) : []), [home, t, image]);
  const { of: faces } = useFaces(kinds, home);
  const [mapped, setMapped] = useState(false);
  const map = useRef<HTMLCanvasElement>(null);
  useEffect(again, []); // eslint-disable-line -- the menu grows with what was just kept
  useEffect(() => {
    const cloth = home?.wardrobe.all.find((c) => c.id === image);
    if (!home || !cloth) return;
    let gone = false;
    void work(async () => {
      const [{ chart }, { isle, shaped }] = await Promise.all([import('../world/chart'), import('../world/isle')]);
      // as on the island, a private photo gives way to the sample picture
      const land = await shaped(home.beach.land, cloth.tree, photosOf([null, null], [cloth]));
      if (gone || !map.current) return;
      chart(map.current, isle(land));
      setMapped(true);
    });
    return () => void (gone = true);
  }, [home, image]); // eslint-disable-line
  const wear = (k: Kind): void =>
    void work(async () => {
      await remember(k, { skin: dressOf(k.skin) });
      go(menagerie(k.key));
    });
  return (
    <section className="become" aria-label={say.become}>
      <h3>{say.become}</h3>
      <div>
        {kinds.map((k) => (
          <button key={k.key} disabled={busy} onClick={() => wear(k)}>
            <span className={faces[k.key] ? 'organ grew' : 'organ'} style={{ borderRadius: outline(membrane(k.key)) }}>
              {faces[k.key] && <img src={faces[k.key]} alt="" />}
            </span>
            {say.skinOf(k.name)}
          </button>
        ))}
        <Link to={island({ reshape: { from: image } })}>
          <span className={mapped ? 'organ grew' : 'organ'} style={{ borderRadius: outline(membrane('shape')) }}>
            <canvas ref={map} width={MAP} height={MAP} />
          </span>
          {say.shape}
        </Link>
      </div>
      <Trouble with={trouble} />
    </section>
  );
}
