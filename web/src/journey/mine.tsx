// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How far someone has come, as the server knows it. It is asked again at each screen, since each may have changed it.
import { type ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { type Journey, type Me, Refusal, api } from '../api';
import { useFaces } from '../creatures/faces';
import { type Home, type Kind, everyone, gather, keyOf } from '../creatures/home';
import type { Place } from '../place';
import { useWords } from '../words';

const NOTHING: Journey = { kept: 0, shaped: false, alive: false, homes: 0, portraits: 0 };
/** Pictures are taken where no screen needs the graphics card for itself. */
const QUIET: readonly Place['screen'][] = ['home', 'garden'];
const PAUSE = 500; // before the first is taken, so that the page is there

type Mine = {
  /** Nothing until it is known. */
  journey: Journey | null;
  trouble: Refusal | null;
  account: boolean;
  /** Their latest creature and their island, once they are taken. */
  creature?: string;
  land?: string;
  again: () => void;
};
const MineContext = createContext<Mine>({ journey: null, trouble: null, account: false, again: () => undefined });
export const useMine = (): Mine => useContext(MineContext);

export function MineProvider({ me, screen, children }: { me: Me | null; screen: Place['screen']; children: ReactNode }) {
  const who = me?.admitted ? (me.email ?? 'visitor') : null;
  const [found, setFound] = useState<{ who: string; journey: Journey; trouble: Refusal | null } | null>(null);
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!who) return;
    let gone = false;
    const tell = (journey: Journey, trouble: Refusal | null): void => void (gone || setFound({ who, journey, trouble }));
    api.journey().then(
      (j) => tell(j, null),
      (e: unknown) => tell(NOTHING, e instanceof Refusal ? e : new Refusal('unexpected')),
    );
    return () => void (gone = true);
  }, [who, screen, asked]);
  const mine = found?.who === who ? found : null; // never someone else's, not even for a moment
  const quiet = QUIET.includes(screen);
  const [kind, home] = useLatest(who, mine?.journey ?? NOTHING, quiet);
  const { of, land } = useFaces(kind, home, { land: mine?.journey.shaped, waits: !quiet });
  return (
    <MineContext value={{ journey: mine?.journey ?? null, trouble: mine?.trouble ?? null, account: !!me?.email, creature: kind[0] && of[kind[0].key], land, again: () => setAsked((n) => n + 1) }}>{children}</MineContext>
  );
}

const NOBODY: Kind[] = [];
/** Whose portrait to take, and where they live. */
function useLatest(who: string | null, { creature, shaped }: Journey, quiet: boolean): [Kind[], Home | null] {
  const t = useWords();
  const [found, setFound] = useState<{ who: string | null; home: Home } | null>(null);
  const home = found?.who === who ? found!.home : null;
  const wanted = quiet && (creature || shaped) ? JSON.stringify([creature?.id, creature?.skin, shaped]) : null;
  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    const timer = setTimeout(() => void gather().then((h) => gone || setFound({ who, home: h }), (e: unknown) => console.error(e)), PAUSE);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [wanted, who]);
  const kind = creature && home && everyone(home, t).find((k) => k.key === keyOf(creature));
  return [kind ? [kind] : NOBODY, home];
}
