// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What lives on someone's own island: their creatures come ashore, and all of it is remembered.
import { useEffect, useRef, useState } from 'react';
import { type Beast, Refusal, api } from '../api';
import { type Home, callThem, dressOf, elementOf, everyone, gather, keyOf, nameFor, nameOf, remember, whole, wornBy } from '../creatures/home';
import { keepLine } from '../ecosystem/near/descent';
import { Keeper, type Kept, fetched, recall } from '../ecosystem/near/keeper';
import { OwnWeaver } from '../ecosystem/near/weaver';
import { useMine } from '../journey/mine';
import { Trouble, useMe, useWork } from '../pieces';
import { type Settling, go, homecoming, life } from '../place';
import { dropping, hosted } from '../symbionts';
import { type Words, useWords } from '../words';
import { each } from '../world/garden';
import { Outside } from './Garden';
import { type Alive, Life } from './Life';

/** It needs an account, as the garden does. */
type Asked = { creature: string | null; lands?: Settling; family?: number };
export function OwnLife(asked: Asked) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Remembered {...asked} /> : <Outside why="island" />;
}

function Remembered({ creature, lands, family }: Asked) {
  const t = useWords();
  const { trouble, work } = useWork();
  const { again: grown } = useMine(); // the menu, with the first who come ashore
  const [alive, setAlive] = useState<Alive | null>(null);
  const [unsaved, setUnsaved] = useState<Refusal | null>(null);
  const [times, setTimes] = useState(0); // more than once if life went on elsewhere, or if the graphics card was taken back
  const words = useRef(t);
  words.current = t;
  useEffect(() => {
    let gone = false;
    let keeper: Keeper | undefined;
    void work(async () => {
      const [home, kept, { isle }] = await Promise.all([gather(), api.life().then(recall), import('../world/isle')]);
      if (gone) return;
      const again = (): void => void (gone || setTimes((n) => n + 1));
      keeper = new Keeper(kept, home.beach.land.seed, (r) => {
        if (gone) return;
        setUnsaved(r);
        if (r?.code === 'life_elsewhere') again();
      });
      setAlive(living(home, kept, isle(home.beach.land), keeper, again, grown, words.current));
    });
    const away = (): void => void (document.visibilityState === 'hidden' && keeper?.flush());
    document.addEventListener('visibilitychange', away);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', away);
      void keeper?.flush();
    };
  }, [times]); // eslint-disable-line
  // one that joined the menagerie meanwhile can come ashore too, once everything is read again
  useEffect(() => {
    if (creature && alive && !alive.kinds.some((k) => k.key === creature)) alive.keeping!.again();
  }, [creature]); // eslint-disable-line
  return (
    <Life alive={alive} first={creature} lands={lands} open={family} onChosen={() => creature && go(life(), true)} onBrought={go}>
      <Trouble with={trouble ?? unsaved} />
    </Life>
  );
}

function living(home: Home, kept: Kept, isle: Alive['where']['isle'], keeper: Keeper, again: () => void, grown: () => void, t: Words): Alive {
  const { beach, wardrobe } = home;
  let { beasts } = home;
  const put = (b: Beast): Beast => {
    beasts = [...beasts.filter((x) => x.id !== b.id), b];
    return b;
  };
  const settlers = [...new Map(kept.landings.map((l) => [l.line, l]))].map(([line, came]) => {
    const b = beasts.find((x) => x.id === came.creature)!;
    const skin = wornBy(wardrobe, came.skin);
    return { line, key: keyOf(b), name: nameOf(b, t), skin, creature: whole({ genes: b.genes, skin }, wardrobe) };
  });
  const kinds = everyone(home, t).filter((k) => elementOf(k) === 'land');
  const weaver = new OwnWeaver(kept.coats, keeper);
  const beastOf = (key: string): Beast | undefined => beasts.find((b) => keyOf(b) === key);
  return {
    seed: beach.land.seed,
    where: { isle, worn: each((r) => beach.worn[r].worn), country: kept.country },
    past: kept,
    settlers,
    kinds,
    home,
    wardrobe,
    keeping: {
      again: () => void keeper.flush().then(again),
      onBeasts: (now) => void (beasts = now),
      fetch: fetched,
      weaver,
      onLived: (l) => keeper.lived(l),
      onSpread: dropping(async (found) => api.spread(found, await hosted(await api.pond()))),
      // the server has to know of those who come
      invite: async (keys) => {
        for (const key of keys) if (!beastOf(key)) put(await remember(kinds.find((k) => k.key === key)!, {}));
      },
      onLanded: (landings, country) => void keeper.landed(landings.map(({ key, ...l }) => ({ ...l, creature: beastOf(key)!.id })), country).then(grown),
      keep: async ({ key, skin }, line) => put(await keepLine({ ...beastOf(key)!, skin: dressOf(skin) }, line, beasts, (some) => callThem(some, beasts, t), weaver.home)),
      bring: async (skin, { kind, generation, living }) => {
        const name = await nameFor(skin, kind.toString(16).padStart(4, '0'), t);
        return homecoming(await weaver.bring(skin, name, { generations: Math.round(generation), hunts: living === 'hunters' }));
      },
    },
  };
}
