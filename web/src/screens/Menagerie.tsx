// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The creatures someone keeps, on the beach of the island: they are followed, dressed from the garden, and bred.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Beast, Refusal, api } from '../api';
import { type Element, genesOf, same } from '../creatures/genes';
import type { Cloth } from '../creatures/garden';
import { hosting, lives } from '../creatures/guests';
import { type Beach, type Home, type Kind, type Wardrobe, callIt, callThem, called, elementOf, everyone, gather, nursery, whole, wornBy } from '../creatures/home';
import type { Menagerie as Stage, Shown, Touched } from '../creatures/menagerie';
import type { Born } from '../creatures/nursery';
import { useCreature } from '../menu/creature';
import { Stem } from '../menu/Menu';
import { Trouble, Waiting, useMe, useGathered, useWork } from '../pieces';
import { type Brood, type Place, go, menagerie } from '../place';
import { type Known, type Share, called as symbiontNames, guestOf, handedOut, known, shareOf, takers } from '../symbionts';
import { useLeft } from '../trail';
import { type Words, languageOf, useWords } from '../words';
import { Learning, Lessons, Speak, useDescribed } from './Described';
import { Outside } from './Garden';
import { useRooted } from './Rooted';
import type { Bed } from '../rooted/garden';
import { patchOf } from '../rooted/patches';

type At = Omit<Place & { screen: 'menagerie' }, 'screen'>;
const BROOD = 6;
const MOST = 13; // kinds there at once: more would slow the island down
const SHARES: Share[] = ['none', 'few', 'many'];
const HERD = 6;
const NOBODY: Shown[] = [];
const SOON = 150; // milliseconds: what takes no longer needs no word
const PASSING = 4; // those that go about among the plants
const PLACES = ['land', 'meadow', 'air', 'sea', 'seabed'] as const; // the last two are one place, with what swims there and with what stands there
export type Part = (typeof PLACES)[number];
const HERDS = ['Pip', 'Glint']; // those that go about together

/** It needs an account, as the garden does. */
export function Menagerie(at: At) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Beach {...at} /> : <Outside why="creatures" />;
}

