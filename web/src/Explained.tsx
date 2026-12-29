// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A formula to read. Resting on any word of it opens a card that shows what that word does there.
import { type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { type Meaning, meaning } from './draft';
import { type Tree, isCall } from './drawing/plan';
import { changed, pretty, standing, treeOf, within, words } from './formula';
import { membrane, outline } from './membrane';
import { Link, Picture, SAMPLE, Toned, useColumns, useMe, useSize } from './pieces';
import { go } from './place';
import { useHeld } from './trail';
import { type Words, useWords } from './words';

const REST = 450; // milliseconds on a word before its card opens
const NEXT = 220; // and on another, once one is open
const GONE = 380; // before it closes, so that one can reach it
const NARROW = 860; // less, and the card comes up from the foot of the screen
const EDGE = 12;
const WIDE = 304; // inside the card
const LARGE = { width: 286, height: 220 };
const SMALL = { width: 80, height: 62 };
const FEWER = 3; // more than so many small ones, and they are smaller
const SMALLER = { width: 66, height: 52 };

/** A formula laid out in the width there is. What differs from another formula can be marked, or one part of it. */
export function Formula({ text, unlike, part, photos = [] }: { text: string; unlike?: string; part?: [number, number]; photos?: string[] }) {
  const t = useWords();
  const [ref, { width }] = useSize<HTMLPreElement>();
  const columns = useColumns(ref, width);
  const all = useMemo(() => standing(text), [text]);
  const solid = useMemo(() => words(text).filter((w) => w.kind !== 'space'), [text]);
  const [open, setOpen] = useState<number | null>(null); // the word whose card is open
  const [stop, setStop] = useState(0); // the word the keyboard comes to
  const timer = useRef(0);
  const finger = useRef(false);
  const page = useMe().me?.admitted;
  useHeld(ref, 'formula', width > 0);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => (clearTimeout(timer.current), setOpen(null), setStop(0)), [text]);

  const wait = (what: () => void, time: number): void => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(what, time);
  };
  const stay = (): void => clearTimeout(timer.current);
  const close = (): void => (stay(), setOpen(null));
  const wordAt = (e: { target: EventTarget }): number | null => {
    const word = (e.target as Element).closest<HTMLElement>('[data-word]');
    return word ? Number(word.dataset.word) : null;
  };
  const mouse = (what: (n: number | null) => void) => (e: PointerEvent): void => void (e.pointerType === 'touch' || what(wordAt(e)));
  const find = (n: number): HTMLElement | null => ref.current?.querySelector(`[data-word="${n}"]`) ?? null;

  const said = open === null ? null : all[open]!;
  const about = useMemo(() => said && meaning(treeOf(text), said.path), [said, text]);
  const covered = (n: number): boolean => !!said && n >= said.from && n < said.to;
  return (
    <>
      <pre
        className="formula"
        ref={ref}
        aria-label={t.formula}
        onPointerDown={(e) => void (finger.current = e.pointerType === 'touch')}
        onPointerOver={mouse((n) => (n !== null ? wait(() => setOpen(n), open === null ? REST : NEXT) : open === null ? stay() : wait(close, GONE)))}
        onPointerLeave={mouse(() => (open === null ? stay() : wait(close, GONE)))}
        onClick={(e) => {
          const n = wordAt(e);
          if (n === null || getSelection()?.toString()) return; // it may be read to be copied
          stay();
          const its = meaning(treeOf(text), all[n]!.path);
          // a finger cannot rest on a word: it opens the card, and the way to the gene is there
          if (!finger.current && page && its.kind === 'gene' && its.page) go({ screen: 'genes', gene: its.gene });
          else setOpen(n);
        }}
        onFocus={(e) => {
          const n = wordAt(e);
          if (n === null || !e.target.matches(':focus-visible')) return;
          stay();
          setStop(n);
          setOpen(n);
        }}
        onBlur={(e) => void (e.relatedTarget && !(e.relatedTarget as Element).closest('.meaning') && close())}
        onKeyDown={(e) => {
          const n = wordAt(e);
          if (n === null) return;
          finger.current = false;
          if (e.key === 'Enter') return void (e.preventDefault(), (e.target as HTMLElement).click());
          const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (!by) return;
          e.preventDefault();
          const stops = [...ref.current!.querySelectorAll<HTMLElement>('[data-word]')];
          stops[stops.indexOf(find(n)!) + by]?.focus();
        }}
      >
        <Toned
          text={pretty(text, columns)}
          mark={unlike ? changed(text, unlike) : part ? within(text, part) : [0, 0]}
          each={(w, n) => {
            const className = [covered(n) && 'covered', n === open && 'told'].filter(Boolean).join(' ');
            if (w.kind === 'bracket') return { className };
            // the first word is after the first bracket
            return { className, 'data-word': n, role: 'button', tabIndex: n === stop || (!stop && n === 1) ? 0 : -1 };
          }}
        />
      </pre>
      {about && createPortal(<Card key={said!.path} about={about} name={solid[open!]!.text} photos={photos.length ? photos : [SAMPLE]} page={!!page} word={() => find(open!)} onShut={close} onStay={stay} onLeave={() => wait(close, GONE)} />, document.body)}
    </>
  );
}

