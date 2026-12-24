// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Pieces that several screens share.
import { type CSSProperties, type MouseEvent, type ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react';
import type { Tree } from './drawing/plan';
import { type Me, Refusal } from './api';
import { changed, pretty, words } from './formula';
import { spin } from './helix';
import { type Place, go, write } from './place';
import { coloursOf, paint } from './studio';
import { explain, useWords } from './words';

/** An image, drawn at the size it is given. */
export function Picture({ tree, width, height, photos, className }: { tree: Tree; width: number; height: number; photos: string[]; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (width > 0 && height > 0) void paint(canvas.current!, tree, width, height, photos).catch(() => undefined);
  }, [tree, width, height, photos.join()]);
  // a canvas has more pixels than its size on a fine screen, so its size is said; a style sheet may say another
  return <canvas ref={canvas} className={className} style={{ '--w': `${width}px`, '--h': `${height}px` } as CSSProperties} />;
}

/** Who is here: null while the server has not said. Only it knows; this is its last answer. */
export const MeContext = createContext<{ me: Me | null; setMe: (me: Me) => void }>({ me: null, setMe: () => undefined });
export const useMe = () => useContext(MeContext);

/** The size of an element, followed as it changes. */
export function useSize<T extends HTMLElement>(): [React.RefObject<T | null>, { width: number; height: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [element, setElement] = useState<T | null>(null);
  useEffect(() => setElement(ref.current)); // a screen may put another element in its place
  useEffect(() => {
    if (!element) return;
    const watcher = new ResizeObserver(([e]) => setSize({ width: e!.contentRect.width, height: e!.contentRect.height }));
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [element]);
  return [ref, size];
}

export function Link({ to, children, ...more }: { to: Place; children: ReactNode; className?: string; 'aria-current'?: 'page'; 'aria-label'?: string }) {
  const follow = (e: MouseEvent): void => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    go(to);
  };
  return (
    <a href={write(to)} onClick={follow} {...more}>
      {children}
    </a>
  );
}

const PATIENCE = 450;

/** The double helix, once something has taken more than a moment. */
export function Waiting({ when }: { when: boolean }) {
  const t = useWords();
  const [long, setLong] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!when) return setLong(false);
    const timer = setTimeout(() => setLong(true), PATIENCE);
    return () => clearTimeout(timer);
  }, [when]);
  useEffect(() => {
    if (!long) return;
    return spin(canvas.current!, coloursOf([...document.querySelectorAll<HTMLCanvasElement>('main canvas')].slice(0, 12)));
  }, [long]);
  return long ? (
    <div className="waiting" role="status" aria-label={t.working}>
      <canvas ref={canvas} />
    </div>
  ) : null;
}

/** Runs one thing at a time, and holds what went wrong with it. */
export function useWork(): { busy: boolean; trouble: Refusal | null; work: (what: () => Promise<unknown>) => Promise<void> } {
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<Refusal | null>(null);
  const work = async (what: () => Promise<unknown>): Promise<void> => {
    setBusy(true);
    setTrouble(null);
    try {
      await what();
    } catch (e) {
      if (!(e instanceof Refusal)) console.error(e);
      setTrouble(e instanceof Refusal ? e : new Refusal('unexpected'));
    } finally {
      setBusy(false);
    }
  };
  return { busy, trouble, work };
}

export function Trouble({ with: trouble }: { with: Refusal | null }) {
  const t = useWords();
  return trouble ? (
    <p className="trouble" role="alert">
      {explain(t, trouble)}
    </p>
  ) : null;
}

/** A field to say something in words. Enter sends it. */
export function Saying({ label, example, value, onChange }: { label: string; example: string; value: string; onChange: (said: string) => void }) {
  return (
    <textarea
      className="words"
      rows={2}
      maxLength={300}
      aria-label={label}
      placeholder={example}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.shiftKey) return;
        e.preventDefault();
        e.currentTarget.form!.requestSubmit();
      }}
    />
  );
}

/** What cannot be undone is asked twice, on the same button. */
export function SureButton({ label, sure, disabled, onSure }: { label: string; sure: string; disabled?: boolean; onSure: () => void }) {
  const [asked, setAsked] = useState(false);
  return (
    <button className={asked ? 'quiet sure' : 'quiet'} disabled={disabled} onClick={() => (asked ? onSure() : setAsked(true))} onBlur={() => setAsked(false)}>
      {asked ? sure : label}
    </button>
  );
}

/** Choose a photo from the computer or the phone. */
export function PhotoButton({ label, onPhoto }: { label?: string; onPhoto: (file: File) => void }) {
  const t = useWords();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className="quiet" onClick={() => input.current!.click()}>
        {label ?? t.choosePhoto}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onPhoto(file);
        }}
      />
    </>
  );
}

/** The person's photo, or the sample when there is none to show. */
export const SAMPLE = `${import.meta.env.BASE_URL}sample.jpg`;

/** A formula laid out in the width there is. What differs from another formula can be marked. */
export function Formula({ text, unlike }: { text: string; unlike?: string }) {
  const t = useWords();
  const [ref, { width }] = useSize<HTMLPreElement>();
  const [letter, setLetter] = useState(9);
  useEffect(() => {
    const g = document.createElement('canvas').getContext('2d')!;
    g.font = getComputedStyle(ref.current!).font;
    setLetter(g.measureText('0').width);
  }, [ref]);
  const laid = words(pretty(text, Math.max(20, Math.floor(width / letter))));
  const [from, to] = unlike ? changed(text, unlike) : [0, 0];
  let word = 0; // spaces are not counted: they depend on the width
  return (
    <pre className="formula" ref={ref} tabIndex={0} aria-label={t.formula}>
      {laid.map((w, n) => {
        const at = w.kind === 'space' ? -1 : word++;
        const mark = at >= from && at < to;
        // a colour's name is underlined in that colour
        return (
          <span key={n} className={mark ? `${w.kind} mark` : w.kind} style={w.kind === 'value' && CSS.supports('color', w.text) ? { borderBottom: `3px solid ${w.text}` } : undefined}>
            {w.text}
          </span>
        );
      })}
    </pre>
  );
}