function Beach({ creature, young, wear, ...its }: At) {
  const t = useWords();
  const say = t.menagerie;
  const { me } = useMe();
  const { busy, trouble, work } = useWork();
  const [home, setHome] = useGathered(gather, work);
  const [speaking, setSpeaking] = useState(false); // to describe one
  const [dressed, setDressed] = useState<Record<string, { skin?: Cloth; name?: string; /** Its name was given by hand. */ given?: true }>>({}); // young that nobody else knows of yet

  const litter = young && 'of' in young ? young : null;
  const words = young && 'words' in young ? young.words : null;
  // whoever the address names is shown where it lives, and the others that live there with it
  const [chosen, choose] = useLeft<Part>('where creatures live', 'land');
  const someone = litter?.of[0] ?? (words ? null : creature);
  const lives = useMemo(() => {
    const k = home && someone ? everyone(home, t, true).find((x) => x.key === someone) : null;
    return patchOf(its.rooted) ?? (k ? elementOf(k) : words ? 'land' : null);
  }, [home, t, someone, words, its.rooted]);
  const where = lives ?? (wear && chosen === 'meadow' ? 'land' : chosen); // whoever is to wear something is chosen on the beach
  const element: Element = where === 'meadow' ? 'land' : where === 'seabed' ? 'sea' : where;
  useEffect(() => void (lives && choose(lives)), [lives]); // eslint-disable-line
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
  const open = useMemo(() => list.find((k) => k.key === creature) ?? (home && !young ? everyone(home, t, true).find((k) => k.key === creature) : null) ?? null, [list, creature, home, young, t]);
  // the latest are there, and whichever one is open
  const there = useMemo(() => {
    const last = list.slice(where === 'meadow' ? -PASSING : -MOST);
    return open && !last.includes(open) ? [open, ...last.slice(1)] : last;
  }, [list, open, where]);
  const wearing = home?.wardrobe.all.find((c) => c.id === wear); // the image that the next one chosen will wear
  const bodies = useBodies(there, brood, home?.wardrobe);
  const shown = useMemo(
    () => there.flatMap((k): Shown[] => (bodies[k.key] ? [{ key: k.key, born: bodies[k.key]!, skin: k.skin, many: HERDS.includes(k.founder ?? '') ? HERD : 1, corner: (k as Partial<(typeof six)[number]>).corner }] : [])),
    [there, bodies],
  );

  const look = useCallback((key: string | null) => go(menagerie(key, young), true), [young]);
  /** What nobody else knows of is held here. Another skin gives it another name, unless Claude or the person named it. */
  const hold = (k: Kind, { name, skin }: { name?: string; skin?: Cloth }): void =>
    void work(async () => {
      const others = list.filter((x) => x.key !== k.key).map((x) => x.name);
      const [suits] = skin && !words && !dressed[k.key]?.given ? await callIt({ genes: k.genes, skin, seed: 0 }, home!.beasts, t, others) : [];
      setDressed((d) => ({ ...d, [k.key]: { ...d[k.key], ...(suits && { name: suits }), ...(skin && { skin }), ...(name && { name, given: true }) } }));
    });
  const stood = useRef<Stage | null>(null);
  const cover = (bottom: number): void => void (stood.current && (stood.current.covered = bottom));
  const { menu, crossing, wear: dress } = useCreature(open, home, setHome, {
    ...((!young || open?.beast?.kept) && { look: { on: true } }),
    ...(young && { around: list }),
    hold,
    waits: true,
    onShut: () => pick(null),
    onCover: cover,
  });
  const [growing, setGrowing] = useState(false);
  const slow = useLasting(growing);
  const patch = useRooted(where === 'meadow' ? 'meadow' : element === 'sea' ? 'seabed' : null, its, growing, cover);
  const pick = (key: string | null, standing: Touched = null): void => {
    if (standing !== null && !crossing && !young) return patch.touch(standing);
    if (key === null && patch.breeding) return; // a touch beside them leaves them there
    const k = list.find((x) => x.key === key);
    if (crossing && k && k.key !== open?.key) return crossing(k);
    setSpeaking(false);
    if (wearing && k) dress(k, wearing);
    look(key);
  };
  const [world, stage, unseen] = useStage(home?.beach, where === 'seabed' ? 'sea' : where, patch.breeding ? NOBODY : shown, !!young, crossing ? null : (open?.key ?? null), patch.bed, setGrowing, pick);
  stood.current = world;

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
  back.current = () => (speaking ? setSpeaking(false) : patch.back() ? undefined : creature || wear ? look(null) : undefined);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => void (e.key === 'Escape' && back.current());
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const patched = where === 'seabed' || where === 'meadow';
  const away = young ? [] : (home?.beasts.filter((b) => b.founder && !b.kept && elementOf(b) === element) ?? []);
  const named = (keys: string[]): string[] => keys.map((key) => (home ? everyone(home, t, true).find((k) => k.key === key || k.beast?.id === key)?.name ?? '' : ''));
  const learning = six.filter((k) => !k.born);
  const waited = !!words && !unheard && (!answer || answer.writing || learning.length > 0);
  return (
    <main className="isle beach">
      <div className="sea" ref={stage} />
      {young && (
        <>
          <h2>{'of' in young ? say.youngOf(named(young.of)) : answer && say.said(answer.said, answer.creature && named([answer.creature])[0])}</h2>
        </>
      )}
      {patch.title && <h2>{patch.title}</h2>}
      <Trouble with={trouble ?? unseen ?? unheard ?? patch.trouble} />
      <div className="shore">
        {speaking && !open ? (
          <Speak title={say.describe} example={say.forInstance} about={say.sixWritten} sayings={say.sayings} busy={busy} onSay={describe} onShut={() => setSpeaking(false)} />
        ) : (
          world && !open && !unheard && !patch.menu && <p role="status">{patched ? (slow ? t.rooted.growing : patch.hint) : words && !wearing ? <Lessons answer={answer} six={six} never={never} /> : breeding ? say.breeding : wearing ? say.wearing(called(wearing, t)) : young ? `${mixed ? `${say.twoPlans} ` : ''}${say.chooseYoung}` : list.length ? say.choose : say.nobody}</p>
        )}
        {menu || patch.menu}
        {!young && !open && !patch.open && !speaking && home && (
          <div className="characters places" role="group" aria-label={say.where}>
            {PLACES.map((p) => (
              <button key={p} aria-pressed={p === where} onClick={() => choose(p)}>
                {say.places[p]}
              </button>
            ))}
          </div>
        )}
        {patched ? patch.names : <div className="names" role="group" aria-label={say.creatures}>
          {learning.map((k) => (
            <Learning key={k.key} name={k.name} />
          ))}
          {list.map((k) => (
            <button key={k.key} aria-pressed={k === open} onClick={() => pick(k === open ? null : k.key)}>
              {k.name}
            </button>
          ))}
          {never.map((name, i) => (
            <Learning key={i} name={name} never />
          ))}
          {away.length > 0 && !open && (
            <button className="firsts" onClick={() => firstBack(away)}>
              {say.firstBack}
            </button>
          )}
        </div>}
        {litter && !!symbionts?.length && !open && !speaking && (
          <div className="characters shares" role="group" aria-label={say.pondShare}>
            <span>{t.pond.share}</span>
            {SHARES.map((s) => (
              <button key={s} aria-pressed={s === shareOf(litter.takes)} disabled={breeding} onClick={() => shareOut(s)}>
                {t.pond.shares[s]}
              </button>
            ))}
          </div>
        )}
        {me?.words && where === 'land' && !speaking && !open && !wearing && !waited && !breeding && (
          <button className={young ? 'quiet' : 'go'} onClick={() => setSpeaking(true)}>
            {young ? say.describeAnother : say.describe}
          </button>
        )}
      </div>
      {world && (open || patch.menu) && <Stem at={() => world.whereabouts()} />}
      <Waiting when={(!world && !trouble && !unseen) || breeding} />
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
    const names = there && symbiontNames(there, t);
    const guests = takers(young.takes ?? [], BROOD, young.seed).map((id) => {
      const one = there?.find((s) => s.id === id); // it may have left the pond since
      const guest = one && guestOf(one);
      return guest && creatures.every((c) => hosting(c, guest)) ? { guest, name: names![one.id]! } : null;
    });
    void Promise.all(Array.from({ length: BROOD }, (_, i) => nursery().ask({ kind: 'child', parents: creatures, seed: young.seed + i, much: 0.25 + (0.7 * i) / (BROOD - 1), skins: offered, ...(guests[i] && { guest: guests[i].guest }) }))).then(async (born) => {
      const dressed = born.map((b, i) => ({ genes: genesOf(b.creature), skin: all[b.creature.skin]!, seed: young.seed + i }));
      const called = await callThem(dressed, home.beasts, t);
      if (gone) return;
      setBred({
        of,
        young: born.map((b, i) => {
          const { genes, skin } = dressed[i]!;
          return { key: `${young.seed}.${i + 1}`, name: called[i]!, genes, skin, first: skin, ...(guests[i] && lives(genes, guests[i].guest) && { took: guests[i].name }), parents: parents.map((p) => p!.beast!.id), born: b };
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