const share = (v: number): string => String(Math.round(Math.min(1, Math.max(0, v)) * 100));
const flatOf = (t: Tree): string => (typeof t === 'number' ? `rgb(${[t, t, t].map((v) => `${share(v)}%`).join(' ')})` : isCall(t) ? '' : `rgb(${t.rgb.map((v) => `${share(v)}%`).join(' ')})`);

function sentence(about: Meaning, t: Words): string {
  const say = t.meaning;
  switch (about.kind) {
    case 'layer':
      return say.layers[about.layer];
    case 'gene':
      return t.genes.about[about.gene]!;
    case 'rhythm':
      return say.rhythms[about.rhythm]!;
    case 'pace':
    case 'reach':
    case 'value':
      return say[about.kind];
    case 'colour':
      return say.colour(about.rgb.map(share), about.near);
    case 'setting':
      return about.setting.seed ? say.seed(about.gene) : say.setting(t.settings[about.setting.name!]!, about.gene);
  }
}

/** A part of the image by itself, or a colour or a grey as it is. */
function Seen({ of, photos, width, height, id, large }: { of: Tree; photos: string[]; width: number; height: number; id: string; large?: boolean }) {
  return (
    <span className="seen" style={{ width, height, borderRadius: outline(membrane(id), large ? 0.7 : 1), background: flatOf(of) }}>
      {isCall(of) && <Picture tree={of} width={width} height={height} photos={photos} />}
    </span>
  );
}

/** Stems from what goes in to what comes out. */
const Stems = ({ from, apart }: { from: number; apart: number }) => (
  <svg viewBox={`0 0 ${WIDE} 34`} preserveAspectRatio="none" aria-hidden="true">
    {Array.from({ length: from }, (_, i) => WIDE / 2 + (i - (from - 1) / 2) * apart).map((x) => (
      <path key={x} d={`M${x} 0C${x} 20 ${WIDE / 2} 12 ${WIDE / 2} 34`} />
    ))}
  </svg>
);

type Props = { about: Meaning; name: string; photos: string[]; page: boolean; word: () => HTMLElement | null; onShut: () => void; onStay: () => void; onLeave: () => void };

