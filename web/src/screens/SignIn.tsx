// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, useState } from 'react';
import { type Picture as Img, type Refusal, api } from '../api';
import { Picture, Trouble, useMe, useSize, useWork } from '../pieces';
import { useWords } from '../words';

/** Open a garden, or come back to it, beside the image that is to be kept. While Imogene is closed to strangers, one can
 * only come back, and is told what was wrong with the invitation, if anything was. */
export function SignIn({ beside, photos, onDone, closed, refused = null }: { beside: Img; photos: string[]; onDone?: () => void; closed?: boolean; refused?: Refusal | null }) {
  const t = useWords();
  const { setMe } = useMe();
  const [fresh, setFresh] = useState(!closed);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const { busy, trouble, work } = useWork();

  const enter = (e: FormEvent): void => {
    e.preventDefault();
    void work(async () => {
      setMe(await (fresh ? api.openAccount : api.signIn)(email, password));
      onDone?.();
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
        <label>
          {t.email}
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          {t.password}
          <input
            type="password"
            autoComplete={fresh ? 'new-password' : 'current-password'}
            maxLength={200}
            aria-describedby={fresh ? 'least' : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {fresh && <span id="least">{t.least}</span>}
        </label>
        <Trouble with={trouble ?? refused} />
        <button className="go" disabled={busy}>
          {fresh ? t.openGarden : t.signIn}
        </button>
        {!closed && (
          <button type="button" className="quiet" onClick={() => setFresh(!fresh)}>
            {fresh ? t.haveOne : t.haveNone}
          </button>
        )}
      </form>
    </main>
  );
}
