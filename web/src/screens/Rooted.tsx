// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What stays in one place, on the seabed or in the meadow, as the menagerie shows it: chosen by its name or by a touch, bred from, and
// crossed where it can be.
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { type Refusal, api } from '../api';
import { useOpen } from '../menu/Menu';
import { RootedMenu } from '../menu/rooted';
import { useWork } from '../pieces';
import { type Place, go, menagerie, rooted } from '../place';
import { nameOf } from '../rooted/called';
import type { Bed, Planted } from '../rooted/garden';
import { type Birth, type Kind, type Mate, PATCHES, type PatchName, descended, kindsOf, lineage } from '../rooted/patches';
import { useWords } from '../words';
import { SEEDS, anySeed } from '../world/land';

const YOUNG = 3;
type Lines = Record<string, Birth[]>;

export type Patched = {
  /** What stands there, once it is known. */
  bed: Bed | null;
  /** The one whose menu is open, or whose young are there. */
  open: string | null;
  breeding: boolean;
  /** Something of it was touched: one of a kind, or one of the young. */
  touch: (what: string | number) => void;
  /** One step back. False when there is nothing to come back from. */
  back: () => boolean;
  trouble: Refusal | null;
  menu: ReactNode;
  names: ReactNode;
  title: string | null;
  /** What to do there. */
  hint: string;
};

/** `where` is the place that is shown, if anything grows there. */
export function useRooted(where: PatchName | null, at: Pick<Place & { screen: 'menagerie' }, 'rooted' | 'litter' | 'mate'>, growing: boolean, onCover: (bottom: number) => void): Patched {
  const t = useWords();
  const say = t.rooted;
  const { busy, trouble, work } = useWork();
  const [lines, setLines] = useState<Lines | null>(null);
  useEffect(() => {
    if (where && !lines) void work(async () => setLines(await api.rooted()));
  }, [where]); // eslint-disable-line
  const patch = where && PATCHES[where];
  const known = (kind: string | undefined): kind is Kind => !!patch && !!kind && Object.hasOwn(patch.first, kind);
  const open = known(at.rooted) ? at.rooted : null;
  const litter = open && at.litter !== undefined ? at.litter : null;
  const mate = litter !== null && patch?.sort === 'plant' && known(at.mate) && at.mate !== open ? at.mate : null;
  const act = useOpen(open);
  const crossing = litter === null && act[0]?.act === 'breed' && act[0].way === 'cross';

  const garden = useMemo((): Record<string, Planted> | null => {
    if (!lines || !where) return null;
    return Object.fromEntries(kindsOf(where).map((k) => [k, { name: lineage(k, lines[k] ?? []), genes: descended(PATCHES[where], k, lines[k] ?? []) }]));
  }, [lines, where]);
  /** The births of the young to choose from. */
  const next = useMemo((): Birth[] => {
    if (litter === null || !garden) return [];
    const other = mate && ({ kind: mate, ...garden[mate]!.genes } as Mate);
    return Array.from({ length: YOUNG }, (_, i) => (other ? { seed: (litter + i) % SEEDS, mate: other } : (litter + i) % SEEDS));
  }, [garden, litter, mate]);
  const bed = useMemo((): Bed | null => {
    if (!garden || !where) return null;
    if (litter === null) return { garden, litter: null, open: crossing ? null : open };
    const parent = garden[open!]!;
    const births = lines![open!] ?? [];
    return { garden, litter: [parent, ...next.map((b) => ({ name: lineage(open!, [...births, b]), genes: PATCHES[where].born(parent.genes, b) })), ...(mate ? [garden[mate]!] : [])], open };
  }, [garden, where, open, litter, mate, next, crossing]); // eslint-disable-line

  const grow = (kind: string, line: Birth[], then?: () => void): void =>
    void work(async () => {
      await api.growOn(kind, line);
      setLines((l) => ({ ...l, [kind]: line }));
      then?.();
    });
  const touch = (what: string | number): void => {
    if (typeof what === 'string') return what !== open && crossing ? go(rooted(open!, anySeed(), what), true) : go(rooted(what), true);
    const birth = next[what - 1];
    if (birth === undefined || busy || growing) return; // the parents are parents already, and while others grow, those that are seen are the last ones
    grow(open!, [...(lines![open!] ?? []), birth], () => go(rooted(open!, anySeed()), true));
  };
  const back = (): boolean => {
    if (!open) return false;
    go(litter === null ? menagerie() : rooted(open), true);
    return true;
  };
  if (!where) return { bed: null, open: null, breeding: false, touch, back: () => false, trouble, menu: null, names: null, title: null, hint: '' };
  const called = (kind: string): string => nameOf(kind, lines?.[kind] ?? [], where, t);
  const kinds = kindsOf(where);
  return {
    bed, open, touch, back, trouble,
    breeding: litter !== null,
    title: litter !== null ? t.menagerie.youngOf([called(open!), ...(mate ? [called(mate)] : [])]) : null,
    hint: litter === null ? t[where].choose : mate ? say.chooseCrossed : say.chooseYoung,
    menu: open && lines && litter === null && (
      <RootedMenu key={open} kind={open} where={where} line={lines[open] ?? []} act={act} others={kinds.filter((k) => k !== open).map((k) => ({ key: k, name: called(k) }))} onMate={touch} onLine={(line) => grow(open, line)} onShut={back} {...{ busy, onCover }} />
    ),
    names: !crossing && (
      <div className="names" role="group" aria-label={t[where].title}>
        {litter === null ? (
          kinds.map((k) => (
            <button key={k} aria-pressed={k === open} onClick={() => (k === open ? back() : touch(k))}>
              {called(k)}
            </button>
          ))
        ) : (
          <>
            {bed?.litter?.map((k, i) => {
              const young = i > 0 && i <= YOUNG;
              return (
                <button key={`${i} ${k.name}`} aria-pressed={i === 0} disabled={busy || growing || i > YOUNG} onClick={() => touch(i)}>
                  {young ? say.young(i) : mate ? called(i ? mate : open!) : say.parent}
                </button>
              );
            })}
            <button className="quiet" disabled={busy || growing} onClick={() => go(rooted(open!, anySeed(), mate), true)}>
              {say.others}
            </button>
            <button className="quiet" onClick={back}>
              {t[where].done}
            </button>
          </>
        )}
      </div>
    ),
  };
}
