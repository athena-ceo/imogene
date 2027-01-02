// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The creatures someone keeps, and what grows in their gardens: seen all together by their portraits, as images are, dressed, and bred. They
// are followed alive, on the beach of the island, in the air, under the sea or in the meadow, one touch away.
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { type Beast, Refusal, api } from '../api';
import { type Element, genesOf, same } from '../creatures/genes';
import type { Cloth } from '../creatures/garden';
import { hosting, lives } from '../creatures/guests';
import { type Beach, type Home, type Kind, type Wardrobe, callIt, callThem, called, elementOf, everyone, gather, nursery, whole, wornBy } from '../creatures/home';
import type { Menagerie as Stage, Shown, Touched } from '../creatures/menagerie';
import type { Born } from '../creatures/nursery';
import { useCreature } from '../menu/creature';
import { Stem } from '../menu/Menu';
import { Link, Picture, Trouble, Waiting, useMe, useGathered, useWork } from '../pieces';
import { type Brood, MOST_PARENTS, type Place, go, menagerie, walking } from '../place';
import { type Known, type Share, called as symbiontNames, guestOf, handedOut, known, shareOf, takers } from '../symbionts';
import { useLeft } from '../trail';
import { type Words, languageOf, useWords } from '../words';
import { type Coming, Learning, Lessons, Speak, useDescribed } from './Described';
import { Outside } from './Garden';
import { type Patched, useRooted } from './Rooted';
import type { Bed } from '../rooted/garden';
import { kindsOf, patchOf } from '../rooted/patches';
import { useChoosing } from './Choosing';
import { type Collected, Collection, type One } from './Collection';
import { BROOD, pairs } from '../creatures/pairs';
import { pictureOf, useFaces } from '../creatures/faces';

type At = Omit<Place & { screen: 'menagerie' }, 'screen'>;
const MOST = 13; // kinds there at once: more would slow the island down
const SHARES: Share[] = ['none', 'few', 'many'];
const HERD = 6;
const SOON = 150; // milliseconds: what takes no longer needs no word
const PASSING = 4; // those that go about among the plants
const PLACES = ['land', 'air', 'sea', 'meadow', 'seabed'] as const; // the sea and its bed are one place, with what swims there and with what stands there
export type Part = (typeof PLACES)[number];
const HERDS = ['Pip', 'Glint']; // those that go about together
const SKIN = 120; // dots: a skin in place of a portrait that is still to come

/** It needs an account, as the garden does. */
export function Menagerie(at: At) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Keepers {...at} /> : <Outside why="creatures" />;
}

