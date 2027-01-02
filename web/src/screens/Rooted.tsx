// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What stays in one place, on the seabed or in the meadow: by its portraits, as the menagerie shows its creatures, and alive in its garden.
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { type Refusal, api } from '../api';
import { useLikenesses } from '../creatures/faces';
import { BROOD } from '../creatures/pairs';
import type { Plant } from '../flora/genome';
import { useOpen } from '../menu/Menu';
import { Mark, RootedMenu } from '../menu/rooted';
import { useWork } from '../pieces';
import { type Place, go, menagerie, rooted, walking } from '../place';
import { nameOf } from '../rooted/called';
import type { Bed, Planted } from '../rooted/garden';
import { type Birth, type Kind, type Mate, PATCHES, type PatchName, descended, kindsOf, lineage } from '../rooted/patches';
import { remember, siblingOf } from '../rooted/siblings';
import { useWords } from '../words';
import { useChoosing } from './Choosing';
import type { Collected } from './Collection';
import { SEEDS, anySeed } from '../world/land';

type Lines = Record<string, Birth[]>;

export type Patched = {
  /** What stands in the garden, once it is known. */
  bed: Bed | null;
  collected: Collected | null;
  /** The one that is open in its garden. */
  open: string | null;
  /** A kind was touched in the garden. */
  touch: (kind: string) => void;
  /** One step back. False when there is nothing to come back from. */
  back: () => boolean;
  trouble: Refusal | null;
  /** The young are seen: what they are the young of. */
  title: string | null;
  names: ReactNode;
};
const NOTHING: Omit<Patched, 'trouble'> = { bed: null, collected: null, open: null, touch: () => undefined, back: () => false, title: null, names: null };

