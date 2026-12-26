// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Pieces that several screens share.
import { type CSSProperties, type MouseEvent, type ReactNode, createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Tree } from './drawing/plan';
import { type Me, Refusal } from './api';
import { changed, laidOut, pretty, typed, within, words } from './formula';
import { spin } from './helix';
import { type Place, go, write } from './place';
import { coloursOf, paint, paintLater } from './studio';
import { explain, useWords } from './words';

/** An image, drawn at the size it is given: at once, or `later`, when there are many. */
export function Picture({ tree, width, height, photos, className, later }: { tree: Tree; width: number; height: number; photos: string[]; className?: string; later?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!(width > 0 && height > 0)) return;
    if (later) return paintLater(canvas.current!, tree, width, height, photos);
    void paint(canvas.current!, tree, width, height, photos).catch(() => undefined);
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

export function Link({ to, back, children, ...more }: { to: Place; back?: boolean; children: ReactNode; className?: string; 'aria-current'?: 'page'; 'aria-label'?: string }) {
  const follow = (e: MouseEvent): void => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (back) history.back(); // to the very page it was opened from
    else go(to);
  };
  return (
    <a href={write(to)} onClick={follow} {...more}>
      {children}
    </a>
  );
}

/** Something that is on or off. */
export function Switch({ on, label, says, disabled, onTurn }: { on: boolean; label?: string; says: string; disabled?: boolean; onTurn: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onTurn}>
      <i />
      <span>{says}</span>
    </button>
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

/** What a screen gathers when it opens. An answer that comes once the screen is gone, or asked again, changes nothing. */
export function useGathered<T>(gather: () => Promise<T>, work: (what: () => Promise<unknown>) => unknown): [T | null, React.Dispatch<React.SetStateAction<T | null>>] {
  const [found, setFound] = useState<T | null>(null);
  useEffect(() => {
    let gone = false;
    void work(async () => {
      const all = await gather();
      if (!gone) setFound(all);
    });
    return () => void (gone = true);
  }, []); // eslint-disable-line
  return [found, setFound];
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
type Sure = { label: string; sure: string; className?: string; disabled?: boolean; onAsk?: () => void; onSure: () => void };
export function SureButton({ label, sure, className = 'quiet', disabled, onAsk, onSure }: Sure) {
  const [asked, setAsked] = useState(false);
  return (
    <button
      className={asked ? `${className} sure` : className}
      disabled={disabled}
      onClick={() => {
        setAsked(!asked);
        if (asked) onSure();
        else onAsk?.();
      }}
      // not at once: the row would move under the finger that has just pressed something else in it
      onBlur={() => setTimeout(() => setAsked(false), 300)}
    >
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

/** How many letters fit on a line of an element. */
export function useColumns<T extends HTMLElement>(ref: React.RefObject<T | null>, width: number): number {
  const [letter, setLetter] = useState(9);
  useEffect(() => {
    if (!ref.current) return;
    const g = document.createElement('canvas').getContext('2d')!;
    g.font = getComputedStyle(ref.current).font;
    setLetter(g.measureText('0').width);
  }, [ref, width]);
  return Math.max(20, Math.floor(width / letter));
}

/** The words of a formula in their tones, those from one to another marked. Spaces are not counted: they depend on the width. */
export function Toned({ text, mark: [from, to], as = 'mark' }: { text: string; mark: [number, number]; as?: string }) {
  let word = 0;
  return words(text).map((w, n) => {
    const space = w.kind === 'space';
    const at = space ? word : word++;
    // what is between two marked words is marked too, but not the start of a line
    const marked = at < to && (space ? at > from && !w.text.includes('\n') : at >= from);
    // a colour's name is underlined in that colour
    return (
      <span key={n} className={marked ? `${w.kind} ${as}` : w.kind} style={w.kind === 'value' && CSS.supports('color', w.text) ? { borderBottom: `3px solid ${w.text}` } : undefined}>
        {w.text}
      </span>
    );
  });
}

/** A formula laid out in the width there is. What differs from another formula can be marked, or one part of it. */
export function Formula({ text, unlike, part }: { text: string; unlike?: string; part?: [number, number] }) {
  const t = useWords();
  const [ref, { width }] = useSize<HTMLPreElement>();
  const columns = useColumns(ref, width);
  return (
    <pre className="formula" ref={ref} tabIndex={0} aria-label={t.formula}>
      <Toned text={pretty(text, columns)} mark={unlike ? changed(text, unlike) : part ? within(text, part) : [0, 0]} />
    </pre>
  );
}

const MARGINS = 46; // on both sides of what is written

/** A field to write a formula in: laid out as it is typed, in the tones a formula has everywhere. */
export function FormulaField({ text, width, mark, wrong, onType, onLay, onCaret, onUndo }: {
  text: string;
  width: number; // of what holds the field, which may itself be hidden
  mark?: [number, number];
  wrong?: boolean;
  onType: (text: string) => void;
  onLay: (text: string) => void; // the same words in another layout
  onCaret?: (caret: number) => void;
  onUndo?: () => void;
}) {
  const t = useWords();
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const columns = useColumns(field, width - MARGINS);
  const writing = (): boolean => document.activeElement === field.current;
  /** Said to the field at once, or the caret would go to the end. */
  const say = (next: { text: string; caret: number | null }, end = next.caret): void => {
    field.current!.value = next.text;
    if (next.caret !== null) field.current!.setSelectionRange(next.caret, end);
  };
  /** What is selected stays so: the caret alone, or all that is about to be written over. */
  const lay = (caret: number | null, end = caret): void => {
    const next = laidOut(text, columns, caret);
    if (next.text === text) return;
    say(next, end === caret ? next.caret : laidOut(text, columns, end).caret);
    onLay(next.text);
  };
  useLayoutEffect(() => {
    if (width > 0) writing() ? lay(field.current!.selectionStart, field.current!.selectionEnd) : lay(null);
  }, [text, columns, width > 0]);
  // the marked part is brought into view, unless the person is writing
  useEffect(() => {
    if (!mark || writing()) return;
    const seen = box.current!.querySelector<HTMLElement>('.mark,.wrong');
    if (seen) box.current!.scrollTo({ top: seen.offsetTop - 60, behavior: 'smooth' });
  }, [mark?.[0]]);
  return (
    <div className="editor" ref={box}>
      <pre aria-hidden="true">
        <Toned text={text} mark={mark ? within(text, mark) : [0, 0]} as={wrong ? 'wrong' : 'mark'} />
        {'\n'}
      </pre>
      <textarea
        ref={field}
        aria-label={t.formula}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        value={text}
        onChange={(e) => {
          const { inputType, isComposing } = e.nativeEvent as InputEvent;
          const caret = e.target.selectionStart;
          const next = isComposing ? { text: e.target.value, caret } : typed(text, e.target.value, caret, inputType, columns);
          if (next.text !== e.target.value) say(next);
          onType(next.text);
        }}
        onBlur={() => lay(null)}
        onSelect={(e) => onCaret?.(e.currentTarget.selectionStart)}
        onKeyDown={(e) => {
          // the browser forgets what it could undo when a text is laid out
          if (!onUndo || e.key !== 'z' || !(e.metaKey || e.ctrlKey) || e.shiftKey) return;
          e.preventDefault();
          onUndo();
        }}
      />
    </div>
  );
}
