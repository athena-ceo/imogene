// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The creatures someone keeps, on the beach of the island: they are followed, dressed from the garden, and bred.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Beast, Refusal, api } from '../api';
import { type Cloth, cloth } from '../creatures/garden';
import { AFTER } from '../creatures/founders';
import { genesOf, same, written } from '../creatures/genes';
import { type Beach, type Home, type Kind, type Wardrobe, callIt, callThem, called, dressOf, everyone, gather, keyOf, nursery, relatives, remember, whole, wornBy } from '../creatures/home';
import type { Menagerie as Stage, Shown } from '../creatures/menagerie';
import type { Born } from '../creatures/nursery';
import { SKINS } from '../creatures/wardrobe';
import { Link, Picture, Trouble, Waiting, useMe, useGathered, useWork } from '../pieces';
import { type Brood, type Place, descent, go, life, menagerie, portrait } from '../place';
import { type Words, languageOf, useWords } from '../words';
import { anySeed } from '../world/land';
import { Outside } from './Garden';
import { Card, FromPhoto, PhotoRow, type Photos, SWATCH } from './IslandCard';

type At = Omit<Place & { screen: 'menagerie' }, 'screen'>;
const BROOD = 6;
const MOST = 12; // kinds there at once: more would slow the island down
const HERD = 6;
const HERDS = ['Pip']; // those that go about together

/** It needs an account, as the garden does. */
export function Menagerie(at: At) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Beach {...at} /> : <Outside />;
}