function Card({ about, name, photos, page, word, onShut, onStay, onLeave }: Props) {
  const t = useWords();
  const card = useRef<HTMLElement>(null);
  const shut = useRef(onShut);
  shut.current = onShut;

  useLayoutEffect(() => {
    const own = card.current!;
    /** Beside the end of its line, or on the other side of the formula, or under the word: always whole on the screen. */
    const put = (): void => {
      const at = word();
      if (!at || innerWidth <= NARROW) return void Object.assign(own.style, { left: '', top: '' });
      const r = at.getBoundingClientRect();
      const formula = at.closest('.formula')!;
      const line = [...formula.children].flatMap((e) => [...e.getClientRects()]).filter((q) => q.width && Math.abs(q.top - r.top) < 6);
      const [end, start] = [Math.max(...line.map((q) => q.right)) + 18, formula.getBoundingClientRect().left - 18 - own.offsetWidth];
      const beside = end + own.offsetWidth <= innerWidth - EDGE ? end : start >= EDGE ? start : null;
      const under = r.bottom + 10 + own.offsetHeight <= innerHeight - EDGE ? r.bottom + 10 : r.top - 10 - own.offsetHeight;
      const top = beside === null ? under : r.top - 26;
      own.style.left = `${beside ?? Math.max(EDGE, Math.min(r.left, innerWidth - EDGE - own.offsetWidth))}px`;
      own.style.top = `${Math.max(EDGE, Math.min(top, innerHeight - EDGE - own.offsetHeight))}px`;
    };
    put();
    // the word stays in sight above a card that comes up from the foot
    const at = word();
    if (at && innerWidth <= NARROW && at.getBoundingClientRect().bottom > own.getBoundingClientRect().top - EDGE) at.scrollIntoView({ block: 'start' });
    const stop = new AbortController();
    const { signal } = stop;
    addEventListener('scroll', put, { signal, capture: true, passive: true });
    addEventListener('resize', put, { signal });
    // before anything else on the page hears it, which would close more than the card
    addEventListener('keydown', (e) => e.key === 'Escape' && (e.preventDefault(), e.stopPropagation(), shut.current()), { signal, capture: true });
    addEventListener('pointerdown', (e) => void ((e.target as Element).closest?.('.meaning,[data-word]') || shut.current()), { signal, capture: true });
    return () => stop.abort();
  }, []); // eslint-disable-line

  const gives = 'gives' in about ? about.gives : about.kind === 'colour' ? ({ rgb: about.rgb } as Tree) : about.kind === 'value' ? about.value : null;
  const own = about.kind === 'gene' ? about.own : [];
  const small = own.length > FEWER ? SMALLER : SMALL;
  const gap = own.length > FEWER ? 8 : 16;
  return (
    <aside className="meaning" role="dialog" aria-label={name} ref={card} onPointerEnter={onStay} onPointerLeave={(e) => void (e.pointerType === 'touch' || onLeave())}>
      <h2>{name}</h2>
      <p>{sentence(about, t).replace(/\.?$/, '.')}</p>
      {own.length > 0 && (
        <>
          <div className="given" style={{ gap }}>
            {own.map((of, i) => (
              <Seen key={i} of={of} photos={photos} {...small} id={`${name}${i}`} />
            ))}
          </div>
          <Stems from={own.length} apart={small.width + gap} />
        </>
      )}
      {gives !== null && (
        <div className="gives" role="img" aria-label={t.meaning.gives(name)}>
          <Seen of={gives} photos={photos} {...LARGE} id={name} large />
        </div>
      )}
      {about.kind === 'setting' && (
        <div className="tries">
          {about.tries.map(({ value, gives }, i): ReactNode => (
            <figure key={value} aria-current={i === about.at || undefined}>
              <Seen of={gives} photos={photos} {...SMALL} id={`${name}${i}`} />
              <figcaption>{i === about.at ? t.meaning.here : String(+value.toFixed(3))}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {about.kind === 'gene' && about.page && page && (
        <Link className="quiet" to={{ screen: 'genes', gene: about.gene }}>
          {t.meaning.open}
        </Link>
      )}
      <button className="shut" aria-label={t.island.shut} onClick={onShut}>
        ×
      </button>
    </aside>
  );
}
