// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, useState } from 'react';
import { type Evolution, type Generation, type Individual, api } from '../api';
import { FAULTS, type Fault } from '../drawing/checks';
import type { Criterion } from '../drawing/wishes';
import { membrane, outline } from '../membrane';
import { Link, Picture, Saying, Trouble, useWork } from '../pieces';
import type { Place } from '../place';
import { useWords } from '../words';

const WIDTH = 118;

const NOT = 'not:'; // before what an image is instead of what the person looks for

/** The images kept out of the pool, by a check or for not being what is looked for. Good ones there was no room for are not among them. */
export const setAside = (g: Generation): Individual[] =>
  g.images.filter((i) => i.shown === null && (FAULTS.includes(i.fault as Fault) || i.fault?.startsWith(NOT)));

/** Whether something is looked for that cannot be measured. */
export const needsEye = (e: Evolution): boolean => e.criteria.some((c) => !c.measure);

type Props = {
  e: Evolution;
  photos: string[];
  ratio: number;
  words: boolean; // whether what one looks for can be said in words
  onPutBack: (g: Generation) => void;
  onChange: (c: Partial<Evolution>) => void;
  back: Place;
};

/** What the person looks for, and what was set aside and why. Any image can be put back, and any check switched off for
 * this evolution. */
export function Aside({ e, photos, ratio, words, onPutBack, onChange, back }: Props) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const away = setAside(e.generation);
  const rows = [
    ...[...new Set(away.map((i) => i.fault!).filter((f) => f.startsWith(NOT)))].map((f) => ({ fault: f, name: f.slice(NOT.length), check: false, off: false })),
    ...FAULTS.map((f) => ({ fault: f as string, name: t.checks[f], check: true, off: e.checks_off.includes(f) })),
  ].map((r) => ({ ...r, images: away.filter((i) => i.fault === r.fault) }));

  const turn = (fault: string, off: boolean): void =>
    void work(async () => {
      const checks_off = off ? e.checks_off.filter((c) => c !== fault) : [...e.checks_off, fault];
      await api.change(e.id, { checks_off });
      onChange({ checks_off });
    });

  const title = (
    <Link className="quiet" to={back}>
      {t.backToPool}
    </Link>
  );
  // a check that is off stays in sight, or it could never be switched on again
  const seen = rows.filter((r) => r.off || r.images.length);
  return (
    <main className="aside">
      {words && (
        <>
          <div className="title">
            <h2>{t.lookFor}</h2>
            {title}
          </div>
          <LookFor e={e} onChange={onChange} />
        </>
      )}
      {(!words || seen.length > 0) && (
        <div className="title">
          <h2>{t.setAside}</h2>
          {!words && title}
        </div>
      )}
      <Trouble with={trouble} />
      {seen.map(({ fault, name, check, off, images }) => (
        <section key={fault} className={off ? 'off' : ''} aria-label={name}>
          <div>
            <h3>{name}</h3>
            {check && <Switch on={!off} label={`${name}: ${t.setAside}`} disabled={busy} onTurn={() => turn(fault, off)} says={off ? t.letIn : t.setAside} />}
          </div>
          <div className="row">
            {images.map((i, n) => (
              <button
                key={i.id}
                aria-label={t.putBack(n + 1)}
                disabled={busy}
                style={{ width: WIDTH, height: WIDTH / ratio, borderRadius: outline(membrane(i.id)) }}
                onClick={() => void work(async () => onPutBack(await api.putBack(i.id)))}
              >
                <Picture tree={i.tree} width={WIDTH} height={WIDTH / ratio} photos={photos} />
                <span>{t.putBackShort}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

function Switch({ on, label, says, disabled, onTurn }: { on: boolean; label?: string; says: string; disabled: boolean; onTurn: () => void }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onTurn}>
      <i />
      <span>{says}</span>
    </button>
  );
}

/** What the person looks for, in their words, and how it was understood, for them to correct. */
function LookFor({ e, onChange }: { e: Evolution; onChange: (c: Partial<Evolution>) => void }) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [said, setSaid] = useState(e.look_for);
  const understood = said.trim() === e.look_for;

  const read = (x: FormEvent): void => {
    x.preventDefault();
    if (!busy && !understood) void work(async () => onChange(await api.lookFor(e.id, said)));
  };
  const change = (c: Partial<Pick<Evolution, 'criteria' | 'photo_seen'>>): void =>
    void work(async () => {
      await api.change(e.id, c);
      onChange(c);
    });
  const always = (which: Criterion, always: boolean): void => change({ criteria: e.criteria.map((c) => (c === which ? { ...c, always } : c)) });

  return (
    <div className="wish">
      <form className="saying" onSubmit={read}>
        <Saying label={t.lookFor} example={t.lookForExample} value={said} onChange={setSaid} />
        {!understood && (
          <button className="quiet" disabled={busy}>
            {t.lookForThis}
          </button>
        )}
      </form>
      <Trouble with={trouble} />
      {e.criteria.length > 0 && (
        <>
          <ul className="wishes">
            {e.criteria.map((c) => (
              <li key={c.name} aria-label={c.name}>
                <b>{c.name}</b>
                <button aria-pressed={!c.always} disabled={busy} onClick={() => always(c, false)}>
                  {t.prefer}
                </button>
                <button aria-pressed={c.always} disabled={busy} onClick={() => always(c, true)}>
                  {t.always}
                </button>
                <button aria-label={`${t.remove}: ${c.name}`} disabled={busy} onClick={() => change({ criteria: e.criteria.filter((x) => x !== c) })}>
                  {t.remove}
                </button>
              </li>
            ))}
          </ul>
          {e.photos[0] && needsEye(e) && (
            <div className="seen">
              <p>{t.photoSeen(e.criteria.filter((c) => !c.measure).map((c) => c.name))}</p>
              <Switch on={e.photo_seen} says={t.photoSeenYes} disabled={busy} onTurn={() => change({ photo_seen: !e.photo_seen })} />
            </div>
          )}
          <p>{t.fromNext}</p>
        </>
      )}
    </div>
  );
}
