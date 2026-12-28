// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Life on the island: creatures of the menagerie come ashore, and what becomes of their descendants is seen from the air or
// from among them, at any moment of their history.
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { Refusal } from '../api';
import { type Kind, type Wardrobe, nursery, whole } from '../creatures/home';
import type { Country } from '../ecosystem/country';
import type { Landing } from '../ecosystem/ecosystem';
import type { Coming, Heard, Living, Look, One, Past, Settler } from '../ecosystem/near/living';
import { GRAZERS, HUNTERS, timeline } from '../ecosystem/near/timeline';
import type { Where } from '../ecosystem/near/view';
import { membrane, outline } from '../membrane';
import { Link, Trouble, Waiting, useWork } from '../pieces';
import type { Place } from '../place';
import { useWords } from '../words';

const MOST = 8; // creatures that come ashore together
const PROPOSED = 6;
const NARROW = 860;

/** What it takes to show a life. `kinds` are the creatures that may come ashore. */
export type Alive = { seed: number; where: Where; past: Past; settlers: Settler[]; kinds: Kind[]; wardrobe: Wardrobe; keeping?: Keeping };
/** What it takes to remember it. */
export type Keeping = Pick<Heard, 'onLived' | 'fetch' | 'weaver'> & {
  /** All that was lived is remembered, and the island is there again. */
  again: () => void;
  invite: (keys: string[]) => Promise<void>;
  onLanded: (landings: (Landing & { key: string })[], country: Country) => void;
  /** Keeps an animal, with the kinds between it and the creature of that key, and says where it can be seen. */
  keep: (key: string, line: Awaited<ReturnType<Living['line']>>) => Promise<Place>;
};

