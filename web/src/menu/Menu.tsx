// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The one menu that everything has, at the foot of the screen: what it is, its name, and what can be done with it.
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Refusal } from '../api';
import { membrane, outline } from '../membrane';
import { Link, Trouble } from '../pieces';
import type { Place } from '../place';
import { useLeft } from '../trail';
import { useWords } from '../words';
import { ACTS, type Act, type Does, type Sort, offered } from './acts';

/** One way to do something: it does it, leads somewhere, opens in the menu, or says why there is nothing to do yet. `on` is what is
 * already so. */
export type Way = { on?: boolean } & ({ does: () => void } | { to: Place } | { shows: () => ReactNode } | { says: string } | { on: true });
export type Doings<S extends Sort> = Does<S, Way>;

/** What is open in the menu: an act that asks which way, or one way of it. */
export type Open = { act: Act; way: string | null } | null;
/** It is shut again for another object. */
export function useOpen(id: string | null, first: Open = null): [Open, (open: Open) => void] {
  const [state, setState] = useState({ id, open: first });
  if (state.id !== id) setState({ id, open: first });
  return [state.id === id ? state.open : first, (open) => setState({ id, open })];
}

const ICONS: Record<Act | 'go' | 'fold' | 'shut', ReactNode> = {
  look: <><path d="M2 12c4-7 16-7 20 0-4 7-16 7-20 0z" /><circle cx="12" cy="12" r="3" /></>,
  breed: <path d="M12 22v-9M12 13C12 7 8 4 3 4c0 6 3 9 9 9zM12 15c0-5 4-8 9-8 0 5-3 8-9 8z" />,
  change: <path d="M4 20l1-5L16 4l4 4L9 19zM13 7l4 4" />,
  place: <path d="M12 2v12M7 9l5 5 5-5M3 17c3 5 15 5 18 0" />,
  family: <><circle cx="6" cy="5" r="3" /><circle cx="18" cy="5" r="3" /><circle cx="12" cy="19" r="3" /><path d="M6 8c0 5 6 3 6 8M18 8c0 5-6 3-6 8" /></>,
  inside: <path d="M7 2c0 7 10 7 10 13 0 3-2 5-3 7M17 2c0 7-10 7-10 13 0 3 2 5 3 7M8.500 5h7M8.500 17h7" />,
  share: <path d="M12 15V3M7 8l5-5 5 5M4 13v6c0 1 1 2 2 2h12c1 0 2-1 2-2v-6" />,
  keep: <path d="M12 21C4 15 2 11 2 8c0-6 8-7 10-1 2-6 10-5 10 1 0 3-2 7-10 13z" />,
  go: <path d="M12 21C4 15 2 11 2 8c0-6 8-7 10-1 2-6 10-5 10 1 0 3-2 7-10 13zM12 7l-2 4 4 2-2 4" />,
  fold: <path d="M6 9l6 6 6-6" />,
  shut: <path d="M6 6l12 12M18 6L6 18" />,
};
export const Icon = ({ of }: { of: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {ICONS[of]}
  </svg>
);

const NAMED = 60;
/** The name of an object, which is a field: what is written there is said once one is done. */
function Name({ name, onName, onEnter, propose }: { name: string; onName: (name: string) => void; onEnter?: (name: string) => void; propose?: () => Promise<string[]> }) {
  const t = useWords();
  const [typing, setTyping] = useState<{ from: string; now: string } | null>(null); // while one is in the field, a name that comes meanwhile does not mix with it
  const [suit, setSuit] = useState<string[]>([]);
  const start = (): void => {
    setTyping({ from: name, now: name });
    void propose?.().then((all) => setSuit(all.filter((n) => n !== name)), () => undefined);
  };
  return (
    <>
    <input
      className="name"
      aria-label={t.name}
      placeholder={t.untitled}
      maxLength={NAMED}
      value={typing?.now ?? name}
      onFocus={start}
      onChange={(e) => setTyping({ from: name, ...typing, now: e.target.value })}
      onBlur={() => {
        if (typing && typing.now !== typing.from) onName(typing.now.trim());
        setTyping(null);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter') return;
        e.currentTarget.blur();
        onEnter?.(e.currentTarget.value.trim());
      }}
    />
    {typing && suit.length > 0 && (
      // the field stays the one that is written in
      <button type="button" className="another" tabIndex={-1} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => setTyping({ ...typing, now: suit[(suit.indexOf(typing.now) + 1) % suit.length]! })}>
        {t.menagerie.anotherName}
      </button>
    )}
    </>
  );
}

