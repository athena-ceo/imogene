// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Where Imogene opens: everything someone has made, on one stem, and the step that comes next.
import type { Journey } from '../api';
import { Organism } from '../journey/Organism';
import { useMine } from '../journey/mine';
import { STAGES, type Stage, has, isHere, next, opens } from '../journey/stages';
import { spots, stem } from '../journey/stem';
import { Link, Trouble, useSize } from '../pieces';
import { type Words, useWords } from '../words';

/** What there is of a part, in a line. */
function told(stage: Stage, j: Journey, t: Words): string {
  const say = t.journey;
  if (!isHere(stage) || !has(j)[stage]) return say.waiting[stage];
  if (stage === 'images') return say.kept(j.kept);
  if (stage === 'island') return say.yours;
  if (stage === 'life') return say.alive;
  const { name, founder, skin, wears, photo } = j.creature!;
  const who = (founder && t.menagerie.names[founder]) || name;
  if (photo) return say.wearsPhoto(who);
  return say.wears(who, 'own' in skin ? (t.menagerie.skins[skin.own] ?? skin.own) : wears || t.untitled);
}

export function Home() {
  const t = useWords();
  const say = t.journey;
  const { journey, account, trouble } = useMine();
  const [ref, { width, height }] = useSize<HTMLElement>();
  if (!journey) return <main className="home" ref={ref} />;
  const step = next(journey);
  const own = has(journey);
  const to = opens(journey, account);
  const { at, tall, narrow } = spots(width, height, STAGES.indexOf(step.on));
  const onward = (
    <Link className={narrow ? 'go onward' : 'go'} to={step.to}>
      {say.next[step.say]}
    </Link>
  );
  return (
    <main className={narrow ? 'home narrowed' : 'home'} ref={ref}>
      <h2 className="heard">{say.path}</h2>
      <Trouble with={trouble} />
      {width > 0 && (
        <div className="ways" style={{ height: tall }}>
          <svg aria-hidden="true">
            {at.slice(1).map((b, k) => {
              const s = STAGES[k + 1]!;
              return <path key={s} className={isHere(s) && own[s] ? 'alive' : ''} d={stem(at[k]!, b, narrow)} />;
            })}
          </svg>
          {STAGES.map((s, k) => {
            const { x, y, size } = at[k]!;
            const left = narrow && k % 2 === 1; // of its picture, where there is room for the words
            const style = { top: y - size / 2, animationDelay: `${k * 90}ms`, ...(!narrow ? { left: x } : left ? { right: width - x - size / 2 } : { left: x - size / 2 }) };
            const part = (
              <>
                <Organism stage={s} size={size} />
                <span>
                  <b>{say.stages[s]}</b>
                  {told(s, journey, t)}
                </span>
              </>
            );
            return (
              <section key={s} aria-label={say.stages[s]} className={`way${s === step.on ? ' here' : ''}${left ? ' left' : ''}`} style={style}>
                {isHere(s) ? (
                  <Link to={to[s]}>{part}</Link>
                ) : (
                  <div>
                    {part}
                    <i className="soon">{t.guide.soon}</i>
                  </div>
                )}
                {s === step.on && !narrow && onward}
              </section>
            );
          })}
        </div>
      )}
      {narrow && onward}
    </main>
  );
}
