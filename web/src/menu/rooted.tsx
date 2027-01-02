// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menu of what stays in one place, under the sea or on land. There is always one of each kind, so none is let go; a young one that is kept
// takes its parent's place.
import { type ReactNode, useState } from 'react';
import { rooted } from '../place';
import { ROOTED } from '../rooted/first';
import type { Habit } from '../rooted/genome';
import { type Birth, type Kind, PATCHES, type PatchName, mates } from '../rooted/patches';
import { nameOf, wordsOf } from '../rooted/called';
import { useWords } from '../words';
import { type Doings, Menu, type MenuProps, Said, type useOpen, type Way } from './Menu';

/** Each way to grow, as a sign of it. */
const SIGNS: Record<Habit, string> = {
  branch: 'M26 49V33M26 33L13 21M26 33L39 20M13 21L8 9M13 21L20 10M39 20L32 8M39 20L46 10',
  frond: 'M26 49C22 36 31 22 25 4M25 38C17 38 12 33 10 27M27 29C35 29 40 24 42 18M26 19C19 19 15 14 14 9',
  crown: 'M21 48L23 29M31 48L29 29M23 29C14 28 8 20 9 10M29 29C38 28 44 20 43 10M25 28C20 21 19 13 20 5M27 28C32 21 33 13 32 5',
  mound: 'M6 46C4 18 48 18 46 46M14 44C12 32 22 36 21 28M24 45C22 36 32 38 30 27M35 45C33 37 41 38 38 31',
  vase: 'M9 48L13 20M21 48L20 20M13 20C14 17 19 17 20 20M25 48L24 7M36 48L37 7M24 7C26 3 35 3 37 7M40 48L40 26M47 48L48 26M40 26C42 23 46 23 48 26',
  glass: 'M15 48C8 32 9 18 7 6M37 48C44 32 43 18 45 6M7 6C14 12 38 12 45 6M10 20C20 27 32 27 42 20M11 34C20 40 32 40 41 34M19 48C16 32 20 20 18 10M33 48C36 32 32 20 34 10',
};

/** And of each kind of plant. */
const LEAFY = {
  tree: 'M26 49V27M26 38L15 29M26 34L37 26M8 25C6 12 18 4 26 6 36 2 48 12 44 24 46 32 34 34 30 28 24 34 10 34 8 25',
  flower: 'M26 49C24 40 27 34 26 25M26 42C18 42 13 37 12 31M26 21C18 24 12 17 17 12 16 5 25 2 27 8 33 3 40 9 36 14 41 20 33 26 27 21M26 11A3 3 0 1 0 26.100 11',
  leaf: 'M26 49C25 34 18 20 6 14M26 49C26 32 27 18 24 4M26 49C27 34 35 20 47 15M26 49C22 40 14 34 5 33M26 49C30 40 38 35 47 34',
  dry: 'M20 49V16C20 7 32 7 32 16V49M26 11V49M20 36H13C9 36 9 33 9 24M32 31H39C43 31 43 28 43 20',
};
const LEAVES: Partial<Record<Kind, keyof typeof LEAFY>> = { sunwheel: 'flower', lily: 'flower', bells: 'flower', lace: 'flower', fern: 'leaf', reed: 'leaf', tussock: 'leaf', blade: 'leaf', candle: 'dry', barrel: 'dry' };

/** The sign of one, where there is no picture of it. */
export const Mark = ({ of }: { of: Kind }) => (
  <svg className="mesh" viewBox="0 0 52 52" aria-hidden="true">
    <path d={of in ROOTED ? SIGNS[ROOTED[of as keyof typeof ROOTED].habit] : LEAFY[LEAVES[of] ?? 'tree']} />
  </svg>
);

type Its = {
  kind: Kind; where: PatchName; /** Each birth since the first. */ line: readonly Birth[]; onLine: (line: Birth[]) => void; busy: boolean; act: ReturnType<typeof useOpen>;
  /** It was just born, and nobody has kept it yet. */
  young: { name: string; onKeep: () => void } | null;
  /** Those it can be crossed with, where it can be. */
  others: readonly { key: string; name: string }[]; onBreed: (mate?: string) => void;
  /** To its garden. Null where one is there. */
  onSee: (() => void) | null;
} & Partial<Pick<MenuProps<'rooted'>, 'onShut' | 'onCover' | 'trouble' | 'picture'>>;
export function RootedMenu({ kind, where, line, onLine, busy, act: [open, onOpen], young, others, onBreed, onSee, picture = <Mark of={kind} />, ...rest }: Its): ReactNode {
  const t = useWords();
  const say = t.rooted;
  const [was, setWas] = useState<{ kind: Kind; line: readonly Birth[] } | null>(null); // before it went back
  const habit = kind in ROOTED ? ROOTED[kind as keyof typeof ROOTED].habit : null; // which hardly ever changes
  const { is, about } = wordsOf(kind, where, t);
  const back = (to: Birth[]): Way => ({
    does: () => {
      setWas({ kind, line });
      onOpen(null);
      onLine(to);
    },
  });
  const first = { says: say.isFirst };
  const parent = { to: rooted(kind) };
  const mixed = [...new Set(mates(line))].filter((k) => k !== kind).map((k) => wordsOf(k, where, t).name);
  const does: Doings<'rooted'> = {
    look: { closer: onSee ? { does: onSee } : { on: true } },
    breed: { young: { does: () => onBreed() } },
    family: young ? { before: parent, first: line.length > 1 ? { says: say.keepFirst } : parent } : { before: line.length ? back(line.slice(0, -1)) : first, first: line.length ? back([]) : first },
    inside: {
      grows: {
        shows: () => (
          <>
            <p>{mixed.length ? t.meadow.mixed(mixed) : about}</p>
            <p>{habit ? t.seabed.habits[habit] : t.meadow.shared}</p>
          </>
        ),
      },
    },
  };
  const cross: Way = {
    shows: () => (
      <>
        <p>{t.meadow.chooseMate}</p>
        <div className="ways-of" role="group" aria-label={t.menu.ways.plant.breed.cross}>
          {others.map(({ key, name }) => (
            <button key={key} type="button" disabled={busy} onClick={() => onBreed(key)}>
              {name}
            </button>
          ))}
        </div>
      </>
    ),
  };
  const its = {
    id: `rooted ${kind}`, kept: false, name: young?.name ?? nameOf(kind, line, where, t), about: say.from(is, line.length), picture, calls: { look: t.menu.see.rooted }, open, onOpen, busy, ...rest,
    ...(young && { also: { act: 'keep' as const, label: t.menu.acts.keep, way: { does: young.onKeep } } }),
    children: was?.kind === kind && was.line.length > line.length && (
      <Said
        onUndo={() => {
          setWas(null);
          onLine([...was.line]);
        }}
      >
        {line.length ? say.wentBack : say.wentFirst}
      </Said>
    ),
  };
  return PATCHES[where].sort === 'plant' ? <Menu sort="plant" does={{ ...does, breed: { ...does.breed, cross } }} {...its} /> : <Menu sort="rooted" does={does} {...its} />;
}