export type MenuProps<S extends Sort> = {
  sort: S;
  /** What tells it from others, for the shape of its picture. */
  id: string;
  name: string;
  picture: ReactNode;
  about: ReactNode;
  kept: boolean;
  does: Doings<S>;
  open: Open;
  onOpen: (open: Open) => void;
  /** Its name can be changed. `onEnter` is for whoever ends it with the Enter key. */
  onName?: (name: string) => void;
  onEnter?: (name: string) => void;
  /** Names that suit it, offered while its name is changed. */
  propose?: () => Promise<string[]>;
  /** What an act is called for this sort of thing, where that says more: to see it swim. */
  calls?: Partial<Record<Act, string>>;
  /** One more way, which belongs to the place where the object is. */
  also?: { act: Act; label: string; way: Way };
  /** What was just done, or what else there is to know while nothing is open. */
  children?: ReactNode;
  busy?: boolean;
  trouble?: Refusal | null;
  onShut?: () => void;
  /** Folded to its name at first, where it would hide what one came to see. */
  folded?: boolean;
  /** How much of the screen it covers at the foot, as it changes. */
  onCover?: (bottom: number) => void;
};

export function Menu<S extends Sort>({ sort, id, name, picture, about, kept, does, open, onOpen, onName, onEnter, propose, calls, also, children, busy, trouble, onShut, folded = false, onCover }: MenuProps<S>) {
  const t = useWords();
  const say = t.menu;
  const [small, setSmall] = useLeft(`menu folded ${folded}`, folded);
  const box = useRef<HTMLElement>(null);
  const labels = say.ways[sort] as Partial<Record<Act, Record<string, string>>>;
  const acts = offered(sort, does).map(({ act, ways }) => ({ act, ways: ways.map(({ name, way }) => ({ name, way, label: labels[act]?.[name] ?? '' })) }));
  if (also) {
    const mine = { name: 'here', way: also.way, label: also.label };
    const its = acts.find((a) => a.act === also.act);
    if (its) its.ways.unshift(mine);
    else acts.splice(acts.findIndex((a) => ACTS.indexOf(a.act) > ACTS.indexOf(also.act)), 0, { act: also.act, ways: [mine] });
  }
  const current = acts.find((a) => a.act === open?.act);
  const way = current?.ways.find((w) => w.name === open!.way)?.way;

  const run = (act: Act, name: string, way: Way): void => {
    if ('does' in way) {
      if (open && open.act !== act) onOpen(null);
      return way.does();
    }
    if ('shows' in way || 'says' in way) onOpen(open?.act === act && open.way === name && !(current && current.ways.length > 1) ? null : { act, way: name });
  };
  const press = (act: Act, ways: { name: string; way: Way }[]): void => {
    if (ways.length === 1) return run(act, ways[0]!.name, ways[0]!.way);
    // what belongs to the place is what one most likely came for
    onOpen(open?.act === act ? null : { act, way: ways[0]!.name === 'here' ? 'here' : null });
  };

  const more = useRef<HTMLDivElement>(null);
  // Escape shuts what is open in the menu and can be seen, before the screen hears it and shuts more
  const shut = useRef<(() => void) | null>(null);
  shut.current = open ? () => onOpen(null) : null;
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || !shut.current || !more.current?.checkVisibility()) return;
      e.stopImmediatePropagation();
      shut.current();
    };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, []);
  useLayoutEffect(() => {
    if (!onCover) return;
    const tell = (): void => box.current ? onCover(innerHeight - box.current.getBoundingClientRect().top) : undefined;
    const sizes = new ResizeObserver(tell);
    sizes.observe(box.current!);
    addEventListener('resize', tell);
    return () => (sizes.disconnect(), removeEventListener('resize', tell), onCover(0));
  }, []); // eslint-disable-line
  // what opens on a small screen is seen from its top
  useEffect(() => void more.current?.scrollTo({ top: 0 }), [open?.act, open?.way]);

  const nameOf = (act: Act): string => (act === 'keep' && kept ? say.letGo : (calls?.[act] ?? say.acts[act]));
  const button = (label: ReactNode, name: string, act: Act, way: Way, icon?: ReactNode): ReactNode =>
    'to' in way ? (
      <Link key={name} to={way.to}>
        {icon}
        {label}
      </Link>
    ) : (
      <button key={name} type="button" aria-expanded={'shows' in way || 'says' in way ? open?.act === act && open.way === name : undefined} aria-pressed={way.on} aria-disabled={!('does' in way) && !('shows' in way) && !('says' in way) ? true : undefined} disabled={busy && 'does' in way} onClick={() => run(act, name, way)}>
        {icon}
        {label}
      </button>
    );
  const inside = !small && (current ? { shown: way && 'shows' in way ? way.shows() : null, said: way && 'says' in way ? way.says : null } : null);
  return (
    <section className={small ? 'menu folded' : 'menu'} role="group" aria-label={say.of(name || t.untitled)} data-sort={sort} ref={box}>
      <div className="acts-bar">
        <div className="who-is">
          <span style={{ borderRadius: outline(membrane(id)) }}>{picture}</span>
          <div>
            {onName ? <Name key={id} name={name} {...{ onName, onEnter, propose }} /> : <strong>{name}</strong>}
            <small>{about}</small>
          </div>
        </div>
        {!small && (
          <div className="acts-of" role="toolbar" aria-label={say.title}>
            {acts.map(({ act, ways }) => {
              const icon = <Icon of={act === 'keep' && kept ? 'go' : act} />;
              const [only] = ways;
              if (ways.length === 1) return <span key={act}>{button(nameOf(act), only!.name, act, only!.way, icon)}</span>;
              return (
                <span key={act}>
                  <button type="button" aria-expanded={open?.act === act} onClick={() => press(act, ways)}>
                    {icon}
                    {nameOf(act)}
                  </button>
                </span>
              );
            })}
          </div>
        )}
        <div className="ends-of">
          <button type="button" className="fold-it" aria-label={small ? say.unfold : say.fold} aria-expanded={!small} onClick={() => setSmall(!small)}>
            <Icon of="fold" />
          </button>
          {onShut && (
            <button type="button" aria-label={t.island.shut} onClick={onShut}>
              <Icon of="shut" />
            </button>
          )}
        </div>
      </div>
      {!small && (inside || children || trouble) && (
        <div className="more-of" ref={more}>
          {current && current.ways.length > 1 && (
            <div className="ways-of" role="group" aria-label={nameOf(current.act)}>
              {current.ways.map(({ name, way, label }) => button(label, name, current.act, way))}
            </div>
          )}
          {inside ? (
            <>
              {inside.said && <p role="status">{inside.said}</p>}
              {inside.shown}
            </>
          ) : (
            children
          )}
          <Trouble with={trouble ?? null} />
        </div>
      )}
    </section>
  );
}

