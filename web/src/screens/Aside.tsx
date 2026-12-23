// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type Evolution, type Generation, type Individual, api } from '../api';
import { FAULTS, type Fault } from '../drawing/checks';
import { membrane, outline } from '../membrane';
import { Link, Picture, Trouble, useWork } from '../pieces';
import type { Place } from '../place';
import { useWords } from '../words';

const WIDTH = 118;

/** The images a check kept out of the pool. Good ones there was no room for are not among them. */
export const setAside = (g: Generation): Individual[] => g.images.filter((i) => i.shown === null && FAULTS.includes(i.fault as Fault));

type Props = {
  e: Evolution;
  photo: string | null;
  ratio: number;
  onPutBack: (g: Generation) => void;
  onChecks: (off: string[]) => void;
  back: Place;
};

/** What was set aside and why. Any image can be put back, and any check switched off for this evolution. */
export function Aside({ e, photo, ratio, onPutBack, onChecks, back }: Props) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const away = setAside(e.generation);
  const rows = FAULTS.map((fault) => ({ fault, off: e.checks_off.includes(fault), images: away.filter((i) => i.fault === fault) }));

  const turn = (fault: Fault, off: boolean): void =>
    void work(async () => {
      const checks = off ? e.checks_off.filter((c) => c !== fault) : [...e.checks_off, fault];
      await api.change(e.id, { checks_off: checks });
      onChecks(checks);
    });

  return (
    <main className="aside">
      <div className="title">
        <h2>{t.setAside}</h2>
        <Link className="quiet" to={back}>
          {t.backToPool}
        </Link>
      </div>
      <Trouble with={trouble} />
      {rows
        // a check that is off stays in sight, or it could never be switched on again
        .filter((r) => r.off || r.images.length)
        .map(({ fault, off, images }) => (
          <section key={fault} className={off ? 'off' : ''} aria-label={t.checks[fault]}>
            <div>
              <h3>{t.checks[fault]}</h3>
              <button role="switch" aria-checked={!off} aria-label={`${t.checks[fault]}: ${t.setAside}`} disabled={busy} onClick={() => turn(fault, off)}>
                <i />
                <span>{off ? t.letIn : t.setAside}</span>
              </button>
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
                  <Picture tree={i.tree} width={WIDTH} height={WIDTH / ratio} photo={photo} />
                  <span>{t.putBackShort}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
    </main>
  );
}
