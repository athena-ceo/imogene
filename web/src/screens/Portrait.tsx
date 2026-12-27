// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A portrait of a creature, alone or with its family: who sits, in which pose, and the snapshot that goes to the album.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Refusal, api } from '../api';
import { pictureOf, pictured } from '../creatures/faces';
import { type Rows, sitters } from '../creatures/family';
import { frameOf } from '../creatures/frame';
import { type Home, type Kind, gather, nursery, relatives, whole } from '../creatures/home';
import type { Sitter } from '../creatures/portraits';
import type { Sitting } from '../creatures/sitting';
import { useMine } from '../journey/mine';
import { membrane, outline } from '../membrane';
import { Link, Trouble, Waiting, useGathered, useMe, useWork } from '../pieces';
import { album, cameFrom, go, menagerie, portrait, write } from '../place';
import { useWords } from '../words';
import { Outside } from './Garden';

type At = { creature: string; alone: string | null };

/** It needs an account, as the garden does. */
export function Portrait(at: At) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Studio {...at} /> : <Outside />;
}

function Studio({ creature, alone }: At) {
  const t = useWords();
  const say = t.portrait;
  const { again } = useMine();
  const { busy, trouble, work } = useWork();
  const [home] = useGathered(gather, work);
  const all = useMemo(() => (home ? relatives(creature, home, t) : []), [home, creature, t]);
  const rows = useMemo(() => sitters(creature, all), [creature, all]);
  const about = all.find((k) => k.key === creature);
  const those = useMemo(() => (rows ? [...rows.grand, ...rows.parents, ...rows.young] : about ? [about] : []), [rows, about]);
  const single = those.find((k) => k.key === alone) ?? (rows ? null : about);
  const [pose, setPose] = useState(0);
  const [hung, setHung] = useState(false);
  const picture = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLCanvasElement>(null);
  const { sitting, born, stage, unseen } = useSitting(home, those);

  useEffect(() => {
    if (home && !about) go(menagerie(), true); // an address that leads nowhere, or no longer
  }, [home, about]);
  const wears = (single ?? about)?.skin;
  const title = single?.name ?? (about && say.family(about.name)) ?? '';
  useEffect(() => {
    if (!wears) return;
    const gone = new AbortController();
    frameOf(frame.current!, wears, title, gone.signal).catch((e: unknown) => console.error(e));
    return () => gone.abort();
  }, [wears, title]);
  useEffect(() => {
    if (!sitting || !about) return;
    const as = (k: Kind): Sitter => born.get(k.key)!;
    if (single) sitting.alone(as(single), pose);
    else if (rows) sitting.family({ grand: rows.grand.map(as), parents: rows.parents.map(as), young: rows.young.map(as) } satisfies Rows<Sitter>, about.skin, pose);
  }, [sitting, born, single, rows, about, pose]);

  const sit = (who: string | null): void => {
    setPose(0);
    setHung(false);
    go(portrait(creature, who), true);
  };
  const take = (): void =>
    void work(async () => {
      const shot = await sitting!.taken(frame.current!);
      await api.hang(shot, title);
      setHung(true);
      again();
      await fly(shot, picture.current!);
    });
  const from = cameFrom();
  return (
    <main className="studio">
      <nav className="tabs">
        {/* to the creature, or to the tree, that it was opened from */}
        {from?.screen === 'descent' ? <Link to={from}>{t.menagerie.originOf(about?.name ?? '')}</Link> : <Link to={menagerie(creature)}>{t.menagerie.back}</Link>}
      </nav>
      <h2 className="heard">{title}</h2>
      <Trouble with={trouble ?? unseen} />
      <div ref={picture} className={sitting ? 'picture there' : 'picture'}>
        <div ref={stage} />
        <canvas ref={frame} role="img" aria-label={title} />
      </div>
      {sitting && (
        <div className="sitters">
          {rows && (
            <div className="posed" role="group" aria-label={say.who}>
              {those.map((k) => (
                <button key={k.key} aria-pressed={k === single} onClick={() => sit(k.key)}>
                  <span className="face" style={{ borderRadius: outline(membrane(k.key)) }}>
                    {pictureOf(k) && <img src={pictureOf(k)} alt="" />}
                  </span>
                  {k.name}
                </button>
              ))}
            </div>
          )}
          <button className="go" disabled={busy} onClick={take}>
            {say.snapshot}
          </button>
          {rows && (
            <div className="modes" role="group" aria-label={say.with}>
              <button aria-pressed={!!single} onClick={() => single ?? sit(creature)}>
                {say.alone}
              </button>
              <button aria-pressed={!single} onClick={() => single && sit(null)}>
                {say.together}
              </button>
            </div>
          )}
          <button
            className="quiet"
            onClick={() => {
              setPose(pose + 1);
              setHung(false);
            }}
          >
            {say.pose}
          </button>
          <p role="status">
            {hung && (
              <>
                {say.hung}{' '}
                <Link className="quiet" to={album()}>
                  {say.open}
                </Link>
              </>
            )}
          </p>
        </div>
      )}
      <Waiting when={!sitting && !trouble && !unseen} />
    </main>
  );
}

