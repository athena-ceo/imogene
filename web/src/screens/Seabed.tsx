// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What stays in one place under the sea, as the menagerie shows it: chosen by its name or by a touch, and bred from.
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { type Refusal, api } from '../api';
import { RootedMenu, isKind } from '../menu/rooted';
import { useWork } from '../pieces';
import { go, menagerie, rooted } from '../place';
import { KINDS, type Kind, ROOTED } from '../rooted/first';
import type { Bed, Planted } from '../rooted/garden';
import { child, descended } from '../rooted/genome';
import { useWords } from '../words';
import { SEEDS, anySeed } from '../world/land';

const YOUNG = 3;
type Lines = Partial<Record<Kind, number[]>>;

const planted = (kind: Kind, line: readonly number[]): Planted => ({ name: [kind, ...line].join(' '), genes: descended(ROOTED[kind], line) });

export type Seabed = {
  /** What stands there, once it is known. */
  bed: Bed | null;
  /** The one whose menu is open, or whose young are there. */
  open: Kind | null;
  breeding: boolean;
  /** Something of it was touched: one of a kind, or one of the young. */
  touch: (what: Kind | number) => void;
  /** One step back. False when there is nothing to come back from. */
  back: () => boolean;
  trouble: Refusal | null;
  menu: ReactNode;
  names: ReactNode;
  title: string | null;
};

export function useSeabed(there: boolean, at: { rooted?: string; litter?: number }, growing: boolean, onCover: (bottom: number) => void): Seabed {
  const t = useWords();
  const say = t.seabed;
  const { busy, trouble, work } = useWork();
  const [lines, setLines] = useState<Lines | null>(null);
  useEffect(() => {
    if (there && !lines) void work(async () => setLines(await api.seabed()));
  }, [there]); // eslint-disable-line
  const open = there && isKind(at.rooted) ? at.rooted : null;
  const litter = open && at.litter !== undefined ? at.litter : null;

  const garden = useMemo(() => lines && (Object.fromEntries(KINDS.map((k) => [k, planted(k, lines[k] ?? [])])) as Bed['garden']), [lines]);
  const bed = useMemo((): Bed | null => {
    if (!garden) return null;
    if (litter === null) return { garden, litter: null, open };
    const parent = garden[open!];
    const young = Array.from({ length: YOUNG }, (_, i) => {
      const seed = (litter + i) % SEEDS;
      return { name: `${parent.name} ${seed}`, genes: child(parent.genes, seed) };
    });
    return { garden, litter: [parent, ...young], open };
  }, [garden, open, litter]);

  const grow = (kind: Kind, line: number[]): Promise<void> =>
    work(async () => {
      await api.growOn(kind, line);
      setLines((l) => ({ ...l, [kind]: line }));
    });
  const touch = (what: Kind | number): void => {
    if (typeof what === 'string') return go(rooted(what), true);
    if (!what || busy || growing || litter === null) return; // the parent is the parent already, and while others grow, those that are seen are the last ones
    void work(async () => {
      const line = [...(lines![open!] ?? []), (litter + what - 1) % SEEDS];
      await api.growOn(open!, line);
      setLines((l) => ({ ...l, [open!]: line }));
      go(rooted(open!, anySeed()), true);
    });
  };
  const back = (): boolean => {
    if (!open) return false;
    go(litter === null ? menagerie() : rooted(open), true);
    return true;
  };
  return {
    bed, open, touch, back, trouble,
    breeding: litter !== null,
    title: litter !== null ? t.menagerie.youngOf([say.kinds[open!].name]) : null,
    menu: open && lines && litter === null && <RootedMenu key={open} kind={open} line={lines[open] ?? []} onLine={(line) => void grow(open, line)} onShut={back} {...{ busy, onCover }} />,
    names: (
      <div className="names" role="group" aria-label={say.title}>
        {litter === null ? (
          KINDS.map((k) => (
            <button key={k} aria-pressed={k === open} onClick={() => (k === open ? back() : touch(k))}>
              {say.kinds[k].name}
            </button>
          ))
        ) : (
          <>
            {bed?.litter?.map((k, i) => (
              <button key={k.name} aria-pressed={i === 0} disabled={busy || growing} onClick={() => touch(i)}>
                {i ? say.young(i) : say.parent}
              </button>
            ))}
            <button className="quiet" disabled={busy || growing} onClick={() => go(rooted(open!, anySeed()), true)}>
              {say.others}
            </button>
            <button className="quiet" onClick={back}>
              {say.done}
            </button>
          </>
        )}
      </div>
    ),
  };
}
