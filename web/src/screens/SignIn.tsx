// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, useState } from 'react';
import { type Picture as Img, type Refusal, api } from '../api';
import { Link, Picture, Trouble, useMe, useSize, useWork } from '../pieces';
import { useWords } from '../words';

/** Open a garden, or come back to it, beside the image that is to be kept. While Imogene is closed to strangers, one can
 * only come back, and is told what was wrong with the invitation, if anything was. */
export function SignIn({ beside, photos, onDone, closed, refused = null }: { beside: Img; photos: string[]; onDone?: () => void; closed?: boolean; refused?: Refusal | null }) {
  const t = useWords();
  const { setMe } = useMe();
  const [fresh, setFresh] = useState(!closed);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [seen, setSeen] = useState(false);
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const { busy, trouble, work } = useWork();

  const enter = (e: FormEvent): void => {
    e.preventDefault();
    void work(async () => {
      const me = await (fresh ? api.openAccount(name, email, password) : api.signIn(email, password));
      onDone?.();
      setMe(me);
    });
  };

  return (
    <main className="sign">
      <div className="shot" ref={ref}>
        <Picture tree={beside.tree} width={width} height={height} photos={photos} />
      </div>
      {/* the sentences about what is wrong are Imogene's own, in the language of the page */}
      <form onSubmit={enter} noValidate>
        <h2>{closed ? t.closedTitle : fresh ? t.openTitle : t.signInTitle}</h2>
        {closed && !refused && <p>{t.closed}</p>}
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
        <div className="secret">
          <label>
            {t.password}
            <input
              type={seen ? 'text' : 'password'}
              autoComplete={fresh ? 'new-password' : 'current-password'}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={200}
              aria-describedby={fresh ? 'least' : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {fresh && <span id="least">{t.least}</span>}
          </label>
          <Eye open={seen} label={seen ? t.hideTyped : t.showTyped} onClick={() => setSeen(!seen)} />
        </div>
        <Trouble with={trouble ?? refused} />
        <button className="go" disabled={busy}>
          {fresh ? t.openGarden : t.signIn}
        </button>
        {closed && (
          <Link className="quiet" to={{ screen: 'about' }}>
            {t.guide.whatIs}
          </Link>
        )}
        {!closed && (
          <button type="button" className="quiet" onClick={() => setFresh(!fresh)}>
            {fresh ? t.haveOne : t.haveNone}
          </button>
        )}
      </form>
    </main>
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