/** The place where they sit, once all of them are there and their faces are known. */
function useSitting(home: Home | null, those: Kind[]): { sitting: Sitting | null; born: Map<string, Sitter>; stage: React.RefObject<HTMLDivElement | null>; unseen: Refusal | null } {
  const stage = useRef<HTMLDivElement>(null);
  const [there, setThere] = useState<{ sitting: Sitting; born: Map<string, Sitter> } | null>(null);
  const [unseen, setUnseen] = useState<Refusal | null>(null);
  const [times, setTimes] = useState(0); // it was opened: more than once if the graphics card was taken back
  const who = those.map((k) => `${k.key} ${k.skin.id}`).join();
  useEffect(() => {
    if (!home || !those.length) return;
    let gone = false;
    let opened: Sitting | undefined;
    void (async () => {
      const [{ Sitting }, { shore }, ...bodies] = await Promise.all([
        import('../creatures/sitting'),
        import('../creatures/shore'),
        ...those.map((k) => nursery().ask({ kind: 'flesh', creature: whole(k, home.wardrobe) })),
      ]);
      const born = new Map(those.map((k, i) => [k.key, { key: k.key, born: bodies[i]!, skin: k.skin }]));
      if (gone) return;
      const made = (opened = await Sitting.open(stage.current!, shore(home.beach), [...new Set(those.map((k) => k.skin))], () => gone || setTimes((n) => n + 1)));
      for (const k of those) {
        if (gone) break;
        const url = pictureOf(k) ?? (await made.face(born.get(k.key)!));
        if (url) pictured(k, url);
      }
      if (gone) return made.close();
      made.start();
      setThere({ sitting: made, born });
    })().catch((e: unknown) => {
      console.error(e);
      if (!gone) setUnseen(new Refusal('island_undrawn'));
    });
    return () => {
      gone = true;
      setThere(null);
      opened?.close();
    };
  }, [home, who, times]); // eslint-disable-line
  return { sitting: there?.sitting ?? null, born: there?.born ?? NOBODY, stage, unseen };
}
const NOBODY = new Map<string, Sitter>();

/** What was taken goes where it will be found: to the album, on the way. */
async function fly(shot: Blob, from: HTMLElement): Promise<void> {
  const to = document.querySelector(`.path a[href="${write(album())}"]`)?.getBoundingClientRect();
  if (!to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const [at, url] = [from.getBoundingClientRect(), URL.createObjectURL(shot)];
  const i = Object.assign(new Image(), { src: url, alt: '', className: 'flying' });
  await i.decode();
  Object.assign(i.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px` });
  document.body.append(i);
  await i.animate([{}, { transform: `translate(${to.left - at.left}px,${to.top - at.top}px) scale(${40 / at.width})`, opacity: 0.4 }], { duration: 800, easing: 'cubic-bezier(.5,0,.3,1)' }).finished;
  i.remove();
  URL.revokeObjectURL(url);
}
