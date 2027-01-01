// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A pattern that came home from the island: where it has been, and its young, one of which can go back there on a creature.
import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { type Beginning, type Kept, type Pair, type Picture as Img, Refusal, type Shown, type Stay, api } from '../api';
import { type Cloth, cloth } from '../creatures/garden';
import { useFaces } from '../creatures/faces';
import { type Home, type Kind, called, dressOf, everyone, gather, nameFor, remember, wornBy } from '../creatures/home';
import { membrane, outline } from '../membrane';
import { Link, Picture, Trouble, Waiting, useGathered, useMe, useSize, useWork } from '../pieces';
import { type Young, cameFrom, go, homecoming, life } from '../place';
import { useWords } from '../words';
import { anySeed } from '../world/land';
import { Outside } from './Garden';
import { firstOf } from './Start';

const MATES = 7; // offered, the latest images first
const YOUNG = 6;
const [SMALL, LARGE] = [110, 640]; // pixels that images are drawn at: the style sheet says how large they are shown

type Arrival = Stay & { home: Home; pattern: Cloth; pair: Pair; skin: Cloth; kind: Kind; mates: Kept[]; clothes: Cloth[] };

/** It needs an account, as the garden does. */
export function Return({ image, young }: { image: string; young?: Young }) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Came image={image} young={young} /> : <Outside why="island" />;
}

function Came({ image, young }: { image: string; young?: Young }) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [came] = useGathered(async (): Promise<Arrival> => {
    const [home, kept, { creature, skin, ...stay }] = await Promise.all([gather(), api.kept(), api.homecoming(image)]);
    const itself = kept.find((k) => k.id === image);
    if (!itself) throw new Refusal('image_missing');
    const clothes = home.wardrobe.all;
    const pattern = clothes.find((c) => c.id === image)!;
    // two images that are made from different photos have no young together
    const suits = (k: Kept): boolean => {
      const c = clothes.find((c) => c.id === k.id)!;
      return c !== pattern && !c.photo && (!c.urls.length || !pattern.urls.length || c.urls.join() === pattern.urls.join());
    };
    return { ...stay, home, pattern, pair: itself.photos, clothes, skin: wornBy(home.wardrobe, skin), kind: everyone(home, t, true).find((k) => k.beast?.id === creature)!, mates: kept.filter(suits).slice(0, MATES) };
  }, work);
  return (
    <main className="return-of">
      {came && (young ? <Brood key={JSON.stringify(young)} came={came} image={image} young={young} /> : <Arrived came={came} image={image} />)}
      <Trouble with={trouble} />
      <Waiting when={busy} />
    </main>
  );
}

function Skin({ of, id, size = SMALL }: { of: Pick<Cloth, 'tree' | 'urls'>; id: string; size?: number }) {
  return (
    <span className="organ" style={{ borderRadius: outline(membrane(id)) }}>
      <Picture tree={of.tree} width={size} height={size} photos={of.urls} />
    </span>
  );
}