function Beach({ creature, young, wear }: At) {
  const t = useWords();
  const say = t.menagerie;
  const { trouble, work } = useWork();
  const [home, setHome] = useGathered(gather, work);
  const [crossing, setCrossing] = useState<Kind | null>(null);
  const [dressing, setDressing] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [dressed, setDressed] = useState<Record<string, Pick<Kind, 'skin' | 'name'>>>({}); // young that are not kept yet
  const [firsts, setFirsts] = useState<Record<string, Cloth>>({});
  const [left, setLeft] = useState<Beast | null>(null); // the last one let go

  const all = useMemo(() => (home ? everyone(home, t) : []), [home, t]);
  const [brood, breeding] = useBrood(home, young, t);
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
  const open = list.find((k) => k.key === creature) ?? null;
  // the latest are there, and whichever one is open
  const there = useMemo(() => {
    const last = list.slice(-MOST);
    return open && !last.includes(open) ? [open, ...last.slice(1)] : last;
  }, [list, open]);
  const wearing = home?.wardrobe.all.find((c) => c.id === wear); // the image that the next one chosen will wear
  const bodies = useBodies(there, brood, home?.wardrobe);
  const shown = useMemo(
    () => there.flatMap((k): Shown[] => (bodies[k.key] ? [{ key: k.key, born: bodies[k.key]!, skin: k.skin, many: HERDS.includes(k.founder ?? '') ? HERD : 1 }] : [])),
    [there, bodies],
  );

  const look = useCallback((key: string | null) => go(menagerie(key, young), true), [young]);
  const pick = (key: string | null): void => {
    const k = list.find((x) => x.key === key);
    if (crossing && k && k.key !== crossing.key) return breed([crossing, k]);
    setCrossing(null);
    setDressing(false);
    setRenaming(false);
    setLeft(null);
    if (wearing && k) dress(k, wearing);
    look(key);
  };
  const [world, stage, unseen] = useStage(home?.beach, shown, !!young, crossing ? null : (open?.key ?? null), pick);

  const put = (b: Beast): void => setHome((h) => h && { ...h, beasts: h.beasts.some((x) => x.id === b.id) ? h.beasts.map((x) => (x.id === b.id ? b : x)) : [...h.beasts, b] });
  const save = async (k: Kind, more: Partial<Pick<Beast, 'name' | 'skin' | 'kept'>>): Promise<Beast> => {
    const beast = await remember(k, more, !young);
    put(beast);
    return beast;
  };
  const letGo = (k: Kind): void =>
    void work(async () => {
      await remember(k, { kept: false });
      const { creatures } = await api.creatures(); // some let go before are forgotten
      look(null);
      setHome((h) => h && { ...h, beasts: creatures });
      setLeft(creatures.find((b) => keyOf(b) === k.key) ?? null);
    });
  const bringBack = (some: Beast[]): void =>
    void work(async () => {
      await Promise.all(some.map((b) => api.changeCreature(b.id, { kept: true })));
      for (const b of some) put({ ...b, kept: true });
      setLeft(null);
      if (some.length === 1) look(keyOf(some[0]!));
    });
  const breed = (parents: Kind[]): void =>
    void work(async () => {
      setCrossing(null);
      const of: string[] = [];
      for (const p of parents) of.push(keyOf(p.beast ?? (await save(p, {})))); // so that what descends from them is never lost
      go(menagerie(null, { of, seed: anySeed() }));
    });
  const wearIt = async (k: Kind, skin: Cloth): Promise<void> => {
    setFirsts((f) => ({ [k.key]: k.first, ...f }));
    if (young && !k.beast) {
      const others = list.filter((x) => x.key !== k.key).map((x) => x.name);
      const [name] = await callIt({ genes: k.genes, skin, seed: 0 }, home!.beasts, t, others);
      setDressed((d) => ({ ...d, [k.key]: { skin, name: name! } }));
    } else await save(k, { skin: dressOf(skin) });
  };
  const dress = (k: Kind, skin: Cloth): void => void work(() => wearIt(k, skin));
  const wearPhoto = async (k: Kind, id: string): Promise<void> => {
    let skin = home!.wardrobe.all.find((c) => c.photo === id);
    if (!skin) {
      const kept = await api.keepPhoto(id);
      const found = (skin = await cloth(kept.id, kept));
      setHome((h) => h && { ...h, wardrobe: { all: h.wardrobe.all.toSpliced(h.wardrobe.offered, 0, found), offered: h.wardrobe.offered + 1 } });
    }
    await wearIt(k, skin);
  };
  const photosFor = (k: Kind): Photos => ({
    photos: home?.photos ?? [],
    onPhoto: (id) => void work(() => wearPhoto(k, id)),
    onAdd: (file) =>
      void work(async () => {
        const photo = await api.addPhoto(file);
        setHome((h) => h && { ...h, photos: [photo, ...h.photos] });
        await wearPhoto(k, photo.id);
      }),
  });

  const back = useRef(() => undefined as void);
  back.current = () => (dressing ? setDressing(false) : renaming ? setRenaming(false) : crossing ? setCrossing(null) : open || wear ? look(null) : undefined);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => void (e.key === 'Escape' && back.current());
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const card = !crossing && open;
  const sitter = card && all.find((k) => k.key === (card.beast ? keyOf(card.beast) : card.key))?.key; // young have no portrait before they are kept
  const away = young ? [] : (home?.beasts.filter((b) => b.founder && !b.kept) ?? []);
  const nameOf = (b: Beast): string => (b.founder && say.names[b.founder]) || b.name;
  const parents = young && home ? young.of.map((key) => everyone(home, t, true).find((k) => k.key === key)?.name ?? '') : [];
  return (
    <main className="isle beach">
      <div className="sea" ref={stage} />
      {young && (
        <>
          <nav className="tabs">
            <Link to={menagerie()}>{say.back}</Link>
          </nav>
          <h2>{say.youngOf(parents)}</h2>
        </>
      )}
      <Trouble with={trouble ?? unseen} />
      <div className="shore">
        {left && !card ? (
          <p role="status">
            {say.left(nameOf(left))}{' '}
            <button className="quiet" onClick={() => bringBack([left])}>
              {say.bringBack}
            </button>
          </p>
        ) : (
          world && !card && <p role="status">{breeding ? say.breeding : crossing ? say.crossing(crossing.name) : wearing ? say.wearing(called(wearing, t)) : young ? say.chooseYoung : list.length ? say.choose : say.nobody}</p>
        )}
        <div className="names" role="group" aria-label={say.creatures}>
          {list.map((k) => (
            <button key={k.key} aria-pressed={k === open} onClick={() => pick(k === open && !crossing ? null : k.key)}>
              {k.name}
            </button>
          ))}
          {away.length > 0 && !left && (
            <button className="firsts" onClick={() => bringBack(away)}>
              {say.firstBack}
            </button>
          )}
        </div>
      </div>
      {card && home && (
        <CreatureCard key={card.key} kind={{ ...card, first: firsts[card.key] ?? card.first }} wardrobe={home.wardrobe} dressing={dressing} onDressing={setDressing} photos={photosFor(card)} onDress={(c) => dress(card, c)} onShut={() => pick(null)}
          rename={
            renaming && (
              <Rename
                name={card.name}
                propose={() => callIt({ ...card, seed: 0 }, home.beasts, t)}
                onName={(name) =>
                  void work(async () => {
                    if (name !== card.name) await save(card, { name });
                    setRenaming(false);
                  })
                }
              />
            )
          }
        >
          <button className="go" onClick={() => breed([card])}>
            {say.seeYoung}
          </button>
          <button className="quiet" onClick={() => setDressing(true)}>
            {say.dress}
          </button>
          {young && !card.beast?.kept && (
            <button className="quiet" onClick={() => void work(() => save(card, { kept: true }))}>
              {say.keep}
            </button>
          )}
          <button className="quiet" onClick={() => setCrossing(card)}>
            {say.cross}
          </button>
          {!young && (
            <Link className="quiet" to={life(card.key)}>
              {say.settle}
            </Link>
          )}
          {sitter && (
            <Link className="quiet" to={portrait(sitter, sitter)}>
              {t.portrait.take}
            </Link>
          )}
          {card.beast && relatives(card.key, home, t).length > 1 && (
            <Link className="quiet" to={descent(keyOf(card.beast))}>
              {say.origin}
            </Link>
          )}
          {card.beast?.kept && !card.founder && (
            <button className="quiet" onClick={() => setRenaming(true)}>
              {say.rename}
            </button>
          )}
          {!young && (
            <button className="quiet" onClick={() => letGo(card)}>
              {say.letGo}
            </button>
          )}
        </CreatureCard>
      )}
      <Waiting when={(!world && !trouble && !unseen) || breeding} />
    </main>
  );
}