function Keepers({ creature, young, wear, ...its }: At) {
  const t = useWords();
  const say = t.menagerie;
  const { me } = useMe();
  const { busy, trouble, work } = useWork();
  const [home, setHome] = useGathered(gather, work);
  const [speaking, setSpeaking] = useState(false); // to describe one
  const [dressed, setDressed] = useState<Record<string, { skin?: Cloth; name?: string; /** Its name was given by hand. */ given?: true }>>({}); // young that nobody else knows of yet
  const walk = !!its.walk && its.litter === undefined; // what grows in a garden has to be kept first

  const litter = young && 'of' in young ? young : null;
  const words = young && 'words' in young ? young.words : null;
  // whoever the address names is shown where it lives, and the others that live there with it
  const [asked, ask] = useLeft<Part>('where creatures live', 'land');
  const someone = litter?.of[0] ?? (words ? null : creature);
  const lives = useMemo(() => {
    const k = home && someone ? everyone(home, t, true).find((x) => x.key === someone) : null;
    return patchOf(its.rooted) ?? (k ? elementOf(k) : words ? 'land' : null);
  }, [home, t, someone, words, its.rooted]);
  const where = lives ?? (wear && (asked === 'meadow' || asked === 'seabed') ? 'land' : asked); // whoever is to wear something is chosen among the creatures
  const element: Element = where === 'meadow' ? 'land' : where === 'seabed' ? 'sea' : where;
  useEffect(() => void (lives && ask(lives)), [lives]); // eslint-disable-line
  const all = useMemo(() => (home ? everyone(home, t).filter((k) => elementOf(k) === element) : []), [home, t, element]);
  const mixed = !!litter && new Set(litter.of.flatMap((key) => all.find((k) => k.key === key)?.genes.plan ?? [])).size > 1;
  const [, setShare] = useLeft<Share>('young from the pond', 'few');
  const symbionts = useSymbionts(!!litter);
  const [bred, breeding] = useBrood(home, litter, symbionts, t);
  const { answer, six, never, trouble: unheard } = useDescribed(home, words, setHome);
  const brood = useMemo(() => (words ? six.filter((k): k is typeof k & { born: Born } => !!k.born) : bred), [words, six, bred]);
  const list = useMemo(
    () =>
      young
        ? (brood ?? []).map((k): Kind => {
            const beast = home!.beasts.find((b) => !b.founder && same(b.genes, k.genes));
            return { ...k, beast, ...(beast ? { name: beast.name, skin: wornBy(home!.wardrobe, beast.skin) } : dressed[k.key]) };
          })
        : all,
    [young, brood, all, home, dressed],
  );
  // one that was let go is still there for whoever comes to it by its address
  const open = useMemo(() => list.find((k) => k.key === creature) ?? (home && !young && !its.rooted ? everyone(home, t, true).find((k) => k.key === creature) : null) ?? null, [list, creature, home, young, its.rooted, t]);
  const seen = useMemo(() => (open && !list.includes(open) ? [open, ...list] : list), [open, list]);
  const choosing = useChoosing(litter ? `${litter.of.join()} ${litter.seed}` : (words ?? element), useMemo(() => list.map((k) => k.key), [list]), MOST_PARENTS);
  const wearing = home?.wardrobe.all.find((c) => c.id === wear); // the image that the next one chosen will wear
  const patched = where === 'seabed' || where === 'meadow';
  const patch = useRooted(where === 'meadow' ? 'meadow' : element === 'sea' ? 'seabed' : null, { ...its, creature, walk: walk || undefined });
  useFaces(useMemo(() => (patched ? [] : seen), [patched, seen]), home, { waits: walk });

  const look = (key: string | null, aside = false): void => {
    const to = { ...menagerie(key, young), ...(wear && !key && { wear }) };
    go(walk ? walking(to) : to, aside || walk);
  };
  /** What nobody else knows of is held here. Another skin gives it another name, unless Claude or the person named it. */
  const hold = (k: Kind, { name, skin }: { name?: string; skin?: Cloth }): void =>
    void work(async () => {
      const others = list.filter((x) => x.key !== k.key).map((x) => x.name);
      const [suits] = skin && !words && !dressed[k.key]?.given ? await callIt({ genes: k.genes, skin, seed: 0 }, home!.beasts, t, others) : [];
      setDressed((d) => ({ ...d, [k.key]: { ...d[k.key], ...(suits && { name: suits }), ...(skin && { skin }), ...(name && { name, given: true }) } }));
    });
  const { menu, crossing, breed, busy: asking, trouble: refused, wear: dress } = useCreature(open, home, setHome, {
    look: walk ? { on: true } : { does: () => go(walking(menagerie(open!.key, young))) },
    ...(young && { around: list }),
    hold,
    waits: walk,
    onShut: () => pick(null),
  });
  const pick = (key: string | null, standing: Touched = null): void => {
    if (standing !== null && !crossing && !young) return patch.touch(standing);
    const k = seen.find((x) => x.key === key);
    if (crossing && k && k.key !== open?.key) return crossing(k);
    setSpeaking(false);
    if (wearing && k) {
      dress(k, wearing);
      return go(menagerie(k.key), true);
    }
    look(k && k.key !== open?.key ? key : null, !!open);
  };

  const firstBack = (some: Beast[]): void =>
    void work(async () => {
      await Promise.all(some.map((b) => api.changeCreature(b.id, { kept: true })));
      setHome((h) => h && { ...h, beasts: h.beasts.map((b) => (some.some((x) => x.id === b.id) ? { ...b, kept: true } : b)) });
    });
  const shareOut = (s: Share): void => {
    setShare(s);
    go(menagerie(null, { ...litter!, takes: handedOut(symbionts!, s, litter!.seed) }), true);
  };
  const describe = (said: string): void =>
    void work(async () => {
      const { id } = await api.describe(said);
      setSpeaking(false);
      go(menagerie(null, { words: id }));
    });

  const back = useRef(() => undefined as void);
  // in the collection, the flower goes one step back by itself
  back.current = () => (speaking ? setSpeaking(false) : !walk ? (wear ? go(menagerie(), true) : undefined) : patch.back() ? undefined : creature ? look(null) : undefined);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => void (e.key === 'Escape' && back.current());
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  // on a phone they are wider than the screen
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => void tabs.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }), [where, !home, walk]); // eslint-disable-line
  const away = young || patched ? [] : (home?.beasts.filter((b) => b.founder && !b.kept && elementOf(b) === element) ?? []);
  const named = (keys: string[]): string[] => keys.map((key) => (home ? everyone(home, t, true).find((k) => k.key === key || k.beast?.id === key)?.name ?? '' : ''));
  const learning = six.filter((k) => !k.born);
  const waited = !!words && !unheard && (!answer || answer.writing || learning.length > 0);
  const title = patch.title ?? (!young ? null : 'of' in young ? say.youngOf(named(young.of)) : (answer && say.said(answer.said, answer.creature && named([answer.creature])[0])));
  const wrong = trouble ?? unheard ?? patch.trouble ?? (open ? null : refused);
  const places = (
    <div ref={tabs} className="characters places" role="group" aria-label={say.where}>
      {PLACES.map((p) => (
        <button key={p} aria-pressed={p === where} onClick={() => (ask(p), (open || patch.open) && go(walk ? walking(menagerie()) : menagerie(), true))}>
          {say.places[p]}
          {home && !walk && <small>{p === 'meadow' || p === 'seabed' ? kindsOf(p).length : everyone(home, t).filter((k) => elementOf(k) === p).length}</small>}
        </button>
      ))}
    </div>
  );
  const coming = [...learning.map((k) => <Learning key={k.key} name={k.name} />), ...never.map((name, i) => <Learning key={i} name={name} never />)];

  if (walk && home)
    return (
      <Alive
        {...{ home, list, open: crossing ? null : open, seen, brood, six, patch, title, places: young ? null : places, menu: patched && !young ? patch.collected?.menu : menu, creatures: say.creatures, trouble: wrong, working: asking || breeding }}
        where={where}
        patched={patched && !young}
        hint={crossing ? null : patched ? t[where].choose : list.length ? say.choose : say.nobody}
        young={!!young}
        onPick={pick}
        onAll={() => go({ ...its, screen: 'menagerie', creature, young, walk: undefined }, true)}
      />
    );

  const faces = seen.map((k): One => ({ id: k.key, parents: [], name: k.name, face: pictureOf(k) ? <img src={pictureOf(k)} alt="" /> : <Picture later tree={k.skin.tree} width={SKIN} height={SKIN} photos={k.skin.urls} /> }));
  const mine: Collected = {
    title: say.creatures,
    ones: faces,
    heart: open?.key ?? null,
    choosing: crossing || wearing ? null : choosing,
    onLook: pick,
    onLess: () => look(null, true),
    onBreed: (keys) => breed(keys.map((key) => list.find((k) => k.key === key)!)),
    menu,
    busy: busy || asking,
  };
  const shown = patched && !young ? patch.collected : mine;
  const status = words && !wearing ? (unheard ? null : <Lessons answer={answer} six={six} never={never} />) : breeding ? say.breeding : wearing ? say.wearing(called(wearing, t)) : mixed ? say.twoPlans : !home || list.length || patched ? null : say.nobody;
  return (
    <>
      <Collection
        {...(shown ?? { ...mine, ones: [], heart: null })}
        where={where}
        top={
          <div className="above">
            {title ? <Generations title={title} /> : places}
            {!speaking && !open && !patch.open && (
              <div className="besides">
                {coming.length > 0 && <div className="names">{coming}</div>}
                {litter && !!symbionts?.length && (
                  <div className="characters shares" role="group" aria-label={say.pondShare}>
                    <span>{t.pond.share}</span>
                    {SHARES.map((s) => (
                      <button key={s} aria-pressed={s === shareOf(litter.takes)} disabled={breeding} onClick={() => shareOut(s)}>
                        {t.pond.shares[s]}
                      </button>
                    ))}
                  </div>
                )}
                {!young && !its.litter && !wearing && (
                  <Link className="quiet" to={walking(menagerie())}>
                    {say.seeAlive[where]}
                  </Link>
                )}
                {away.length > 0 && (
                  <button type="button" className="quiet" disabled={busy} onClick={() => firstBack(away)}>
                    {say.firstBack}
                  </button>
                )}
                {me?.words && where === 'land' && !wearing && !waited && !breeding && (
                  <button type="button" className="quiet" onClick={() => setSpeaking(true)}>
                    {young ? say.describeAnother : say.describe}
                  </button>
                )}
              </div>
            )}
            <Trouble with={wrong} />
            {status && <p role="status">{status}</p>}
          </div>
        }
        instead={speaking && !open ? <Speak title={say.describe} example={say.forInstance} about={say.sixWritten} sayings={say.sayings} busy={busy} onSay={describe} onShut={() => setSpeaking(false)} /> : undefined}
      />
      <Waiting when={(!home && !trouble) || breeding || asking || (patched && !young && !shown?.ones.length && !patch.trouble)} />
    </>
  );
}

