// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menu of what stays in one place under the sea. What is bred of it is kept at once, so it has nothing to keep or to let go.
import { type ReactNode, useState } from 'react';
import { rooted } from '../place';
import { KINDS, type Kind, ROOTED } from '../rooted/first';
import type { Habit } from '../rooted/genome';
import { useWords } from '../words';
import { anySeed } from '../world/land';
import { type Doings, Menu, type MenuProps, Said, useOpen } from './Menu';

/** Each way to grow, as a sign of it. */
const SIGNS: Record<Habit, string> = {
  branch: 'M26 49V33M26 33L13 21M26 33L39 20M13 21L8 9M13 21L20 10M39 20L32 8M39 20L46 10',
  frond: 'M26 49C22 36 31 22 25 4M25 38C17 38 12 33 10 27M27 29C35 29 40 24 42 18M26 19C19 19 15 14 14 9',
  crown: 'M21 48L23 29M31 48L29 29M23 29C14 28 8 20 9 10M29 29C38 28 44 20 43 10M25 28C20 21 19 13 20 5M27 28C32 21 33 13 32 5',
  mound: 'M6 46C4 18 48 18 46 46M14 44C12 32 22 36 21 28M24 45C22 36 32 38 30 27M35 45C33 37 41 38 38 31',
  vase: 'M9 48L13 20M21 48L20 20M13 20C14 17 19 17 20 20M25 48L24 7M36 48L37 7M24 7C26 3 35 3 37 7M40 48L40 26M47 48L48 26M40 26C42 23 46 23 48 26',
  glass: 'M15 48C8 32 9 18 7 6M37 48C44 32 43 18 45 6M7 6C14 12 38 12 45 6M10 20C20 27 32 27 42 20M11 34C20 40 32 40 41 34M19 48C16 32 20 20 18 10M33 48C36 32 32 20 34 10',
};

export const isKind = (k: string | null | undefined): k is Kind => KINDS.includes(k as Kind);

type Its = { kind: Kind; /** Of each birth since the first. */ line: readonly number[]; onLine: (line: number[]) => void; busy: boolean } & Partial<Pick<MenuProps<'rooted'>, 'onShut' | 'onCover' | 'trouble'>>;
export function RootedMenu({ kind, line, onLine, busy, ...rest }: Its): ReactNode {
  const t = useWords();
  const say = t.seabed;
  const [open, onOpen] = useOpen(kind);
  const [was, setWas] = useState<{ kind: Kind; line: readonly number[] } | null>(null); // before it went back
  const { habit } = ROOTED[kind]; // which hardly ever changes
  const { name, is, about } = say.kinds[kind];
  const back = (to: number[]) => ({
    does: () => {
      setWas({ kind, line });
      onOpen(null);
      onLine(to);
    },
  });
  const first = { says: say.isFirst };
  const does: Doings<'rooted'> = {
    look: { closer: { on: true } },
    breed: { young: { to: rooted(kind, anySeed()) } },
    family: { before: line.length ? back(line.slice(0, -1)) : first, first: line.length ? back([]) : first },
    inside: {
      grows: {
        shows: () => (
          <>
            <p>{about}</p>
            <p>{say.habits[habit]}</p>
          </>
        ),
      },
    },
  };
  const picture = (
    <svg className="mesh" viewBox="0 0 52 52" aria-hidden="true">
      <path d={SIGNS[habit]} />
    </svg>
  );
  return (
    <Menu sort="rooted" id={`rooted ${kind}`} kept={false} about={say.from(is, line.length)} {...{ name, picture, does, open, onOpen, busy, ...rest }}>
      {was?.kind === kind && was.line.length > line.length && (
        <Said
          onUndo={() => {
            setWas(null);
            onLine([...was.line]);
          }}
        >
          {line.length ? say.wentBack : say.wentFirst}
        </Said>
      )}
    </Menu>
  );
}