type Dressing = { kind: Kind; photos: Photos; wardrobe: Wardrobe; dressing: boolean; onDressing: (on: boolean) => void; onDress: (c: Cloth) => void; onShut: () => void; rename: React.ReactNode; children: React.ReactNode };

/** A creature, what it wears, and what can be done with it. */
function CreatureCard({ kind, photos, wardrobe, dressing, onDressing, onDress, onShut, rename, children }: Dressing) {
  const t = useWords();
  const say = t.menagerie;
  const { skin, first } = kind;
  const after = kind.founder && AFTER[kind.founder];
  const about = (
    <>
      {say.wears(called(skin, t))}
      {after && (
        <>
          <br />
          <a href={after.link} target="_blank" rel="noopener">
            {say.after(after.name)}
          </a>
        </>
      )}
    </>
  );
  const genes = (
    <details>
      <summary>{say.genes}</summary>
      <pre className="formula">{written(whole(kind, wardrobe), `“${called(skin, t)}”`)}</pre>
    </details>
  );
  const row = (title: string, some: Cloth[], more?: React.ReactNode) => (
    <div role="group" aria-label={title}>
      <h4>{title}</h4>
      <div className="swatches skins" hidden={!some.length}>
        {some.map((c) => (
          <button key={c.id} aria-label={called(c, t)} title={called(c, t)} aria-pressed={c === skin} onClick={() => onDress(c)}>
            <Picture tree={c.tree} width={SWATCH} height={SWATCH} photos={c.urls} later />
          </button>
        ))}
      </div>
      {more}
    </div>
  );
  return (
    <Card picture={skin} photos={skin.urls} name={kind.name} about={about} onShut={onShut} inside={genes}>
      {dressing ? (
        <>
          {row(say.yours, wardrobe.all.slice(SKINS.length, wardrobe.offered).filter((c) => !c.photo), <FromPhoto />)}
          <PhotoRow {...photos} on={skin.photo} />
          {row(t.island.imogenes, wardrobe.all.slice(0, SKINS.length))}
          <div className="acts">
            <button className="go" onClick={() => onDressing(false)}>
              {say.done}
            </button>
            {first !== skin && (
              <button className="quiet" onClick={() => onDress(first)}>
                {say.first}
              </button>
            )}
          </div>
        </>
      ) : (
        rename || <div className="acts">{children}</div>
      )}
    </Card>
  );
}