/** Whose young these are, and the way back to all the others. */
function Generations({ title }: { title: string }) {
  const { all } = useWords().breeding;
  return (
    <nav className="generations" aria-label={title}>
      <Link className="quiet" to={menagerie()}>
        {all}
      </Link>
      <i aria-hidden="true" />
      <h2>{title}</h2>
    </nav>
  );
}

type Living = {
  home: Home; where: Part; /** What grows there is what one looks at, and not who walks by. */ patched: boolean; young: boolean;
  list: Kind[]; seen: Kind[]; open: Kind | null; brood: (Kind & { born: Born })[] | null; six: Coming[]; patch: Patched;
  title: string | null; places: ReactNode; menu: ReactNode; hint: string | null; creatures: string; trouble: Refusal | null; working: boolean;
  onPick: (key: string | null, standing?: Touched) => void; /** Back to their portraits. */ onAll: () => void;
};
/** The same ones alive, where they live: they are followed as they walk, fly, swim or sway. */
function Alive({ home, where, patched, young, list, seen, open, brood, six, patch, title, places, menu, hint, creatures, trouble, working, onPick, onAll }: Living) {
  const t = useWords();
  // the latest are there, whichever one is open
  const there = useMemo(() => {
    const most = where === 'meadow' ? PASSING : MOST;
    const stay = new Set([...(open ? [open] : []), ...seen.toReversed().filter((k) => k !== open)].slice(0, most));
    return seen.filter((k) => stay.has(k));
  }, [seen, open, where]);
  const bodies = useBodies(there, brood, home.wardrobe);
  const shown = useMemo(
    () => there.flatMap((k): Shown[] => (bodies[k.key] ? [{ key: k.key, born: bodies[k.key]!, skin: k.skin, many: HERDS.includes(k.founder ?? '') ? HERD : 1, corner: six.find((s) => s.key === k.key)?.corner }] : [])),
    [there, bodies, six],
  );
  const [growing, setGrowing] = useState(false);
  const slow = useLasting(growing);
  const [world, stage, unseen] = useStage(home.beach, where === 'seabed' ? 'sea' : where, shown, young, open?.key ?? null, patch.bed, setGrowing, onPick);
  // what is at the foot of the screen grows and shrinks, and who lives there is seen above it
  const foot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!world) return;
    const tell = (): void => void (foot.current && (world.covered = innerHeight - foot.current.getBoundingClientRect().top));
    const sizes = new ResizeObserver(tell);
    sizes.observe(foot.current!);
    addEventListener('resize', tell);
    return () => (sizes.disconnect(), removeEventListener('resize', tell));
  }, [world]);
  return (
    <main className="isle beach">
      <div className="sea" ref={stage} />
      {title && <h2>{title}</h2>}
      <button type="button" className="to-all" onClick={onAll}>
        {t.breeding.seeAll}
      </button>
      <Trouble with={trouble ?? unseen} />
      <div className="shore" ref={foot}>
        {world && !menu && <p role="status">{patched && slow ? t.rooted.growing : hint}</p>}
        {menu}
        {!menu && places}
        {patched ? (
          patch.names
        ) : (
          <div className="names" role="group" aria-label={creatures}>
            {list.map((k) => (
              <button key={k.key} aria-pressed={k === open} onClick={() => onPick(k.key)}>
                {k.name}
              </button>
            ))}
          </div>
        )}
      </div>
      {world && menu && <Stem at={() => world.whereabouts()} />}
      <Waiting when={(!world && !unseen) || working} />
    </main>
  );
}

