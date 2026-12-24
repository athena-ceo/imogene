// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, type ReactNode, useState } from 'react';
import { type Door, type Picture as Img, type Refusal, api } from '../api';
import { Link, Picture, Trouble, useMe, useSize, useWork } from '../pieces';
import { useWords } from '../words';

/** Open a garden, or come back to it, beside the image that is to be kept. A stranger is met at the `door`: while it is
 * not open one can only come back. They are told what was wrong with their invitation, if anything was. */
export function SignIn({ beside, photos, onDone, door, refused = null }: { beside: Img; photos: string[]; onDone?: () => void; door?: Door; refused?: Refusal | null }) {
  const t = useWords();
  const { me, setMe } = useMe();
  const closed = door === 'full' || door === 'closed';
  const [wanted, setWanted] = useState(true);
  const fresh = wanted && !closed;
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [trap, setTrap] = useState('');
  const { busy, trouble, work } = useWork();

  const enter = (e: FormEvent): void => {
    e.preventDefault();
    void work(async () => {
      try {
        const next = await (fresh ? api.openAccount(name, email, password, trap) : api.signIn(email, password));
        onDone?.();
        setMe(next);
      } catch (wrong) {
        // someone else took the last place meanwhile
        if (door && fresh) setMe(await api.me());
        throw wrong;
      }
    });
  };

  return (
    <Beside image={beside} photos={photos}>
      {/* the sentences about what is wrong are Imogene's own, in the language of the page */}
      <form onSubmit={enter} noValidate>
        <h2>{door === 'full' ? t.fullTitle : closed ? t.closedTitle : !fresh ? t.signInTitle : door ? t.openYours : t.openTitle}</h2>
        {closed && !refused && <p>{door === 'full' ? t.full : t.closed}</p>}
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
          <p className="small">
            {t.dataShort} <Link to={{ screen: 'data' }}>{t.data.title}</Link>
          </p>
        )}
        {!fresh && me?.contact && (
          <p className="small">
            {t.lostPassword} <a href={`mailto:${me.contact}`}>{me.contact}</a>
          </p>
        )}
        <Trouble with={trouble ?? refused} />
        <button className="go" disabled={busy}>
          {fresh ? t.openGarden : t.signIn}
        </button>
        {!closed && (
          <button type="button" className="quiet" onClick={() => setWanted(!wanted)}>
            {fresh ? t.haveOne : t.haveNone}
          </button>
        )}
        {door && (
          <Link className="quiet" to={{ screen: 'about' }}>
            {t.guide.whatIs}
          </Link>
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