/** Another name for a creature: one of those that suit its looks, or any other. */
function Rename({ name, propose, onName }: { name: string; propose: () => Promise<string[]>; onName: (name: string) => void }) {
  const t = useWords();
  const { trouble, work } = useWork();
  const [typed, setTyped] = useState(name);
  const [suit, setSuit] = useState<string[]>([]);
  useEffect(() => void work(async () => setSuit((await propose()).filter((n) => n !== name))), []); // eslint-disable-line
  const another = (): void => setTyped(suit[(suit.indexOf(typed) + 1) % suit.length]!);
  return (
    <form
      className="acts"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed.trim()) onName(typed.trim());
      }}
    >
      <input className="name" aria-label={t.name} maxLength={60} value={typed} onChange={(e) => setTyped(e.target.value)} />
      <button className="go" disabled={!typed.trim()}>
        {t.menagerie.done}
      </button>
      <button type="button" className="quiet" disabled={!suit.length} onClick={another}>
        {t.menagerie.anotherName}
      </button>
      <Trouble with={trouble} />
    </form>
  );
}

/** Six young of what the address says, bred here: the first stay close to their parents, the last surprise. */
function useBrood(home: Home | null, young: Brood | null, t: Words): [(Kind & { born: Born })[] | null, boolean] {
  const [bred, setBred] = useState<{ of: string; young: (Kind & { born: Born })[] } | null>(null);
  const of = young && `${young.of.join()} ${young.seed} ${languageOf(t)}`;
  const ready = !!home;
  useEffect(() => {
    if (!home || !young || !of) return;
    let gone = false;
    const known = everyone(home, t, true);
    const parents = young.of.map((key) => known.find((k) => k.key === key));
    if (!parents.every((p) => p?.beast)) return go(menagerie(), true); // an address that leads nowhere, or no longer
    const { all, offered } = home.wardrobe;
    const creatures = parents.map((p) => whole(p!, home.wardrobe));
    void Promise.all(Array.from({ length: BROOD }, (_, i) => nursery().ask({ kind: 'child', parents: creatures, seed: young.seed + i, much: 0.25 + (0.7 * i) / (BROOD - 1), skins: offered }))).then(async (born) => {
      const dressed = born.map((b, i) => ({ genes: genesOf(b.creature), skin: all[b.creature.skin]!, seed: young.seed + i }));
      const names = await callThem(dressed, home.beasts, t);
      if (gone) return;
      setBred({
        of,
        young: born.map((b, i) => {
          const { genes, skin } = dressed[i]!;
          return { key: `${young.seed}.${i + 1}`, name: names[i]!, genes, skin, first: skin, parents: parents.map((p) => p!.beast!.id), born: b };
        }),
      });
    });
    return () => void (gone = true);
  }, [ready, of]); // eslint-disable-line
  const mine = bred && bred.of === of ? bred.young : null;
  return [mine, !!young && !mine];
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

/** The beach on the screen, for as long as the screen is there. The code that draws it is only fetched here. */
function useStage(beach: Beach | undefined, shown: Shown[], young: boolean, followed: string | null, onPick: (key: string | null) => void): [Stage | null, React.RefObject<HTMLDivElement | null>, Refusal | null] {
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
      const [{ Menagerie: Stage }, { shore }] = await Promise.all([import('../creatures/menagerie'), import('../creatures/shore')]);
      if (gone) return;
      const made: Stage = await Stage.open(stage.current!, shore(beach), [], (a) => picked.current(made.keyOf(a)), () => setTimes((n) => n + 1));
      opened = made;
      if (gone) return made.close();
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
  }, [beach, times]);
  useEffect(() => {
    if (world) void world.show(shown, young).then(() => world.look(followed));
  }, [world, shown, young, followed]);
  return [world, stage, unseen];
}