/** Six young of what the address says, bred here: the first stay close to their parents, the last surprise. */
function useBrood(home: Home | null, young: Brood | null, there: Known[] | null, t: Words): [(Kind & { born: Born })[] | null, boolean] {
  const [bred, setBred] = useState<{ of: string; young: (Kind & { born: Born })[] } | null>(null);
  const of = young && `${young.of.join()} ${young.seed} ${young.takes?.join() ?? ''} ${languageOf(t)}`;
  const ready = !!home && (!young?.takes || !!there);
  useEffect(() => {
    if (!home || !young || !of || !ready) return;
    let gone = false;
    const known = everyone(home, t, true);
    const parents = young.of.map((key) => known.find((k) => k.key === key));
    if (!parents.every((p) => p?.beast)) return go(menagerie(), true); // an address that leads nowhere, or no longer
    const { all, offered } = home.wardrobe;
    const creatures = parents.map((p) => whole(p!, home.wardrobe));
    const pair = pairs(parents.length, BROOD);
    const names = there && symbiontNames(there, t);
    const guests = takers(young.takes ?? [], BROOD, young.seed).map((id, i) => {
      const one = there?.find((s) => s.id === id); // it may have left the pond since
      const guest = one && guestOf(one);
      return guest && pair[i]!.every((p) => hosting(creatures[p]!, guest)) ? { guest, name: names![one.id]! } : null;
    });
    void Promise.all(Array.from({ length: BROOD }, (_, i) => nursery().ask({ kind: 'child', parents: pair[i]!.map((p) => creatures[p]!), seed: young.seed + i, much: 0.25 + (0.7 * i) / (BROOD - 1), skins: offered, ...(guests[i] && { guest: guests[i].guest }) }))).then(async (born) => {
      const dressed = born.map((b, i) => ({ genes: genesOf(b.creature), skin: all[b.creature.skin]!, seed: young.seed + i }));
      const called = await callThem(dressed, home.beasts, t);
      if (gone) return;
      setBred({
        of,
        young: born.map((b, i) => {
          const { genes, skin } = dressed[i]!;
          return { key: `${young.seed}.${i + 1}`, name: called[i]!, genes, skin, first: skin, ...(guests[i] && lives(genes, guests[i].guest) && { took: guests[i].name }), parents: pair[i]!.map((p) => parents[p]!.beast!.id), born: b };
        }),
      });
    });
    return () => void (gone = true);
  }, [ready, of]); // eslint-disable-line
  const mine = bred && bred.of === of ? bred.young : null;
  return [mine, !!young && !mine];
}

