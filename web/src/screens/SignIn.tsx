// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { type Picture as Img, Refusal, type Why, api } from '../api';
import { wants } from '../guest';
import { useMine } from '../journey/mine';
import { Link, Picture, Trouble, useMe, useSize, useWork } from '../pieces';
import { useWords } from '../words';

/** Open a garden, or come back to it, beside an image: `why` is what someone was about to do. While no new ones are opened,
 * one can only come back. */
export function SignIn({ why, beside, photos, onDone }: { why: Why; beside: Img; photos: string[]; onDone?: () => void }) {
  const t = useWords();
  const { me, setMe } = useMe();
  const grown = !!useMine().journey?.image;
  const closed = me?.door === 'closed';
  const [wanted, setWanted] = useState(true);
  const fresh = wanted && !closed;
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [trap, setTrap] = useState('');
  const [followed, setFollowed] = useState(false);
  const { busy, trouble, work } = useWork();
  useEffect(() => wants(why), [why]);

  const enter = (e: FormEvent): void => {
    e.preventDefault();
    void work(async () => {
      try {
        const next = await (fresh ? api.openAccount(name, email, password, trap, why, followed) : api.signIn(email, password));
        onDone?.();
        setMe(next);
      } catch (wrong) {
        if (wrong instanceof Refusal && wrong.code === 'door_closed') setMe(await api.me()); // it was open a moment ago
        throw wrong;
      }
    });
  };

  return (
    <Beside image={beside} photos={photos}>
      {/* the sentences about what is wrong are Imogene's own, in the language of the page */}
      <form onSubmit={enter} noValidate>
        <h2>{closed ? t.closedTitle : !fresh ? t.signInTitle : why === 'keep' ? t.openTitle : t.openYours}</h2>
        {(closed || grown) && <p className="along">{closed ? t.closed : t.comesAlong}</p>}
        {fresh && (
          <label>
            {t.yourName}
            <input autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        <label>
          {t.email}
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <Secret label={t.password} value={password} onChange={setPassword} fresh={fresh} />
        {fresh && <input className="trap" name="leave-empty" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} />}
        {fresh && (
          <label className="agree">
            <input type="checkbox" checked={followed} onChange={(e) => setFollowed(e.target.checked)} aria-describedby="agree" />
            <span>{t.follow.ask}</span>
            <small id="agree">{t.follow.how}</small>
          </label>
        )}
        {fresh && (
          <p className="small">
            {t.dataShort} <Link to={{ screen: 'data' }}>{t.data.title}</Link>
          </p>
        )}
        {!fresh && me?.contact && (
          <p className="small">
            {t.lostPassword} <a href={`mailto:${me.contact}`}>{me.contact}</a>
          </p>
        )}
        <Trouble with={trouble} />
        <button className="go" disabled={busy}>
          {fresh ? t.openGarden : t.signIn}
        </button>
        {!closed && (
          <button type="button" className="quiet" onClick={() => setWanted(!wanted)}>
            {fresh ? t.haveOne : t.haveNone}
          </button>
        )}
      </form>
    </Beside>
  );
}

/** Something to fill in, beside an image. */
export function Beside({ image, photos, children }: { image: Img; photos: string[]; children: ReactNode }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  return (
    <main className="sign">
      <div className="shot" ref={ref}>
        <Picture tree={image.tree} width={width} height={height} photos={photos} />
      </div>
      {children}
    </main>
  );
}

/** A password, which can be looked at while it is typed. A `fresh` one is being chosen. */
export function Secret({ label, value, onChange, fresh }: { label: string; value: string; onChange: (typed: string) => void; fresh?: boolean }) {
  const t = useWords();
  const [seen, setSeen] = useState(false);
  return (
    <div className="secret">
      <label>
        {label}
        <input
          type={seen ? 'text' : 'password'}
          autoComplete={fresh ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={200}
          aria-describedby={fresh ? 'least' : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {fresh && <span id="least">{t.least}</span>}
      </label>
      <Eye open={seen} label={seen ? t.hideTyped : t.showTyped} onClick={() => setSeen(!seen)} />
    </div>
  );
}

/** An eye that opens to show what is typed, and sleeps the rest of the time. */
function Eye({ open, label, onClick }: { open: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" className={open ? 'eye open' : 'eye'} aria-label={label} title={label} onClick={onClick}>
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <g className="awake">
          <path d="M3 16C8 8 24 8 29 16C24 24 8 24 3 16Z" />
          <circle cx="16" cy="16" r="4.6" />
          <circle className="glint" cx="17.7" cy="14.3" r="1.4" />
        </g>
        <path className="asleep" d="M3 15C8 22 24 22 29 15M8 19.5L6 23M16 20.5V24.5M24 19.5L26 23" />
      </svg>
    </button>
  );
}
