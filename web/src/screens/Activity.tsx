// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How Imogene is used, for whoever looks after it: totals, in which nobody is named.
import { type CSSProperties, type PointerEvent, useEffect, useState } from 'react';
import { type Activity as Found, api } from '../api';
import { Trouble, useSize, useWork } from '../pieces';
import { useLeftHere } from '../trail';
import { useWords } from '../words';
import { Sides } from './People';

const RANGES = { week: 7, month: 30, all: null } as const;
type Range = keyof typeof RANGES;
type Who = 'guests' | 'members';

export function Activity() {
  const t = useWords();
  const say = t.activity;
  const [range, setRange] = useLeftHere<Range>('range', 'month');
  const [found, setFound] = useState<Found | null>(null);
  const { trouble, work } = useWork();
  useEffect(() => {
    let gone = false;
    void work(async () => {
      const now = await api.activity(RANGES[range]);
      if (!gone) setFound(now);
    });
    return () => void (gone = true);
  }, [range]); // eslint-disable-line
  return (
    <>
      <Sides at="activity" />
      <main className="activity">
        <div className="characters" role="group">
          {(Object.keys(RANGES) as Range[]).map((r) => (
            <button key={r} aria-pressed={r === range} onClick={() => setRange(r)}>
              {say.ranges[r]}
            </button>
          ))}
        </div>
        <Trouble with={trouble} />
        {found && (
          <div className="charts">
            <Bars title={say.far} of={found.steps} names={say.steps} who="guests">
              <p>{say.back(found.back)}</p>
            </Bars>
            <section aria-label={say.each}>
              <h3>{say.each}</h3>
              <Days days={found.days} />
              <p>
                {t.spent(found.spent, found.limit)} {say.holds(found.guests, found.size)}
              </p>
            </section>
            <Bars
              title={say.why}
              of={Object.fromEntries(found.reasons.map((r) => [r.why, r.asked])) as Record<keyof typeof say.whys, number>}
              names={say.whys}
              who="guests"
              beside={{ heads: [say.asked, say.joined], of: Object.fromEntries(found.reasons.map((r) => [r.why, r.joined])) as Record<keyof typeof say.whys, number> }}
            />
            <Bars title={say.make} of={found.made} names={say.made} who="members">
              <p>{say.of(found.members)}</p>
            </Bars>
          </div>
        )}
      </main>
    </>
  );
}

type BarsProps<K extends string> = { title: string; of: Record<K, number>; names: Record<K, string>; who: Who; beside?: { heads: [string, string]; of: Record<K, number> }; children?: React.ReactNode };
/** A bar for each thing, with its number, and a second number beside where there is one. */
function Bars<K extends string>({ title, of, names, who, beside, children }: BarsProps<K>) {
  const most = Math.max(1, ...(Object.values(of) as number[]));
  return (
    <section aria-label={title}>
      <h3>{title}</h3>
      <table className={`bars ${who}`}>
        {beside && (
          <thead>
            <tr>
              <td />
              {beside.heads.map((head) => (
                <th key={head} scope="col">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {(Object.keys(names) as K[]).map((k) => (
            <tr key={k}>
              <th scope="row">{names[k]}</th>
              <td>
                <div style={{ '--part': of[k] / most } as CSSProperties}>
                  <i aria-hidden="true" />
                  {of[k]}
                </div>
              </td>
              {beside && <td>{beside.of[k]}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {children}
    </section>
  );
}

const HEIGHT = 200;
const EDGE = { left: 36, right: 92, top: 14, bottom: 28 }; // for the numbers, the names and the dates
const LABEL = 20; // between the names of two lines that end side by side
/** A round step that makes at most four lines. */
export const stepFor = (most: number): number => {
  const ten = 10 ** Math.floor(Math.log10(Math.max(most, 4) / 4));
  return [1, 2, 5, 10].map((n) => n * ten).find((n) => Math.ceil(most / n) <= 4)!;
};

/** How many came each day. The day one points at is read out. */
function Days({ days }: { days: Found['days'] }) {
  const t = useWords();
  const say = t.activity;
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const last = days.length - 1;
  const most = Math.max(1, ...days.flatMap((d) => [d.guests, d.members]));
  const step = stepFor(most);
  const top = Math.ceil(most / step) * step;
  const wide = width - EDGE.left - EDGE.right;
  const x = (k: number): number => EDGE.left + (last ? (k / last) * wide : wide);
  const y = (n: number): number => HEIGHT - EDGE.bottom - (n / top) * (HEIGHT - EDGE.top - EDGE.bottom);
  const end = days[last]!;
  const close = Math.abs(y(end.guests) - y(end.members)) < LABEL;
  const point = (e: PointerEvent): void => setAt(Math.max(0, Math.min(last, Math.round(((e.clientX - ref.current!.getBoundingClientRect().left - EDGE.left) / wide) * last))));
  const seen = at === null ? null : days[Math.min(at, last)]!;
  return (
    <div className="days" ref={ref} onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden="true">
          {Array.from({ length: top / step + 1 }, (_, k) => k * step).map((n) => (
            <g key={n}>
              <path className="level" d={`M${EDGE.left} ${y(n)}H${EDGE.left + wide}`} />
              <text x={0} y={y(n) + 5}>
                {n}
              </text>
            </g>
          ))}
          {seen && <path className="level now" d={`M${x(at!)} ${EDGE.top}V${HEIGHT - EDGE.bottom}`} />}
          {(['guests', 'members'] as const).map((who) => {
            const other = who === 'guests' ? 'members' : 'guests';
            const apart = close ? ((end[who] === end[other] ? who === 'guests' : end[who] > end[other]) ? -LABEL / 2 : LABEL / 2) : 0;
            const middle = close ? (y(end.guests) + y(end.members)) / 2 : y(end[who]);
            return (
              <g key={who} className={who}>
                <path d={`M${days.map((d, k) => `${x(k)} ${y(d[who])}`).join('L')}`} />
                <circle cx={x(at ?? last)} cy={y((seen ?? end)[who])} r={4.5} />
                <text className="name" x={x(last) + 11} y={middle + apart + 5}>
                  {say[who]}
                </text>
              </g>
            );
          })}
          <text x={EDGE.left} y={HEIGHT - 4}>
            {last > 0 && say.day(days[0]!.day)}
          </text>
          <text x={EDGE.left + wide} y={HEIGHT - 4} textAnchor="end">
            {say.day(end.day)}
          </text>
        </svg>
      )}
      <output aria-hidden="true">{seen && `${say.day(seen.day)}: ${say.guests} ${seen.guests}, ${say.members} ${seen.members}`}</output>
      <div className="heard">
        <table>
          <tbody>
            {days.map((d) => (
              <tr key={d.day}>
                <th scope="row">{say.day(d.day)}</th>
                <td>{`${say.guests} ${d.guests}`}</td>
                <td>{`${say.members} ${d.members}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