/** What waits in the pond, once it is asked for. */
function useSymbionts(wanted: boolean): Known[] | null {
  const [there, setThere] = useState<Known[] | null>(null);
  useEffect(() => {
    if (wanted && !there) void api.pond().then(known).then(setThere, () => setThere([])); // young can do without
  }, [wanted]); // eslint-disable-line
  return there;
}

/** The flesh of creatures, given once to each. */
function useBodies(there: Kind[], brood: (Kind & { born: Born })[] | null, wardrobe: Wardrobe | undefined): Record<string, Born> {
  const [bodies, setBodies] = useState<Record<string, Born>>({});
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!wardrobe) return;
    const grown = Object.fromEntries((brood ?? []).filter((k) => !bodies[k.key]).map((k) => [k.key, k.born]));
    if (Object.keys(grown).length) setBodies((b) => ({ ...b, ...grown }));
    const missing = there.filter((k) => !bodies[k.key] && !grown[k.key] && !asked.current.has(k.key));
    if (!missing.length) return;
    for (const k of missing) asked.current.add(k.key);
    // they arrive together: one by one, each would start the island again
    void Promise.all(missing.map(async (k) => [k.key, await nursery().ask({ kind: 'flesh', creature: whole(k, wardrobe) })] as const)).then((born) => setBodies((b) => ({ ...b, ...Object.fromEntries(born) })));
  }, [there, brood, wardrobe]); // eslint-disable-line
  return bodies;
}