/** `first` is the creature that one came from, chosen already. */
export function Life({ alive, first, onChosen, children }: { alive: Alive | null; first: string | null; onChosen?: () => void; children: React.ReactNode }) {
  const t = useWords();
  const say = t.life;
  const { busy, trouble, work } = useWork();
  const [living, stage, look, unseen] = useLiving(alive);
  const [settlers, setSettlers] = useState<Settler[]>([]);
  const [choosing, setChoosing] = useState(false);
  useEffect(() => {
    if (!alive || !living) return;
    setSettlers(alive.settlers);
    setChoosing(!alive.past.landings.length);
  }, [alive, living]);
  useEffect(() => {
    if (living && first) setChoosing(true);
  }, [living, first]);
  const faces = useFaces(living, alive);
  const [small, setSmall] = useState(() => innerWidth < NARROW); // on a phone it would hide what one came to see
  const strip = useRef<HTMLCanvasElement>(null);
  const of = (line: number): Settler | undefined => settlers.find((s) => s.line === line);
  const nameOf = (line: number): string => of(line)?.name ?? '';
  const [kept, setKept] = useState<Record<number, Place>>({}); // kinds that went to the menagerie
  useEffect(() => {
    if (look && living && strip.current) timeline(strip.current, living.chronicle, look.tick, say, nameOf);
  });
  useEffect(() => {
    if (!living) return;
    const key = (e: KeyboardEvent): void => {
      if ((e.target as HTMLElement).closest('button,input,a')) return;
      const does = { ' ': living.play, Escape: living.rise, ArrowLeft: living.earlier }[e.key];
      if (!does) return;
      e.preventDefault();
      does();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [living]);

  const land = (kinds: { kind: Kind; hunts: boolean }[]): void => {
    if (!living || !alive) return;
    // whoever comes back joins its family
    const coming = kinds.map(({ kind, hunts }, k): Coming => ({ line: settlers.find((s) => s.key === kind.key)?.line ?? settlers.length + k + 1, key: kind.key, name: kind.name, creature: whole(kind, alive.wardrobe), skin: kind.skin, hunts }));
    void work(async () => {
      await alive.keeping?.invite(coming.map((c) => c.key));
      setSettlers([...settlers, ...coming.filter((c) => !settlers.some((s) => s.line === c.line))]);
      shut();
      const landings = await living.land(coming);
      alive.keeping?.onLanded(landings.map((l) => ({ ...l, key: coming.find((c) => c.line === l.line)!.key })), living.country);
    });
  };
  const shut = (): void => {
    setChoosing(false);
    onChosen?.();
  };
  const keep = (one: One): void =>
    void work(async () => {
      const there = await alive!.keeping!.keep(of(one.line)!.key, await living!.line(one.kind));
      setKept((k) => ({ ...k, [one.kind]: there }));
    });

  const census = look?.page?.census;
  const [grazers, hunters] = census ? [census.count.grazers + census.count.both, census.count.hunters] : [0, 0];
  const lively = living && look && settlers.length > 0 && !choosing;
  const below = look?.there === 'below';
  return (
    <main className={`isle life${living ? '' : ' rising'}`}>
      <div className="sea" ref={stage} />
      {children}
      <Trouble with={unseen ?? trouble} />
      {living && choosing && alive && <Who kinds={alive.kinds} faces={faces} first={first} more={settlers.length > 0} onLand={land} onShut={shut} busy={busy} />}
      {lively && (
        <>
          <p className="when" role="status">
            {look.now === 0 ? say.first : grazers + hunters === 0 ? say.empty : `${say.generation(Math.round(census!.generation))} · ${say.count(grazers, hunters)}`}
          </p>
          <div className="families" role="group" aria-label={say.families}>
            {settlers.map(({ line, key, name }) => {
              const n = census?.lines[line] ?? 0;
              return (
                <button key={line} aria-label={say.family(name, n)} title={name} disabled={!n} onClick={() => living.meet(line)}>
                  <Face name={name} url={faces[key]} />
                  {n}
                </button>
              );
            })}
          </div>
          {look.one ? <Followed look={look} living={living} small={small} onSmall={setSmall} name={nameOf(look.one.line)}>
              {alive?.keeping && look.one.branched && (kept[look.one.kind] ? <Link to={kept[look.one.kind]!}>{say.kept}</Link> : <button disabled={busy} onClick={() => keep(look.one!)}>{say.keep}</button>)}
            </Followed> : !below && <p className="hint">{look.there === 'coming' ? say.coming : say.touch}</p>}
          <footer>
            <div className="acts">
              <button onClick={living.play}>{look.playing ? say.pause : say.play}</button>
              <button className="go" disabled={!look.hunt} onClick={() => living.scene('hunt')}>
                {say.hunt}
              </button>
              <button disabled={!look.birth} onClick={() => living.scene('birth')}>
                {say.birth}
              </button>
              {below ? (
                <>
                  <button onClick={living.earlier}>{say.earlier}</button>
                  <button onClick={living.rise}>{say.up}</button>
                </>
              ) : (
                <button onClick={() => setChoosing(true)}>{say.more}</button>
              )}
              <Tempo key={String(below)} living={living} where={below ? 'below' : 'above'} />
              <p className="key">
                <i style={{ background: GRAZERS }} />
                {say.grazers}
                <i style={{ background: HUNTERS }} />
                {say.hunters}
              </p>
            </div>
            <div className="time">
              <canvas ref={strip} />
              <input type="range" aria-label={say.time} min={0} max={Math.max(1, look.now)} value={look.tick} onChange={(e) => living.move(Number(e.target.value), false)} onPointerUp={(e) => living.move(Number(e.currentTarget.value), true)} onKeyUp={(e) => living.move(Number(e.currentTarget.value), true)} />
            </div>
          </footer>
        </>
      )}
      <Waiting when={!living && !unseen} />
    </main>
  );
}

/** How fast time goes: each step of the slider is as many times faster. */
function Tempo({ living, where }: { living: Living; where: 'above' | 'below' }) {
  const say = useWords().life;
  const [low, high] = { above: [4, 9], below: [-2, 4] }[where] as [number, number];
  return (
    <label className="tempo">
      {say.tempo} <small>{say.slow}</small>
      <input type="range" min={low} max={high} step={0.05} defaultValue={Math.log2(living.pace[where])} onChange={(e) => void (living.pace[where] = 2 ** Number(e.target.value))} />
      <small>{say.fast}</small>
    </label>
  );
}

function Followed({ look: { one }, living, small, onSmall, name, children }: { look: Look; living: Living; small: boolean; onSmall: (on: boolean) => void; name: string; children: React.ReactNode }) {
  const say = useWords().life;
  const { diet, doing, lived, generation, other, young, parent } = one!;
  return (
    <section className={`one${small ? ' small' : ''}`}>
      <button className="fold" aria-expanded={!small} onClick={() => onSmall(!small)}>
        <h2>{say.one[diet]}</h2>
        <i />
      </button>
      <p className="doing">{say.doing[doing]}</p>
      {!small && (
        <>
          <p>{say.of(name, generation)}</p>
          <p>{say.lived(lived)}</p>
          <div>
            {other && <button onClick={living.about}>{say[other]}</button>}
            {young && <button onClick={living.young}>{say.young}</button>}
            {parent && <button onClick={living.parent}>{say.parent}</button>}
            {children}
            <button onClick={living.leave}>{say.leave}</button>
          </div>
        </>
      )}
    </section>
  );
}

function Face({ name, url }: { name: string; url?: string }) {
  return (
    <span className="face" style={{ borderRadius: outline(membrane(name)) } as CSSProperties}>
      {url && <img src={url} alt="" />}
    </span>
  );
}

/** Which creatures come ashore. Some are proposed: the latest, of which the one with the sharpest teeth hunts. */
function Who({ kinds, faces, first, more, busy, onLand, onShut }: { kinds: Kind[]; faces: Record<string, string>; first: string | null; more: boolean; busy: boolean; onLand: (who: { kind: Kind; hunts: boolean }[]) => void; onShut: () => void }) {
  const say = useWords().life;
  const [chosen, setChosen] = useState<Record<string, 'grazes' | 'hunts'>>(() => {
    if (first) return { [first]: 'grazes' };
    const some = more ? [] : kinds.slice(-PROPOSED);
    const [hunter] = some.toSorted((a, b) => b.genes.mouth.bite - a.genes.mouth.bite);
    return Object.fromEntries(some.map((k) => [k.key, k === hunter ? 'hunts' : 'grazes']));
  });
  const many = Object.keys(chosen).length;
  const turn = (key: string): void => setChosen(({ [key]: was, ...others }) => (was ? others : { ...others, [key]: 'grazes' }));
  return (
    <section className="who" role="dialog" aria-label={more ? say.whoMore : say.who}>
      <h2>{more ? say.whoMore : say.who}</h2>
      <p>{say.invite}</p>
      <div className="choices">
        {kinds.map(({ key, name }) => {
          const its = chosen[key];
          return (
            <div key={key} className={its ? 'in' : ''}>
              <button aria-pressed={!!its} disabled={!its && many >= MOST} onClick={() => turn(key)}>
                <Face name={name} url={faces[key]} />
                {name}
              </button>
              {its && (
                <div className="eats" role="group" aria-label={say.eats(name)}>
                  {(['grazes', 'hunts'] as const).map((how) => (
                    <button key={how} aria-pressed={its === how} onClick={() => setChosen({ ...chosen, [key]: how })}>
                      {say[how]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="acts">
        <button className="go" disabled={!many || busy} onClick={() => onLand(kinds.flatMap((kind) => (chosen[kind.key] ? [{ kind, hunts: chosen[kind.key] === 'hunts' }] : [])))}>
          {say.ashore}
        </button>
        {more && (
          <button className="quiet" onClick={onShut}>
            {say.shut}
          </button>
        )}
      </div>
    </section>
  );
}

/** Portraits taken on the island itself, one between two moments. */
function useFaces(living: Living | null, alive: Alive | null): Record<string, string> {
  const [faces, setFaces] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!living || !alive) return;
    let gone = false;
    void (async () => {
      const wanted = [...alive.kinds.map((k) => ({ key: k.key, creature: whole(k, alive.wardrobe), skin: k.skin })), ...alive.settlers.filter((s) => !alive.kinds.some((k) => k.key === s.key))];
      const born = wanted.map(({ creature }) => nursery().ask({ kind: 'flesh', creature }));
      for (const [k, { key, skin }] of wanted.entries()) {
        const body = await born[k]!;
        if (gone) return;
        const url = await living.portrait({ key, born: body, skin });
        if (url) setFaces((f) => ({ ...f, [key]: url }));
        await new Promise((done) => setTimeout(done, 30)); // the page goes on
      }
    })().catch((e: unknown) => console.error(e)); // their names are enough to choose
    return () => void (gone = true);
  }, [living, alive]);
  return faces;
}

/** The island and its life on the screen, for as long as the screen is there. The code that draws it is only fetched here. */
function useLiving(alive: Alive | null): [Living | null, React.RefObject<HTMLDivElement | null>, Look | null, Refusal | null] {
  const stage = useRef<HTMLDivElement>(null);
  const [living, setLiving] = useState<Living | null>(null);
  const [look, setLook] = useState<Look | null>(null);
  const [unseen, setUnseen] = useState<Refusal | null>(null);
  const [times, setTimes] = useState(0); // more than once if the graphics card was taken back
  const it = useMemo(() => ({ alive, times }), [alive, times]);
  useEffect(() => {
    const { alive } = it;
    if (!alive) return;
    const { keeping } = alive;
    let gone = false;
    let opened: Living | undefined;
    void (async () => {
      const { Living } = await import('../ecosystem/near/living');
      if (gone) return;
      const made = await Living.open(stage.current!, alive.seed, alive.where, alive.settlers, alive.past, { onLook: setLook, onLost: () => (keeping ? keeping.again() : setTimes((n) => n + 1)), onLived: keeping?.onLived, fetch: keeping?.fetch, weaver: keeping?.weaver });
      opened = made;
      if (gone) return made.close();
      setLiving(made);
      if (import.meta.env.DEV) Object.assign(globalThis, { living: made });
    })().catch((e: unknown) => {
      console.error(e);
      if (!gone) setUnseen(new Refusal('island_undrawn'));
    });
    return () => {
      gone = true;
      setLiving(null);
      opened?.close();
    };
  }, [it]);
  return [living, stage, look, unseen];
}