function Arrived({ came: { pattern, skin, kind, generations, mates, clothes, home }, image }: { came: Arrival; image: string }) {
  const t = useWords();
  const say = t.homecoming;
  const [grows] = useState(() => cameFrom()?.screen === 'life'); // from the island, before one's eyes
  const wearer = useMemo(() => [{ ...kind, skin: pattern }], [kind, pattern]);
  const { of: faces } = useFaces(wearer, home);
  const grow = (mate: string | null): void => go(homecoming(image, { mate, seed: anySeed() }));
  return (
    <div className="two">
      <div className={grows ? 'homed landing' : 'homed'}>
        <Skin of={pattern} id={image} size={LARGE} />
      </div>
      <div className="tells">
        <h2>{say.title(pattern.name)}</h2>
        <p>{say.text}</p>
        <ol className="stay">
          <li>
            <Skin of={skin} id={skin.id} />
            {'image' in dressOf(skin) && skin.name ? say.kept(skin.name) : called(skin, t)}
          </li>
          <li>
            <span className="organ" style={{ borderRadius: outline(membrane(kind.key)) }}>
              {faces[kind.key] && <img src={faces[kind.key]} alt={kind.name} />}
            </span>
            {say.ashore(generations)}
          </li>
          <li>
            <Skin of={pattern} id={image} />
            {pattern.name}
          </li>
        </ol>
        <Link className="quiet" to={{ screen: 'keep', image }}>
          {say.open}
        </Link>
        <h3>{say.grow}</h3>
        <div className="mates" role="group" aria-label={say.grow}>
          <button onClick={() => grow(null)}>
            <Skin of={pattern} id={image} />
            {say.alone}
          </button>
          {mates.map(({ id, name }) => (
            <button key={id} onClick={() => grow(id)}>
              <Skin of={clothes.find((c) => c.id === id)!} id={id} />
              {name || t.untitled}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Six young, each with its place on the server once an evolution has begun with them. */
type Litter = { young: Cloth[]; ids: string[]; begin: () => Promise<{ evolution: string; generation: string; ids: string[] }> };

async function litterOf(image: string, pair: Pair, young: Young): Promise<Litter> {
  const { mate } = young;
  const clothes = (some: Img[], photos: Pair): Promise<Cloth[]> => Promise.all(some.map((i, k) => cloth(`${JSON.stringify(young)} ${k}`, { ...i, name: '', photos })));
  if ('evolution' in young) {
    const { photos, generation } = await api.evolution(young.evolution, young.generation);
    const shown = generation.images.filter((i) => i.shown !== null).sort((a, b) => a.shown! - b.shown!);
    const ids = shown.map((i) => i.id);
    return { young: await clothes(shown, photos), ids, begin: async () => ({ evolution: young.evolution, generation: young.generation, ids }) };
  }
  const asked: Beginning = { origin: 'kept', pond: 'none', image, ...(mate && { mate }) };
  const { seed, images, sorted } = await firstOf(asked, pair, young.seed);
  const [some, others] = [sorted.shown.slice(0, YOUNG), sorted.shown.slice(YOUNG)];
  const shown: Shown = { shown: some, aside: { ...sorted.aside, ...Object.fromEntries(others.map((k) => [k, 'spare'])) } };
  const begin: Litter['begin'] = async () => {
    const { id, generation } = await api.begin(asked, seed, shown);
    return { evolution: id, generation: generation.id, ids: some.map((place) => generation.images.find((i) => i.shown === some.indexOf(place))!.id) };
  };
  return { young: await clothes(some.map((k) => images[k]!), pair), ids: [], begin };
}

function Brood({ came: { home, pattern, pair, kind, hunts, clothes, mates }, image, young }: { came: Arrival; image: string; young: Young }) {
  const t = useWords();
  const say = t.homecoming;
  const { busy, trouble, work } = useWork();
  const [pick, setPick] = useState(0);
  const [ref, { width }] = useSize<HTMLDivElement>();
  const mate = clothes.find((c) => c.id === young.mate);
  const [litter] = useGathered(() => litterOf(image, pair[0] ? pair : (mates.find((k) => k.id === young.mate)?.photos ?? pair), young), work);
  const chosen = litter?.young[pick];
  const wearer = useMemo(() => (chosen ? [{ ...kind, skin: chosen }] : []), [kind, chosen]);
  const { of: faces } = useFaces(wearer, home);
  const [last, setLast] = useState<string>(); // the one before stays until the next is taken
  const face = faces[kind.key];
  useEffect(() => void (face && setLast(face)), [face]);
  const send = (): void =>
    void work(async () => {
      const { evolution, generation, ids } = await litter!.begin();
      const id = ids[pick]!;
      // whoever comes back finds the same young, and does not grow them twice
      if (!litter!.ids.length) go(homecoming(image, { mate: young.mate, evolution, generation }), true);
      if (!(await api.kept()).some((k) => k.id === id)) await api.keep(id, await nameFor(chosen!, id, t));
      await remember(kind, { skin: { image: id }, kept: true });
      go(life(kind.key, { lands: hunts ? 'hunts' : 'grazes' }));
    });
  return (
    <div className="two">
      <div className="litter" ref={ref} role="group" aria-label={say.young(pattern.name, mate ? called(mate, t) : null)}>
        <div className={mate ? 'couple pair' : 'couple'}>
          <Skin of={pattern} id={image} />
          {mate && <Skin of={mate} id={mate.id} />}
        </div>
        {width > 0 &&
          litter?.young.map((c, k) => {
            const turn = ((k / litter.young.length) * 2 - 0.5) * Math.PI;
            const style = { left: `${50 + 34 * Math.cos(turn)}%`, top: `${50 + 34 * Math.sin(turn)}%`, animationDelay: `${k * 90}ms` } as CSSProperties;
            return (
              <button key={c.id} aria-label={say.one(k + 1)} aria-pressed={k === pick} style={style} onClick={() => setPick(k)}>
                <Skin of={c} id={c.id} size={width * 0.3} />
              </button>
            );
          })}
      </div>
      <div className="tells">
        <h2>{say.young(pattern.name, mate ? called(mate, t) : null)}</h2>
        <p>{say.choose}</p>
        <span className={face ? 'dressed organ' : 'dressed organ waits'}>{(face ?? last) && <img src={face ?? last} alt="" />}</span>
        <p>{say.wears(kind.name)}</p>
        <div className="acts">
          <button className="go" disabled={!chosen || busy} onClick={send}>
            {say.send}
          </button>
          <Link className="quiet" to={homecoming(image)}>
            {say.partner}
          </Link>
        </div>
        <Trouble with={trouble} />
      </div>
      <Waiting when={busy} />
    </div>
  );
}
