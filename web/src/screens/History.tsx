// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What one member does, visit by visit, for whoever looks after the people: only of those who let it be seen.
import { useEffect, useState } from 'react';
import { type Deed, type History as Found, type Visit, type Why, api } from '../api';
import { lines, strip } from '../history';
import { Still } from '../journey/Organism';
import { Trouble, useWork } from '../pieces';
import { type Words, useWords } from '../words';
import { Sides } from './People';

export function History({ of }: { of: string }) {
  const t = useWords();
  const say = t.history;
  const [found, setFound] = useState<Found | null>(null);
  const { trouble, work } = useWork();
  useEffect(() => void work(async () => setFound(await api.history(of))), [of]); // eslint-disable-line
  const days = found && strip(found.visits);
  const most = Math.max(1, ...(days ?? []).map((d) => d.many));
  const name = found && (found.name || found.email);
  return (
    <>
      <Sides at="people" />
      <main className="history">
        <Trouble with={trouble} />
        {found && days && name && (
          <>
            <h2>{name}</h2>
            <p>{say.who(found.email, found.joined, found.followed)}</p>
            <h3>{say.each(name)}</h3>
            <div className="strip" role="img" aria-label={days.filter((d) => d.many).map((d) => say.things(d.day.toISOString(), d.many)).join(', ') || say.none}>
              {days.map(({ day, many }) => (
                <i key={day.getTime()} title={many ? say.things(day.toISOString(), many) : undefined} style={many ? { height: `${Math.max(8, (100 * many) / most)}%` } : undefined} className={many ? 'some' : ''} />
              ))}
            </div>
            <div className="span" aria-hidden="true">
              <span>{t.activity.day(days[0]!.day.toISOString())}</span>
              <span>{t.activity.day(days.at(-1)!.day.toISOString())}</span>
            </div>
            <h3>{say.visits}</h3>
            {found.visits.length ? (
              <ol>
                {found.visits.map((v) => (
                  <Visited key={v.since} visit={v} />
                ))}
              </ol>
            ) : (
              <p>{say.none}</p>
            )}
            <p className="promise">{say.note(name)}</p>
          </>
        )}
      </main>
    </>
  );
}

function Visited({ visit }: { visit: Visit }) {
  const t = useWords();
  const all = lines(visit);
  return (
    <li>
      <div>
        <b>{t.activity.day(visit.since)}</b>
        <small>{t.history.when(visit.since, Math.round((Date.parse(visit.until) - Date.parse(visit.since)) / 60_000))}</small>
      </div>
      <ul>
        {all.map((deeds, k) => {
          const area = deeds[0]!.area;
          const said = deeds.map((d, n) => (n ? lower : String)(told(d, t))).join(', ');
          return (
            <li key={k}>
              {area === 'guide' ? <i aria-hidden="true">?</i> : <Still stage={area} size={34} />}
              <span>{k === all.length - 1 && deeds[0]!.what.startsWith('opened') ? t.history.left(said) : said}</span>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

const lower = (said: string): string => said.charAt(0).toLowerCase() + said.slice(1);
/** One thing in words. Opening a garden says what for. */
function told({ what, many }: Visit['did'][number], t: Words): string {
  if (what === 'joined') return t.history.joined();
  if (what.startsWith('joined ')) return t.history.joined(lower(t.activity.whys[what.slice(7) as Why]));
  return t.history.did[what as Deed](many);
}
