// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What a long page holds: beside it where there is room, and elsewhere a bar that stays at the top and opens.
import { type RefObject, useEffect, useRef, useState } from 'react';
import { useReturning } from '../trail';
import { useWords } from '../words';

type Part = { id: string; title: string };
const READ = 0.35; // how far down the screen a part has come when one is reading it

/** The parts of `page` are its headings that have an id. Going to one adds no page to the way back, and its address can be shared. */
export function Contents({ page }: { page: RefObject<HTMLElement | null> }) {
  const t = useWords();
  const own = useRef<HTMLElement>(null);
  const [parts, setParts] = useState<Part[]>([]);
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const returning = useReturning();
  const headings = (): HTMLElement[] => [...page.current!.querySelectorAll<HTMLElement>('h2[id]')];

  // not before the page is there, which comes after its contents
  useEffect(() => setParts(headings().map((h) => ({ id: h.id, title: h.textContent! }))), [t]);
  useEffect(() => {
    const look = (): void => {
      const foot = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      const all = headings();
      setAt(foot ? all.length - 1 : Math.max(0, all.findLastIndex((h) => h.getBoundingClientRect().top < innerHeight * READ)));
    };
    look();
    const stop = new AbortController();
    addEventListener('scroll', look, { signal: stop.signal, passive: true });
    addEventListener('resize', look, { signal: stop.signal });
    return () => stop.abort();
  }, []);
  useEffect(() => {
    if (location.hash && !returning) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []); // eslint-disable-line
  useEffect(() => {
    if (!open) return;
    const stop = new AbortController();
    addEventListener('pointerdown', (e) => own.current?.contains(e.target as Node) || setOpen(false), { signal: stop.signal });
    addEventListener('keydown', (e) => e.key === 'Escape' && setOpen(false), { signal: stop.signal });
    return () => stop.abort();
  }, [open]);

  const to = (id: string): void => {
    setOpen(false);
    history.replaceState(history.state, '', `#${id}`);
    const heading = document.getElementById(id)!;
    heading.scrollIntoView();
    heading.focus({ preventScroll: true }); // the keyboard goes on from there
  };
  return (
    <nav className="contents" aria-label={t.guide.contents} ref={own}>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        <b>{t.guide.contents}</b>
        <span>{parts[at]?.title}</span>
        <svg viewBox="0 0 22 14" aria-hidden="true">
          <path d="M3 3l8 8 8-8" />
        </svg>
      </button>
      <ol>
        {parts.map(({ id, title }, n) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={n === at ? 'location' : undefined} onClick={(e) => !(e.metaKey || e.ctrlKey || e.shiftKey) && (e.preventDefault(), to(id))}>
              {title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
