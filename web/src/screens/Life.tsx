// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Life on the island: creatures of the menagerie come ashore, and what becomes of their descendants is seen from the air or
// from among them, at any moment of their history.
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { type Beast, Refusal, api } from '../api';
import { faceOf } from '../creatures/faces';
import type { Cloth } from '../creatures/garden';
import { genesOf, same } from '../creatures/genes';
import { type Home, type Kind, type Wardrobe, beastsAgain, called, dressOf, everyone, nursery, whole } from '../creatures/home';
import { type Census, type Lead, reason } from '../ecosystem/census';
import type { Country } from '../ecosystem/country';
import type { Landing } from '../ecosystem/ecosystem';
import type { Coming, Descendant, Fashion, Heard, Living, Look, One, Past, Settler } from '../ecosystem/near/living';
import { GRAZERS, HUNTERS, REEFS, RUINS, TILE, ribbon, timeline } from '../ecosystem/near/timeline';
import type { Where } from '../ecosystem/near/view';
import { membrane, outline } from '../membrane';
import { type CreatureHere, useCreature } from '../menu/creature';
import { Stem } from '../menu/Menu';
import { ReefMenu } from '../menu/reef';
import { Link, Picture, Trouble, Waiting, useWork } from '../pieces';
import { type Place, type Settling, cameFrom } from '../place';
import { paint } from '../studio';
import { useWords } from '../words';
import { Mind } from './Mind';

const MOST = 8; // creatures that come ashore together
const PROPOSED = 6;
const NARROW = 860;
const SKIN = 104; // pixels, on the card of a family

/** What it takes to show a life. `kinds` are the creatures that may come ashore. */
export type Alive = { seed: number; where: Where; past: Past; settlers: Settler[]; kinds: Kind[]; home: Home; wardrobe: Wardrobe; keeping?: Keeping };
/** What it takes to remember it. */
export type Keeping = Pick<Heard, 'onLived' | 'onSpread' | 'fetch' | 'weaver'> & {
  /** All that was lived is remembered, and the island is there again. */
  again: () => void;
  invite: (keys: string[]) => Promise<void>;
  onLanded: (landings: (Landing & { key: string })[], country: Country) => void;
  /** Keeps an animal, with the kinds between it and the creature that came ashore. */
  keep: (from: Settler, line: Descendant[]) => Promise<Beast>;
  /** The creatures that the server knows of are others now. */
  onBeasts: (beasts: Beast[]) => void;
  /** Keeps what a family wears as an image, and says where that can be seen. */
  bring: (skin: Cloth, lead: Lead) => Promise<Place>;
};

/** `first` is the creature that one came from, chosen already, or to land at once if it is said how it lives. `open` is the family one
 * came to see. */