/** What was done to an object, and the way back where there is one. */
export function Said({ children, onUndo }: { children: ReactNode; onUndo?: () => void }) {
  const t = useWords();
  return (
    <p role="status" className="said">
      {children}{' '}
      {onUndo && (
        <button type="button" className="quiet" onClick={onUndo}>
          {t.menagerie.bringBack}
        </button>
      )}
    </p>
  );
}

/** Before what cannot be undone, which the act itself has already asked about once. */
export function Sure({ busy, onSure, children }: { busy?: boolean; onSure: () => void; children?: ReactNode }) {
  const t = useWords();
  return (
    <>
      <p>{children ?? t.menu.forGood}</p>
      <button type="button" className="quiet sure" disabled={busy} onClick={onSure}>
        {t.remove}
      </button>
    </>
  );
}

/** A photo or a portrait over the whole screen, until it is touched. */
export function Large({ src, name, onShut }: { src: string; name: string; onShut: () => void }) {
  const t = useWords();
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => void box.current?.showModal(), []);
  return (
    <dialog className="whole-view" ref={box} aria-label={name} onClose={onShut} onClick={onShut}>
      <img src={src} alt={name} />
      <button type="button" className="shut" aria-label={t.island.shut}>
        ×
      </button>
    </dialog>
  );
}

type Choice<T> = { label: string; /** The label is also written above. */ titled?: boolean; all: readonly T[]; on?: string; busy?: boolean; picture: (one: T) => ReactNode; /** Without it, they are only shown. */ onPick?: (one: T) => void };
/** Several things to choose from, by their pictures. The one that is on is brought into view along the row. */
export function Tray<T extends { id: string; name: string; /** Said of one without a name. */ says?: string }>({ label, titled, all, on, busy, picture, onPick }: Choice<T>) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const it = row.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (it) row.current!.scrollLeft = it.offsetLeft - row.current!.offsetLeft - (row.current!.clientWidth - it.clientWidth) / 2;
  }, []);
  const chooses = titled || on !== undefined;
  return (
    <div className="row-of" role="group" aria-label={label}>
      {titled && <h4>{label}</h4>}
      <div className="picks" ref={row}>
        {all.map((one) => (
          <button type="button" key={one.id} aria-label={one.says} aria-pressed={chooses ? one.id === on : undefined} disabled={busy || !onPick} onClick={() => onPick?.(one)}>
            <span style={{ borderRadius: outline(membrane(one.id)) }}>{picture(one)}</span>
            {one.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The stem that joins a menu to its object in a world: `at` says where that is on the screen at each moment, if it is in sight. */
export function Stem({ at }: { at: () => { x: number; y: number } | null }) {
  const svg = useRef<SVGSVGElement>(null);
  const where = useRef(at);
  where.current = at;
  useEffect(() => {
    let frame = 0;
    const draw = (): void => {
      frame = requestAnimationFrame(draw);
      const from = where.current();
      const menu = svg.current?.parentElement?.querySelector('.menu')?.getBoundingClientRect();
      let d = '';
      if (from && menu && from.x > 0 && from.x < innerWidth && from.y > 0 && from.y < menu.top - 6) {
        const [x, y] = [menu.left + 42, menu.top + 2];
        const bend = (y - from.y) * 0.6;
        d = `M${from.x} ${from.y + 8}C${from.x} ${from.y + bend} ${x} ${y - bend} ${x} ${y}`;
      }
      for (const path of svg.current?.children ?? []) path.setAttribute('d', d);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <svg className="joins" ref={svg} aria-hidden="true">
      <path />
      <path />
    </svg>
  );
}