/** `where` is the place that is shown, if anything grows there. */
export function useRooted(where: PatchName | null, at: Pick<Place & { screen: 'menagerie' }, 'rooted' | 'litter' | 'mates' | 'creature' | 'walk'>): Patched {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [lines, setLines] = useState<Lines | null>(null);
  useEffect(() => {
    if (where && !lines) void work(async () => setLines(await api.rooted()));
  }, [where]); // eslint-disable-line
  const patch = where && PATCHES[where];
  const known = (kind: string | undefined): kind is Kind => !!patch && !!kind && Object.hasOwn(patch.first, kind);
  const open = known(at.rooted) ? at.rooted : null;
  const litter = open && at.litter !== undefined ? at.litter : null;
  const births = (open && lines?.[open]) || [];

  const garden = useMemo((): Record<string, Planted> | null => {
    if (!lines || !where) return null;
    return Object.fromEntries(kindsOf(where).map((k) => [k, { name: lineage(k, lines[k] ?? []), genes: descended(PATCHES[where], k, lines[k] ?? []) }]));
  }, [lines, where]);
  const asked = at.mates?.join();
  /** Those that the one that is open is crossed with, as they are today. */
  const mates = useMemo((): Omit<Mate, 'seed'>[] => {
    if (litter === null || !garden || patch?.sort !== 'plant') return [];
    return [...new Set(asked?.split(','))].slice(0, patch.most - 1).flatMap((k) => {
      const genes = (known(k) ? (k === open ? undefined : garden[k]!.genes) : siblingOf(`${open} ${k}`)) as Plant | undefined;
      return genes ? [{ kind: known(k) ? k : open!, ...genes }] : [];
    });
  }, [garden, litter, asked, open]); // eslint-disable-line
  /** The young to choose from. */
  const young = useMemo((): (Planted & { id: string; birth: Birth })[] => {
    if (litter === null || !garden || !patch) return [];
    return Array.from({ length: BROOD }, (_, i) => {
      const seed = (litter + i) % SEEDS;
      const mate = mates[i % mates.length];
      const birth: Birth = mate ? { seed, mate: { ...mate, seed } as Mate } : seed;
      return { id: String(seed), birth, name: lineage(open!, [...births, birth]), genes: patch.born(garden[open!]!.genes, birth) };
    });
  }, [garden, litter, mates]); // eslint-disable-line

  const chosenYoung = young.find((k) => k.id === at.creature) ?? null;
  const heart = litter === null ? open : (chosenYoung?.id ?? null);
  const act = useOpen(heart);
  const crossing = act[0]?.act === 'breed' && act[0].way === 'cross';
  const all = useMemo(() => (litter === null ? Object.values(garden ?? {}) : young), [garden, litter, young]);
  const likeness = useLikenesses(at.walk ? null : where, all);
  const ids = useMemo(() => (litter !== null ? young.map((k) => k.id) : where ? kindsOf(where) : []), [litter, young, where]);
  const choosing = useChoosing(litter === null ? (where ?? '') : `${young[0]?.name}`, ids, patch?.most ?? 1);
  const bed = useMemo((): Bed | null => (at.walk && garden ? { garden, open } : null), [at.walk, garden, open]);
  if (!where || !patch) return { ...NOTHING, trouble };

  const grow = (kind: string, line: Birth[], then?: () => void): void =>
    void work(async () => {
      await api.growOn(kind, line);
      setLines((l) => ({ ...l, [kind]: line }));
      then?.();
    });
  const breed = ([first, ...others]: string[]): void => {
    if (litter === null) return go(rooted(first!, anySeed(), others));
    for (const id of others) remember(`${open} ${id}`, young.find((k) => k.id === id)!.genes as Plant);
    // the first takes its parent's place: one does not come back to the young of who was there before
    grow(open!, [...births, young.find((k) => k.id === first)!.birth], () => go(rooted(open!, anySeed(), others), true));
  };
  const here = (id: string | null): Place => (litter === null ? (id ? rooted(id) : menagerie()) : { ...rooted(open!, litter, at.mates), creature: id });
  const look = (id: string | null): void => {
    if (id && crossing && id !== heart) return breed([heart!, id]);
    go(here(id === heart ? null : id), !!heart);
  };
  const called = (kind: string): string => nameOf(kind, lines?.[kind] ?? [], where, t);
  const numbered = (id: string): string => t.rooted.young(young.findIndex((k) => k.id === id) + 1);
  const face = (kind: Kind, name: string): ReactNode => (likeness(name) ? <img src={likeness(name)} alt="" /> : <Mark of={kind} />);
  const keep = (then: Place) => () => grow(open!, [...births, chosenYoung!.birth], () => go(then, true));
  const others = (litter === null ? kindsOf(where).map((k) => ({ key: k as string, name: called(k) })) : young.map(({ id }) => ({ key: id, name: numbered(id) }))).filter(({ key }) => key !== heart);
  const shut = (): void => go(at.walk ? walking(menagerie()) : here(null), true);
  const menu = heart && lines && (
    <RootedMenu
      key={heart}
      kind={open!}
      where={where}
      line={chosenYoung ? [...births, chosenYoung.birth] : births}
      young={chosenYoung && { name: numbered(heart), onKeep: keep(rooted(open!)) }}
      act={act}
      picture={garden && face(open!, chosenYoung?.name ?? garden[open!]!.name)}
      others={others}
      onBreed={(mate) => breed([heart, ...(mate ? [mate] : [])])}
      onSee={at.walk ? null : chosenYoung ? keep(walking(rooted(open!))) : () => go(walking(rooted(open!)))}
      onLine={(line) => grow(open!, line)}
      onShut={shut}
      busy={busy}
    />
  );
  return {
    bed,
    open,
    trouble,
    title: litter !== null ? t.menagerie.youngOf([...new Set<string>([open!, ...mates.map((m) => m.kind)])].map(called)) : null,
    touch: (kind) => go(walking(rooted(kind)), true),
    back: () => !!open && (shut(), true),
    collected: {
      title: t[where].title,
      ones: litter === null ? (garden ? kindsOf(where).map((k) => ({ id: k, parents: [], name: called(k), face: face(k, garden[k]!.name) })) : []) : young.map(({ id, name }) => ({ id, parents: [], name: numbered(id), face: face(open!, name) })),
      heart: lines && heart,
      choosing: crossing ? null : choosing,
      alone: patch.most === 1,
      whole: true,
      onLook: look,
      onLess: shut,
      onBreed: breed,
      menu,
      busy,
    },
    names: (
      <div className="names" role="group" aria-label={t[where].title}>
        {kindsOf(where).map((k) => (
          <button key={k} type="button" aria-pressed={k === open} onClick={() => (k === open ? shut() : go(walking(rooted(k)), true))}>
            {called(k)}
          </button>
        ))}
      </div>
    ),
  };
}
