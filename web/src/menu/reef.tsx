// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menu of a reef of the island, or of what is left of one: whom it lets in, what it has lived on, and where it comes from.
import type { Lattice, Living } from '../ecosystem/near/living';
import { useWords } from '../words';
import { type Doings, Menu, type MenuProps, useOpen } from './Menu';

/** The mesh of a reef, as a sign of it. */
const Mesh = () => (
  <svg className="mesh" viewBox="0 0 52 52" aria-hidden="true">
    <path d="M9 48C12 30 8 22 15 8M26 48C24 32 30 24 25 5M42 48C38 34 45 20 37 9M12 36C20 30 32 42 41 32M11 24C20 28 30 17 41 22M15 12C22 16 30 10 37 13" />
  </svg>
);

export function ReefMenu({ reef, living, ...rest }: { reef: Lattice; living: Living } & Partial<Pick<MenuProps<'reef'>, 'folded' | 'onShut' | 'onCover'>>) {
  const t = useWords();
  const say = t.life.reefs;
  const [open, onOpen] = useOpen(String(reef.id));
  const { ruin, others } = reef;
  const next = (ruin ? others.ruins : !others.reefs && others.ruins) ? living.ruin : others.reefs ? living.reef : null;
  const does: Doings<'reef'> = {
    look: { closer: { on: true } },
    family: { origin: reef.parent > 0 ? { does: living.origin } : { says: t.menu.noOrigin }, another: next ? { does: next } : { says: t.menu.noOther } },
    inside: {
      life: {
        shows: () => (
          <>
            <p>{say.lets(reef.lets.grazers, reef.lets.hunters)}</p>
            <p>{say.fed(reef.dead)}</p>
            <p>
              {say.line(reef.generation, reef.young)} {say.age(reef.age)}
            </p>
          </>
        ),
      },
    },
  };
  return <Menu sort="reef" id={`reef ${reef.id}`} name={ruin ? say.ruin : say.living} picture={<Mesh />} about={ruin ? say.dead(reef.left) : say.guests(reef.guests)} kept={false} {...{ does, open, onOpen, ...rest }} />;
}
