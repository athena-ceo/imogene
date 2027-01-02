// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Several are chosen to breed from in the same way, whatever they are: by the bud on each of them. At the foot of the screen one reads how,
// or sees who was chosen, next to the one button that breeds them, which is always there.
import type { ReactNode } from 'react';
import { membrane, outline } from '../membrane';
import { useLeft } from '../trail';
import { useWords } from '../words';

export type Choosing = {
  /** In the order in which they were chosen: where it matters, the line of the first goes on. */
  chosen: string[];
  toggle: (key: string) => void;
  /** No other can be added. Where only one can be chosen, another takes its place instead. */
  full: boolean;
};

/** What is chosen among those that are `there`, up to so many. It is found again as it was left, by `where`. */
export function useChoosing(where: string, there: readonly string[], most: number): Choosing {
  const [left, setLeft] = useLeft<string[]>(`${where} chosen to breed`, []);
  const chosen = left.filter((key) => there.includes(key));
  return {
    chosen,
    toggle: (key) => setLeft(chosen.includes(key) ? chosen.filter((k) => k !== key) : most === 1 ? [key] : chosen.length < most ? [...chosen, key] : chosen),
    full: most > 1 && chosen.length >= most,
  };
}

/** What a bud carries: that it can be added, or that it is. */
export const Sign = ({ on = false }: { on?: boolean }) => (
  <svg className="plus" viewBox="0 0 24 24" aria-hidden="true">
    <path d={on ? 'M5 13l5 5 9-11' : 'M12 5v14M5 12h14'} />
  </svg>
);

type Chosen = { id: string; name: string; face: ReactNode };
type Breeding = {
  many: number;
  /** Who they are, where there is room to show them. A touch leaves one out. */
  faces?: readonly Chosen[];
  onLeave?: (id: string) => void;
  /** Only one can be bred at a time. */
  alone?: boolean;
  busy: boolean;
  /** Without it, the form around the button is sent. */
  onBreed?: () => void;
};
/** How to breed: what to touch, or who was chosen, and the button. */
export function Breeding({ many, faces = [], onLeave, alone = false, busy, onBreed }: Breeding) {
  const t = useWords();
  const say = t.breeding;
  const [before, after] = alone ? say.touchOne : say.touchEach;
  return (
    <>
      {many === 0 ? (
        <p className="how-to">
          {before}{' '}
          <i role="img" aria-label="+">
            <Sign />
          </i>{' '}
          {after}
        </p>
      ) : (
        faces.length > 0 && (
          <div className="parents" role="group" aria-label={say.chosen}>
            {faces.map(({ id, name, face }) => (
              <button key={id} type="button" aria-label={say.leaveOut(name)} title={say.leaveOut(name)} onClick={() => onLeave?.(id)}>
                <span style={{ borderRadius: outline(membrane(id)) }}>{face}</span>
                <b>{name}</b>
              </button>
            ))}
          </div>
        )
      )}
      <button type={onBreed ? 'button' : 'submit'} className="go" disabled={!many || busy} onClick={onBreed}>
        {t.breed(many)}
      </button>
    </>
  );
}