type Shown = { alive: Alive | null; first: string | null; lands?: Settling; open?: number; onChosen?: () => void; onBrought?: (there: Place) => void; children: React.ReactNode };
export function Life({ alive, first, lands, open, onChosen, onBrought, children }: Shown) {
  const t = useWords();
  const say = t.life;
  const { busy, trouble, work } = useWork();
  const [living, stage, look, unseen] = useLiving(alive);
  const [settlers, setSettlers] = useState<Settler[]>([]);
  const [choosing, setChoosing] = useState<'any' | 'hunters' | null>(null); // who else may come ashore
  const [family, setFamily] = useState<number | null>(null); // whose card is open
  const [arrived, setArrived] = useState<string | null>(null); // who has just come back in another skin
  useEffect(() => {
    if (!alive || !living) return;
    setSettlers(alive.settlers);
    setChoosing(alive.past.landings.length ? null : 'any');
    setFamily(alive.settlers.find((s) => s.line === open)?.line ?? null);
  }, [alive, living]); // eslint-disable-line
  const landed = useRef(false);
  useEffect(() => {
    if (!living || !first) return;
    const kind = alive!.kinds.find((k) => k.key === first);
    if (!lands || !kind) return setChoosing('any');
    if (landed.current) return;
    landed.current = true;
    land([{ kind, hunts: lands === 'hunts' }], alive!.settlers);
    setArrived(kind.name);
  }, [living, first]); // eslint-disable-line
  const faces = useFaces(living, alive);
  const small = innerWidth < NARROW; // a menu would hide what one came to see
  const [inside, setInside] = useState(false); // its mind is open, and stays so from one animal to the next
  const [sought, setSought] = useState<'reef' | 'ruin' | 'hunt' | 'birth' | null>(null); // what one asked to see last
  useEffect(() => {
    if (look?.there === 'above' || (look?.there === 'below' && !look.one && !look.reef)) setSought(null);
  }, [look?.there, !look?.one && !look?.reef]); // eslint-disable-line
  const watched = look?.reef ? (look.reef.ruin ? 'ruin' : 'reef') : sought; // only that is highlighted
  const strip = useRef<HTMLCanvasElement>(null);
  const of = (line: number): Settler | undefined => settlers.find((s) => s.line === line);
  /** Two families of one creature are told apart by what they came in. */
  const nameOf = (line: number): string => {
    const its = of(line);
    if (!its) return '';
    return settlers.some((s) => s.name === its.name && s !== its) ? say.dressed(its.name, called(its.skin, t)) : its.name;
  };
  const fashions = living && family !== null ? living.family(family) : [];
  const tile = useTiles();
  useEffect(() => {
    if (!look || !living || !strip.current) return;
    if (fashions.length) ribbon(strip.current, fashions, living.chronicle, look.tick, say, tile);
    else timeline(strip.current, living.chronicle, look.tick, say, nameOf);
  });
  useEffect(() => {
    if (!living) return;
    const key = (e: KeyboardEvent): void => {
      if ((e.target as HTMLElement).closest('button,input,a')) return;
      const does = { ' ': living.play, Escape: inside ? () => setInside(false) : living.rise, ArrowLeft: living.earlier }[e.key];
      if (!does) return;
      e.preventDefault();
      does();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [living, inside]);

  // whoever is touched on the island is shown in place of the family
  useEffect(() => {
    if (look?.one) setFamily(null), setArrived(null);
  }, [look?.one?.id]); // eslint-disable-line

  const land = (kinds: { kind: Kind; hunts: boolean }[], settlers: Settler[]): void => {
    if (!living || !alive) return;
    const last = Math.max(0, ...settlers.map((s) => s.line));
    // whoever comes back joins its family, unless it wears something else by now
    const coming = kinds.map(({ kind, hunts }, k): Coming => ({ line: settlers.find((s) => faceOf(s) === faceOf(kind))?.line ?? last + k + 1, key: kind.key, name: kind.name, creature: whole(kind, alive.wardrobe), skin: kind.skin, hunts }));
    void work(async () => {
      await alive.keeping?.invite(coming.map((c) => c.key));
      setSettlers([...settlers, ...coming.filter((c) => !settlers.some((s) => s.line === c.line))]);
      shut();
      const landings = await living.land(coming);
      alive.keeping?.onLanded(landings.map((l) => ({ ...l, key: coming.find((c) => c.line === l.line)!.key })), living.country);
    });
  };
  const shut = (): void => {
    setChoosing(null);
    onChosen?.();
  };
  const census = look?.page?.census;
  const [grazers, hunters] = census ? [census.count.grazers + census.count.both, census.count.hunters] : [0, 0];
  const late = !!look && !hunters && look.hunters; // they are on their way
  const huntless = grazers > 0 && !hunters && !late; // with nobody to hunt, they would starve
  const lively = living && look && settlers.length > 0 && !choosing;
  const below = look?.there === 'below';
  const fashion = look && (fashions.findLast((f) => f.tick <= look.tick) ?? fashions[0]);
  // an animal of the first kind, when most of its family wear something else
  const old = !!look?.one && !look.one.branched && !!living && living.family(look.one.line).findLast((f) => f.tick <= look.tick)?.skin.id !== of(look.one.line)?.skin.id;
  const menuAt = useRef(0); // how much of the screen the menu covers, while no mind does
  const cover = (bottom: number): void => {
    menuAt.current = bottom;
    if (!inside) living?.beside({ right: 0, bottom });
  };
  const menus = { folded: small, onShut: () => living?.leave(), onCover: cover };
  const animal = useAnimal(alive, living, family === null ? (look?.one ?? null) : null, of, {
    ...menus,
    about: look?.one && `${old ? say.old : say.one[look.one.diet]}. ${say.doing[look.one.doing]}`,
    mind: { on: inside, does: () => setInside(!inside) },
    born: (
      <button type="button" className="quiet" onClick={() => (living!.leave(), setFamily(look!.one!.line))}>
        {t.menu.itsFamily}
      </button>
    ),
    children: look?.one && living && <Told one={look.one} living={living} name={nameOf(look.one.line)} old={old} />,
  });
  return (
    <main className={`isle life${living ? '' : ' rising'}`}>
      <div className="sea" ref={stage} />
      {children}
      <Trouble with={unseen ?? trouble} />
      {living && choosing && alive && <Who kinds={alive.kinds} faces={faces} first={choosing === 'hunters' ? sharpest(alive.kinds)!.key : first} hunts={choosing === 'hunters'} more={settlers.length > 0} onLand={(who) => land(who, settlers)} onShut={shut} busy={busy} />}
      {lively && (
        <>
          <p className="when" role="status">
            {look.now === 0 ? say.first : grazers + hunters === 0 ? say.empty : `${say.generation(Math.round(census!.generation))} · ${late ? say.huntersLater(grazers) : say.count(grazers, hunters)}`}
            {census && census.reefs.living + census.reefs.ruins > 0 && ` · ${say.reefs.count(census.reefs.living, census.reefs.ruins)}`}
          </p>
          <div className="families" role="group" aria-label={say.families}>
            {settlers.map((s) => {
              const { line, name } = s;
              const n = census?.lines[line] ?? 0;
              const awaited = !n && !look.ashore.includes(line);
              return (
                <button key={line} className={awaited ? 'awaited' : undefined} aria-label={awaited ? say.awaited(nameOf(line)) : say.family(nameOf(line), n)} title={awaited ? say.awaited(nameOf(line)) : nameOf(line)} aria-pressed={line === family} disabled={!n} onClick={() => (setArrived(null), setFamily(line === family ? null : line))}>
                  <Face name={name} url={faces[faceOf(s)]} />
                  {awaited ? '…' : n}
                </button>
              );
            })}
          </div>
          {arrived && family === null && <Arrived name={arrived} onMore={() => setChoosing('any')} />}
          {family !== null && fashion ? (
            <Family fashions={fashions} at={fashion} name={nameOf(family)} first={of(family)!.skin} count={living.chronicle.page(fashion.tick)!.census} onShut={() => setFamily(null)}>
              {alive?.keeping && fashion.lead && fashion.skin.id !== of(family)!.skin.id && (
                <button className="go" disabled={busy} onClick={() => void work(async () => onBrought?.(await alive.keeping!.bring(fashion.skin, fashion.lead!)))}>
                  {say.bring}
                </button>
              )}
              <button className="quiet" onClick={() => (living.meet(family), setFamily(null))}>
                {say.visit}
              </button>
            </Family>
          ) : (
            !look.one && !look.reef && !below && !arrived && <p className="hint">{look.there === 'coming' ? say.coming : say.touch}</p>
          )}
          {inside && look.one && family === null && <Mind one={look.one} onCover={(c) => living.beside(c ?? { right: 0, bottom: menuAt.current })} onShut={() => setInside(false)} />}
          {(look.one || look.reef) && family === null && <Stem at={living.whereabouts} />}
          <footer>
            {family === null && (look.one ? animal : look.reef && <ReefMenu reef={look.reef} living={living} {...menus} />)}
            <div className="acts">
              <button onClick={living.play}>{look.playing ? say.pause : say.play}</button>
              {huntless && (
                <button className="go" onClick={() => setChoosing('hunters')}>
                  {say.bringHunters}
                </button>
              )}
              {look.reefs && (
                <button aria-pressed={watched === 'reef'} onClick={() => (setSought('reef'), living.reef())}>
                  {say.reefs.visit}
                </button>
              )}
              {look.ruins && (
                <button aria-pressed={watched === 'ruin'} onClick={() => (setSought('ruin'), living.ruin())}>
                  {say.reefs.ruins}
                </button>
              )}
              {look.hunt && (
                <button aria-pressed={watched === 'hunt'} onClick={() => (setSought('hunt'), living.scene('hunt'))}>
                  {say.hunt}
                </button>
              )}
              {look.birth && (
                <button aria-pressed={watched === 'birth'} onClick={() => (setSought('birth'), living.scene('birth'))}>
                  {say.birth}
                </button>
              )}
              {below && (
                <>
                  <button onClick={living.earlier}>{say.earlier}</button>
                  <button onClick={living.rise}>{say.up}</button>
                </>
              )}
              <button onClick={() => setChoosing('any')}>{say.more}</button>
              <Tempo key={String(below)} living={living} where={below ? 'below' : 'above'} />
              {!fashions.length && (
                <p className="key">
                  <i style={{ background: GRAZERS }} />
                  {say.grazers}
                  <i style={{ background: HUNTERS }} />
                  {say.hunters}
                  <i style={{ background: REEFS }} />
                  {say.reefs.key}
                  <i style={{ background: RUINS }} />
                  {say.reefs.ruinsKey}
                </p>
              )}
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

/** What a family wears at the moment one is at, and why it does. */
function Family({ fashions, at: { skin, lead }, name, first, count, onShut, children }: { fashions: Fashion[]; at: Fashion; name: string; first: Cloth; count: Census; onShut: () => void; children: React.ReactNode }) {
  const t = useWords();
  const say = t.life;
  const was = fashions.find((f) => f.lead)?.lead;
  const why = was && lead && reason(was, lead, count);
  const changed = skin.id !== first.id;
  return (
    <section className="one family" aria-label={say.familyOf(name)}>
      <button className="fold" aria-expanded onClick={onShut}>
        <h2>{say.familyOf(name)}</h2>
        <i />
      </button>
      <div className="now">
        <span className="organ" key={skin.id}>
          <Picture tree={skin.tree} width={SKIN} height={SKIN} photos={skin.urls} />
        </span>
        <b>{changed && lead ? say.skinAfter(Math.round(lead.generation)) : ('own' in dressOf(first) ? say.cameIn : say.given)(called(first, t))}</b>
      </div>
      {why && <p>{say.reasons[lead.living === 'hunters' ? 'hunters' : 'hunted'][why]}</p>}
      <div className="doings">{children}</div>
    </section>
  );
}

/** A creature is ashore again in the skin one has just chosen for it. */
function Arrived({ name, onMore }: { name: string; onMore: () => void }) {
  const say = useWords().life.arrived;
  const from = cameFrom();
  return (
    <section className="one arrived" role="status">
      <h2>{say.title(name)}</h2>
      <p>{say.text}</p>
      <div>
        <Link to={{ screen: 'home' }}>{say.path}</Link>
        {from?.screen === 'return' ? <Link to={from}>{say.other}</Link> : <button onClick={onMore}>{say.other}</button>}
      </div>
    </section>
  );
}

const SHOWS = 0.05; // less than this of a wound is as good as healed
/** What is said of an animal while nothing is open in its menu, and the way to those it has to do with. */
function Told({ one: { lived, hurt, generation, other, young, parent }, living, name, old }: { one: One; living: Living; name: string; old: boolean }) {
  const say = useWords().life;
  return (
    <>
      <p>
        {say.of(name, generation)}. {say.lived(lived)}. {hurt > SHOWS && <><span>{say.hurt(hurt > 0.5)}</span>. </>}
        {old && say.oldWhy}
      </p>
      <div className="ways-of">
        {other && (
          <button type="button" onClick={living.about}>
            {say[other]}
          </button>
        )}
        {young && (
          <button type="button" onClick={living.young}>
            {say.young}
          </button>
        )}
        {parent && (
          <button type="button" onClick={living.parent}>
            {say.parent}
          </button>
        )}
      </div>
    </>
  );
}

/** The menu of the animal one follows. One that still is as it came ashore is the creature of the menagerie itself; of any other,
 * a copy joins the menagerie as soon as something is done with it. */
function useAnimal(alive: Alive | null, living: Living | null, one: One | null, of: (line: number) => Settler | undefined, here: CreatureHere): React.ReactNode {
  const t = useWords();
  const [home, setHome] = useState<Home | null>(null);
  useEffect(() => setHome(alive?.home ?? null), [alive]);
  useEffect(() => void (home && alive?.keeping?.onBeasts(home.beasts)), [home]); // eslint-disable-line
  const [found, setFound] = useState<{ kind: number; line: Descendant[] } | null>(null); // the kinds between it and the one that came ashore
  const [copied, setCopied] = useState<number | null>(null);
  const kind = one?.branched ? one.kind : null;
  useEffect(() => {
    if (kind === null || !living) return;
    let gone = false;
    living.line(kind).then((line) => gone || setFound({ kind, line }), (e: unknown) => console.error(e));
    return () => void (gone = true);
  }, [kind, living]);
  const from = one && of(one.line);
  const line = found && found.kind === kind ? found.line : null;
  const itself = useMemo((): Kind | null => {
    if (!home || !one || !from) return null;
    const all = everyone(home, t, true);
    if (kind === null) return all.find((k) => k.key === from.key) ?? null;
    const last = line?.at(-1);
    if (!last) return null;
    const genes = genesOf(last.creature);
    const known = all.find((k) => !k.founder && k.beast?.kept && same(k.genes, genes));
    return known ?? { key: `animal ${kind}`, name: from.name, genes, skin: last.skin, first: last.skin, parents: [] };
  }, [home, from, kind, line, t]); // eslint-disable-line
  const know: CreatureHere['know'] =
    alive?.keeping &&
    (async (more) => {
      const beast = await alive.keeping!.keep(from!, line!);
      setCopied(kind);
      setHome(await beastsAgain(home!)); // with those between it and the one that came ashore
      const { kept = true, ...rest } = more;
      if (kept && !Object.keys(rest).length) return beast;
      await api.changeCreature(beast.id, { ...rest, kept });
      return { ...beast, ...rest, kept };
    });
  const { menu } = useCreature(itself, home, setHome, {
    ...here,
    look: { on: true },
    know,
    waits: true,
    children: (
      <>
        {copied !== null && copied === kind && <p role="status">{t.menu.copy}</p>}
        {here.children}
      </>
    ),
  });
  return menu;
}

function Face({ name, url }: { name: string; url?: string }) {
  return (
    <span className="face" style={{ borderRadius: outline(membrane(name)) } as CSSProperties}>
      {url && <img src={url} alt="" />}
    </span>
  );
}

/** The one with the sharpest teeth. */
const sharpest = (kinds: Kind[]): Kind | undefined => kinds.toSorted((a, b) => b.genes.mouth.bite - a.genes.mouth.bite)[0];

/** Which creatures come ashore. Some are proposed: the latest, of which the one with the sharpest teeth hunts. */
function Who({ kinds, faces, first, hunts, more, busy, onLand, onShut }: { kinds: Kind[]; faces: Record<string, string>; first: string | null; hunts: boolean; more: boolean; busy: boolean; onLand: (who: { kind: Kind; hunts: boolean }[]) => void; onShut: () => void }) {
  const say = useWords().life;
  const [chosen, setChosen] = useState<Record<string, Settling>>(() => {
    if (first) return { [first]: hunts ? 'hunts' : 'grazes' };
    const some = more ? [] : kinds.slice(-PROPOSED);
    const hunter = sharpest(some);
    return Object.fromEntries(some.map((k) => [k.key, k === hunter ? 'hunts' : 'grazes']));
  });
  const many = Object.keys(chosen).length;
  const turn = (key: string): void => setChosen(({ [key]: was, ...others }) => (was ? others : { ...others, [key]: 'grazes' }));
  return (
    <section className="who" role="dialog" aria-label={more ? say.whoMore : say.who}>
      <h2>{more ? say.whoMore : say.who}</h2>
      <p>{say.invite}</p>
      <div className="choices">
        {kinds.map((kind) => {
          const { key, name } = kind;
          const its = chosen[key];
          return (
            <div key={key} className={its ? 'in' : ''}>
              <button aria-pressed={!!its} disabled={!its && many >= MOST} onClick={() => turn(key)}>
                <Face name={name} url={faces[faceOf(kind)]} />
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
      const wanted = [...alive.kinds.map((k) => ({ key: faceOf(k), creature: whole(k, alive.wardrobe), skin: k.skin })), ...alive.settlers.map((s) => ({ ...s, key: faceOf(s) })).filter((s) => !alive.kinds.some((k) => faceOf(k) === s.key))];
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

/** Skins ready to be laid along a ribbon, each drawn once: with its reverse beside and under it, it goes on without a seam. */
function useTiles(): (skin: Cloth) => HTMLCanvasElement | undefined {
  const tiles = useRef(new Map<string, HTMLCanvasElement | null>()); // null while it is being drawn
  return ({ id, tree, urls }) => {
    const all = tiles.current;
    if (!all.has(id)) {
      all.set(id, null);
      const one = document.createElement('canvas');
      void paint(one, tree, TILE, TILE, urls).then(() => {
        const { width: w, height: h } = one;
        const four = Object.assign(document.createElement('canvas'), { width: 2 * w, height: 2 * h });
        const g = four.getContext('2d')!;
        for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
          g.setTransform(x, 0, 0, y, x < 0 ? 2 * w : 0, y < 0 ? 2 * h : 0);
          g.drawImage(one, 0, 0);
        }
        all.set(id, four);
      }, () => undefined);
    }
    return all.get(id) ?? undefined;
  };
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
      const made = await Living.open(stage.current!, alive.seed, alive.where, alive.settlers, alive.past, { onLook: setLook, onLost: () => (keeping ? keeping.again() : setTimes((n) => n + 1)), onLived: keeping?.onLived, onSpread: keeping?.onSpread, fetch: keeping?.fetch, weaver: keeping?.weaver });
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
