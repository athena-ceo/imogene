// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// All that lives somewhere, by its portraits, in the very view that images have: one sees everyone at once, looks at one, and chooses whom
// to breed.
import type { ReactNode } from 'react';
import { type Cell, Flower } from './Flower';
import { useWords } from '../words';
import { Breeding, type Choosing } from './Choosing';

/** One of them. Its face is its portrait, or what stands for it until that is taken. */
export type One = Cell & { name: string; face: ReactNode };
export type Collected = {
  title: string;
  ones: One[];
  /** The one that is looked at. */
  heart: string | null;
  /** Null where one is there to choose something else. */
  choosing: Choosing | null;
  /** They are bred one at a time. */
  alone?: boolean;
  /** Nothing of them is cut off: a crown is as wide as it is high. */
  whole?: boolean;
  onLook: (id: string) => void;
  onLess: () => void;
  onBreed: (ids: string[]) => void;
  menu: ReactNode;
  busy: boolean;
};

const NARROW = 560;

/** `top` is above them. `instead` is there in place of the way to breed. */
export function Collection({ title, ones, heart, choosing, alone, whole, onLook, onLess, onBreed, menu, busy, where, top, instead }: Collected & { where: string; top: ReactNode; instead?: ReactNode }) {
  const t = useWords();
  const chosen = choosing?.chosen ?? [];
  return (
    <main className={heart ? 'evolution keepers looking' : 'evolution keepers'} data-where={where} style={{ '--many': ones.length } as React.CSSProperties}>
      {top}
      <Flower
        name={title}
        cells={ones}
        draw={({ face }) => face}
        says={({ name }) => ({ look: name, choose: t.breeding.toBreed(name) })}
        shape={whole ? 1 : innerWidth < NARROW ? 1.05 : 1.22}
        even
        heart={heart}
        way="flower"
        chosen={choosing && chosen}
        full={choosing?.full}
        onLook={onLook}
        onChoose={(id) => choosing?.toggle(id)}
        onLess={onLess}
      />
      <div className={heart ? 'foot looked' : 'foot'}>
        {menu}
        {instead ??
          (choosing && (
            <div className="breeds">
              <Breeding many={chosen.length} faces={ones.filter((k) => chosen.includes(k.id)).sort((a, b) => chosen.indexOf(a.id) - chosen.indexOf(b.id))} onLeave={choosing.toggle} alone={alone} busy={busy} onBreed={() => onBreed(chosen)} />
            </div>
          ))}
      </div>
    </main>
  );
}
