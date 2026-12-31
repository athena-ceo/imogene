// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Creatures described in words: the field where one says it, and those that come of it. Claude writes them on the server;
// here each one learns to walk, and comes ashore when it can.
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Answer, Refusal, api } from '../api';
import { cloth } from '../creatures/garden';
import { type Creature, genesOf } from '../creatures/genes';
import { type Home, type Kind, nursery, wornBy } from '../creatures/home';
import type { Born } from '../creatures/nursery';
import { read } from '../creatures/spoken';
import { SKINS } from '../creatures/wardrobe';
import { Saying } from '../pieces';
import { go, menagerie } from '../place';
import { useWords } from '../words';

const EVERY = 1200; // milliseconds between two looks at what has been written

/** What it is called, before it can walk and after. */
export type Coming = Kind & { born: Born | null; corner: number };
/** `never` are the names of those that nothing taught to walk. */
export type Six = { answer: Answer | null; six: Coming[]; never: string[]; trouble: Refusal | null };

/** Learning is the same each time, and long: once is enough for as long as the page is there. */
const lessons = new Map<string, Promise<Born>>();
const taught = (key: string, ask: () => Promise<Born>): Promise<Born> => lessons.get(key) ?? lessons.set(key, ask()).get(key)!;
/** What it learns is remembered, for when the page is opened again. */
async function teach(id: string, number: number, creature: Creature, learnt?: Creature): Promise<Born> {
  const born = await nursery().ask({ kind: 'lesson', creature, seed: number + 1, learnt });
  if (born.tried) void api.learned(id, number, born.able ? genesOf(born.creature) : null).catch(() => {}); // or it will learn again
  return born;
}

export function useDescribed(home: Home | null, id: string | null, setHome: React.Dispatch<React.SetStateAction<Home | null>>): Six {
  const [heard, setHeard] = useState<{ id: string; answer?: Answer; trouble?: Refusal } | null>(null);
  const [born, setBorn] = useState<Record<string, Born>>({});
  const ready = !!home;
  useEffect(() => {
    if (!id || !ready) return;
    let gone = false;
    void (async () => {
      const known = new Set<string>();
      for (;;) {
        const answer = await api.described(id);
        const fresh = Object.entries(answer.images).filter(([image]) => !known.has(image));
        const skins = await Promise.all(fresh.map(([image, picture]) => cloth(image, picture)));
        if (gone) return;
        for (const s of skins) known.add(s.id);
        setHome((h) => h && { ...h, wardrobe: { ...h.wardrobe, all: [...h.wardrobe.all, ...skins.filter((s) => !h.wardrobe.all.some((c) => c.id === s.id))] } });
        setHeard({ id, answer });
        if (!answer.writing) return;
        await new Promise((r) => setTimeout(r, EVERY));
        if (gone) return;
      }
    })().catch((e: unknown) => {
      if (gone) return;
      const trouble = e instanceof Refusal ? e : new Refusal('unexpected');
      if (trouble.code === 'words_missing') return go(menagerie(), true); // an address that leads nowhere
      if (!(e instanceof Refusal)) console.error(e);
      setHeard((h) => ({ ...(h?.id === id && h), id, trouble }));
    });
    return () => void (gone = true);
  }, [ready, id]); // eslint-disable-line

  const answer = heard?.id === id ? heard?.answer : undefined;
  const written = answer?.creatures.length ?? 0;
  useEffect(() => {
    let gone = false;
    answer?.creatures.forEach(({ genes, lesson }, i) => {
      const key = `${id}.${i + 1}`;
      if (lesson && !lesson.genes) return;
      void taught(key, () => teach(id!, i, read(genes, 0), lesson?.genes && { ...lesson.genes, skin: 0 })).then((b) => gone || setBorn((all) => (all[key] ? all : { ...all, [key]: b })));
    });
    return () => void (gone = true);
  }, [id, written]); // eslint-disable-line

  const lost = (i: number): boolean => {
    const [one, lesson] = [born[`${id}.${i + 1}`], answer?.creatures[i]?.lesson];
    return one ? !one.able : !!lesson && !lesson.genes;
  };
  const six = useMemo(
    () =>
      !home || !answer
        ? []
        : answer.creatures.flatMap(({ name, line, genes, skin: worn }, i): Coming[] => {
            if (lost(i)) return [];
            const key = `${id}.${i + 1}`;
            const one = born[key] ?? null;
            const skin = worn ? wornBy(home.wardrobe, worn) : home.wardrobe.all[(i * 7) % SKINS.length]!;
            return [{ key, name, line, genes: genesOf(one?.creature ?? read(genes, 0)), skin, first: skin, parents: answer.creature ? [answer.creature] : [], born: one, corner: i }];
          }),
    [home, answer, born, id], // eslint-disable-line
  );
  const never = answer?.creatures.flatMap(({ name }, i) => (lost(i) ? [name] : [])) ?? [];
  const nobody = !!answer && !answer.writing && !six.length;
  const trouble = (heard?.id === id && heard?.trouble) || (nobody ? new Refusal(answer.trouble ?? 'described_empty') : null);
  return { answer: answer ?? null, six, never, trouble };
}

