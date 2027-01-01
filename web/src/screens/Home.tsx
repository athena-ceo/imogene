// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Where Imogene opens: everything someone has made, on one stem, and the step that comes next.
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import type { Journey } from '../api';
import { nameOf } from '../creatures/home';
import { membrane, outline } from '../membrane';
import { Organism } from '../journey/Organism';
import { useMine } from '../journey/mine';
import { STAGES, type Stage, has, next, opens } from '../journey/stages';
import { spots, stem, strand } from '../journey/stem';
import { Link, Picture, Trouble, useSize } from '../pieces';
import { homecoming } from '../place';
import { photosOf } from './Pool';
import { type Words, useWords } from '../words';

const BEAD = 58;

/** What there is of a part, in a line. */
function told(stage: Stage, j: Journey, t: Words): string {
  const say = t.journey;
  if (!has(j)[stage]) return say.waiting[stage];
  if (stage === 'images') return j.homes ? say.homes(j.homes) : say.kept(j.kept);
  if (stage === 'island') return say.yours;
  if (stage === 'life') return j.changed ? say.changed(nameOf(j.changed, t)) : say.alive;
  if (stage === 'album') return say.portraits(j.portraits);
  const { skin, wears, photo } = j.creature!;
  const who = nameOf(j.creature!, t);
  if (photo) return say.wearsPhoto(who);
  return say.wears(who, 'own' in skin ? (t.menagerie.skins[skin.own] ?? skin.own) : wears || t.untitled);
}

export function Home() {
  const t = useWords();
  const say = t.journey;
  const { journey, account, trouble } = useMine();
  const [ref, { width, height }] = useSize<HTMLElement>();
  const ways = useRef<HTMLDivElement>(null);
  const [lows, setLows] = useState<number[]>([]); // where each part ends, with what is written under it
  useLayoutEffect(() => {
    const now = [...(ways.current?.querySelectorAll('section') ?? [])].map((s) => s.offsetTop + s.offsetHeight);
    if (now.join() !== lows.join()) setLows(now);
  });
  if (!journey) return <main className="home" ref={ref} />;
  const { home, changed } = journey;
  const step = next(journey);
  const changing = step.say === 'changed';
  const own = has(journey);
  const to = opens(journey, account);
  const { at, tall, narrow } = spots(width, height, STAGES.indexOf(step.on));
  const back = home && lows.length ? strand(at, lows, tall, narrow) : null;
  const free = !account && step.say === 'images' && <small className="free">{say.free}</small>;
  const onward = (
    <>
      <Link className={narrow ? 'go onward' : 'go'} to={step.to}>
        {say.next[step.say]}
        {narrow && free}
      </Link>
      {!narrow && free}
    </>
  );
  return (
    <main className={narrow ? 'home narrowed' : 'home'} ref={ref}>
      <h2 className="heard">{say.path}</h2>
      <Trouble with={trouble} />
      {/* for whoever has just arrived, until they have an image of their own */}
      {!own.images && (
        <Link className="what" to={{ screen: 'about' }}>
          {t.guide.whatIs}
        </Link>
      )}
      {width > 0 && (
        <div className="ways" ref={ways} style={{ height: tall }}>
          <svg aria-hidden="true">
            {at.slice(1).map((b, k) => {
              const s = STAGES[k + 1]!;
              return <path key={s} className={own[s] ? 'alive' : ''} d={stem(at[k]!, b, narrow)} />;
            })}
            {back && <path className="homeward" d={back} />}
          </svg>
          {back && (
            <span className="bead" aria-hidden="true" style={{ offsetPath: `path('${back}')`, borderRadius: outline(membrane(home!.id)) } as CSSProperties}>
              <Picture tree={home!.tree} width={BEAD} height={BEAD} photos={photosOf(home!.photos, [home!])} />
            </span>
          )}
          {STAGES.map((s, k) => {
            const { x, y, size } = at[k]!;
            const left = narrow && k % 2 === 1; // of its picture, where there is room for the words
            const style = { top: y - size / 2, animationDelay: `${k * 90}ms`, ...(!narrow ? { left: x } : left ? { right: width - x - size / 2 } : { left: x - size / 2 }) };
            return (
              <section key={s} aria-label={say.stages[s]} className={`way${s === step.on ? ' here' : ''}${left ? ' left' : ''}`} style={style}>
                <Link to={to[s]}>
                  <Organism stage={s} size={size} />
                  <span>
                    <b>{say.stages[s]}</b>
                    {told(s, journey, t)}
                  </span>
                </Link>
                {s === step.on && !narrow && !changing && onward}
              </section>
            );
          })}
        </div>
      )}
      {(changing || home) && (
        <div className="call">
          <p>{changing ? say.became(nameOf(changed!, t), changed!.wears) : say.goRound}</p>
          {changing && !narrow && onward}
          {!changing && (
            <Link className="quiet" to={homecoming(home!.id)}>
              {say.again}
            </Link>
          )}
        </div>
      )}
      {narrow && onward}
    </main>
  );
}
