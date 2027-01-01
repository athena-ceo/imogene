// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The guide, a part at a time: what it says of the page one is on comes up over it, in its own words.
import { useEffect, useRef, useState } from 'react';
import { type Me } from './api';
import { Link, useMe } from './pieces';
import type { Place } from './place';
import { type Words, useWords } from './words';

type Steps = Words['guide']['steps'];
export type Part = keyof Steps;
export type Step = { [P in Part]: keyof Steps[P] }[Part];
type Ideas = Words['guide']['ideas'];
/** What has a heading of its own among the ideas. */
export type Idea = Exclude<{ [K in keyof Ideas]: Ideas[K] extends string[] ? K : never }[keyof Ideas], 'sides' | 'chosen' | 'drifting' | 'grown'>;
type Topic = { title: (t: Words) => string; part: Part; steps: Step[]; ideas: Idea[] };

/** The steps of a part, as they are told to this person: some are only there where Imogene can be asked in words. */
export const stepsOf = (part: Part, t: Words, me: Me | null): { key: Step; title: string; text: string }[] =>
  (Object.entries(t.guide.steps[part]) as [Step, string[]][]).map(([key, [title, text, withWords]]) => ({ key, title: title!, text: (me?.words && withWords) || text! })).filter(({ text }) => text);

/** The text of a step. Between asterisks: what is written on a button. */
export const Told = ({ text }: { text: string }) => <p>{text.split('*').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</p>;

const IMAGES = (t: Words): string => t.guide.parts.images;
const CREATURES = (t: Words): string => t.guide.parts.creatures;
const PARTS: Part[] = ['images', 'creatures', 'island'];
const ALL: Topic = { title: () => 'Imogene', part: 'images', steps: ['begin', 'pick', 'keep', 'pond', 'menu'], ideas: ['evolution', 'environment'] };
const HAND: Topic = { title: IMAGES, part: 'images', steps: ['closer', 'pond', 'menu'], ideas: ['lisp', 'choices', 'programs'] };
const PORTRAIT: Topic = { title: CREATURES, part: 'creatures', steps: ['portrait', 'family'], ideas: ['bodies', 'plans'] };
/** What the guide has to say of each page. The first step is the one that is open. A step from another part has a title that is clear without it. */
const TOPICS: { [S in Place['screen']]: Topic | null } = {
  home: ALL,
  start: { title: IMAGES, part: 'images', steps: ['begin', 'pick'], ideas: ['evolution', 'programs', 'nature'] },
  pool: { title: IMAGES, part: 'images', steps: ['pick', 'none', 'closer', 'keep', 'menu', 'back'], ideas: ['environment', 'programs', 'lisp'] },
  garden: { title: IMAGES, part: 'images', steps: ['back', 'keep', 'menu', 'pond'], ideas: ['environment', 'evolution'] },
  keep: { title: IMAGES, part: 'images', steps: ['keep', 'menu', 'back'], ideas: ['environment'] },
  genes: HAND,
  playground: HAND,
  pond: { title: (t) => t.guide.ideas.pond[0]!, part: 'images', steps: ['pond'], ideas: ['pond', 'choices'] },
  menagerie: { title: CREATURES, part: 'creatures', steps: ['meet', 'young', 'words', 'dress', 'family', 'portrait'], ideas: ['bodies', 'plans', 'sea', 'air', 'seabed', 'meadow'] },
  descent: { title: CREATURES, part: 'creatures', steps: ['family', 'young'], ideas: ['plans', 'bodies'] },
  portrait: PORTRAIT,
  album: PORTRAIT,
  island: { title: (t) => t.guide.parts.island, part: 'island', steps: ['ashore', 'grows', 'reshape', 'settle'], ideas: ['life', 'nature'] },
  life: { title: (t) => t.life.title, part: 'island', steps: ['watch', 'mind', 'reefs', 'home', 'round'], ideas: ['life', 'minds', 'reefs'] },
  return: { title: (t) => t.life.title, part: 'island', steps: ['round'], ideas: ['life', 'nature'] },
  people: ALL,
  data: ALL,
  password: null,
  about: null,
  guide: null,
  ideas: null,
};

/** The question mark at the top of every page. Give it the screen as its key: another page begins anew. */
export function Help({ screen }: { screen: Place['screen'] }) {
  const topic = TOPICS[screen];
  return topic && <Asked {...topic} />;
}

function Asked({ title, part, steps, ideas }: Topic) {
  const t = useWords();
  const { me } = useMe();
  const box = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  const told = PARTS.flatMap((p) => stepsOf(p, t, me));
  const known = steps.flatMap((key) => told.find((s) => s.key === key) ?? []);
  const [open, setOpen] = useState<Step | null>(steps[0]!);
  useEffect(() => {
    if (!shown) return;
    const stop = new AbortController();
    // before anything else on the page hears it, which would close more than this
    addEventListener('keydown', (e) => e.key === 'Escape' && (e.preventDefault(), e.stopPropagation(), box.current!.hidePopover()), { signal: stop.signal, capture: true });
    return () => stop.abort();
  }, [shown]);
  return (
    <>
      <button className="ask" aria-label={t.guide.ask} title={t.guide.ask} aria-expanded={shown} popoverTarget="help">
        <i aria-hidden="true">?</i>
      </button>
      <section id="help" popover="auto" role="dialog" aria-label={t.guide.ask} ref={box} onToggle={(e) => setShown(e.newState === 'open')}>
        <header>
          <h2>{title(t)}</h2>
          <button aria-label={t.island.shut} popoverTarget="help" popoverTargetAction="hide">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M3 3l14 14M17 3L3 17" />
            </svg>
          </button>
        </header>
        {known.map(({ key, title, text }) => (
          <div key={key}>
            <h3>
              <button aria-expanded={key === open} onClick={() => setOpen(key === open ? null : key)}>
                {title}
                <svg viewBox="0 0 22 14" aria-hidden="true">
                  <path d="M3 3l8 8 8-8" />
                </svg>
              </button>
            </h3>
            {key === open && <Told text={text} />}
          </div>
        ))}
        <footer>
          <p>{t.guide.pages.ideas}</p>
          {ideas.map((idea) => (
            <Link key={idea} to={{ screen: 'ideas', at: idea }}>
              <span>{t.guide.ideas[idea][0]}</span>
            </Link>
          ))}
          <Link to={{ screen: 'guide', at: part }}>
            <span>{t.guide.whole}</span>
          </Link>
        </footer>
      </section>
    </>
  );
}