/** The field where a creature is described, or a change to one. */
export function Speak({ title, example, about, sayings = [], busy, onSay, onShut }: { title: string; example: string; about: string; sayings?: readonly string[]; busy: boolean; onSay: (said: string) => void; onShut: () => void }) {
  const t = useWords();
  const [said, setSaid] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const write = (): void => form.current!.querySelector('textarea')!.focus({ preventScroll: true });
  useEffect(write, []);
  return (
    <form
      className="speak"
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        if (said.trim() && !busy) onSay(said.trim());
      }}
    >
      <h3>{title}</h3>
      <Saying label={title} example={example} value={said} onChange={setSaid} />
      {sayings.length > 0 && !said && (
        <div className="sayings">
          {sayings.map((s) => (
            <button key={s} type="button" onClick={() => (setSaid(s), write())}>
              {s}
            </button>
          ))}
        </div>
      )}
      <p>{about}</p>
      <div className="acts">
        <button className="go" disabled={busy || !said.trim()}>
          {t.imagine}
        </button>
        <button className="quiet" type="button" onClick={onShut}>
          {t.menagerie.notNow}
        </button>
      </div>
    </form>
  );
}

/** How far they have come: who walks, who is still learning, and who never will. */
export function Lessons({ answer, six, never }: Pick<Six, 'answer' | 'six' | 'never'>) {
  const say = useWords().menagerie;
  const learners = six.filter((k) => !k.born).map((k) => k.name);
  const walking = six.length - learners.length;
  if (!six.length) return say.writing;
  if (!never.length && !learners.length && !answer?.writing) return say.chooseYoung;
  return (
    <>
      {walking && !answer?.writing ? say.walking(walking, six.length + never.length) : say.learning}{' '}
      {walking > 0 && !answer?.writing && learners.length > 0 && `${say.learners(learners)} `}
      {never.length > 0 && <span className="lost">{say.never(never)} </span>}
      {!learners.length && !answer?.writing && say.chooseYoung}
    </>
  );
}

/** The name of one that is still learning, with its first footprints, or of one that never will, whose footprints stop. */
export function Learning({ name, never = false }: { name: string; never?: boolean }) {
  const say = useWords().menagerie;
  return (
    <div className={never ? 'soon never' : 'soon'} role="img" aria-label={never ? say.never([name]) : say.learns(name)}>
      {name}
      <span className="feet">
        {(never ? [0, 1, 2] : [0, 1, 2, 3]).map((i) => (
          <i key={i} style={{ animationDelay: `${i * 0.3}s` }} />
        ))}
      </span>
    </div>
  );
}