/** Whether something goes on for long enough to be worth a word. */
function useLasting(on: boolean): boolean {
  const [lasts, setLasts] = useState(false);
  useEffect(() => {
    if (!on) return;
    const wait = setTimeout(() => setLasts(true), SOON);
    return () => (clearTimeout(wait), setLasts(false));
  }, [on]);
  return lasts;
}

/** The beach, the meadow or the seabed on the screen, for as long as the screen is there. The code that draws it is only fetched here. */
function useStage(beach: Beach | undefined, where: Exclude<Part, 'seabed'>, shown: Shown[], young: boolean, followed: string | null, bed: Bed | null, onGrowing: (growing: boolean) => void, onPick: (key: string | null, standing: Touched) => void): [Stage | null, React.RefObject<HTMLDivElement | null>, Refusal | null] {
  const stage = useRef<HTMLDivElement>(null);
  const [world, setWorld] = useState<Stage | null>(null);
  const [unseen, setUnseen] = useState<Refusal | null>(null);
  const [times, setTimes] = useState(0); // it was opened: more than once if the graphics card was taken back
  const picked = useRef(onPick);
  picked.current = onPick;
  useEffect(() => {
    if (!beach) return;
    let gone = false;
    let opened: Stage | undefined;
    void (async () => {
      const scene = { land: () => import('../creatures/shore').then((s) => s.shore(beach)), meadow: () => import('../flora/meadow').then((m) => m.meadow), air: () => import('../creatures/shore').then((s) => s.sky(beach)), sea: () => import('../creatures/waters').then((w) => w.waters) };
      const soil = { land: () => null, air: () => null, meadow: () => import('../flora/lawn').then((l) => l.lawn), sea: () => import('../rooted/reef').then((r) => r.reef) };
      const [{ Menagerie: Stage }, { Garden }, place, grown] = await Promise.all([import('../creatures/menagerie'), import('../rooted/garden'), scene[where](), soil[where]()]);
      if (gone) return;
      const made: Stage = await Stage.open(stage.current!, place, [], (a, standing) => picked.current(made.keyOf(a), standing), () => setTimes((n) => n + 1));
      opened = made
      if (gone) return made.close();
      if (grown) made.garden = new Garden(made, grown);
      made.start();
      setWorld(made);
    })().catch((e: unknown) => {
      console.error(e);
      if (!gone) setUnseen(new Refusal('island_undrawn'));
    });
    return () => {
      gone = true;
      setWorld(null);
      opened?.close();
    };
  }, [beach, where, times]);
  useEffect(() => {
    if (!world) return;
    let gone = false;
    const { garden } = world;
    const planted = (garden && bed && garden.show(bed)) || Promise.resolve();
    onGrowing(true); // at once: what is still there is no longer what one would choose
    void Promise.all([world.show(shown, young), planted]).then(() => {
      if (gone) return;
      onGrowing(false);
      world.look(followed, garden?.still ?? null);
    });
    return () => void (gone = true);
  }, [world, shown, young, followed, bed]); // eslint-disable-line
  return [world, stage, unseen];
}
