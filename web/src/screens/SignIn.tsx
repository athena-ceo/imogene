// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, useState } from 'react';
import { type Picture as Img, api } from '../api';
import { Picture, Trouble, useMe, useSize, useWork } from '../pieces';
import { useWords } from '../words';

/** Open a garden, or come back to it, beside the image that is to be kept. */
export function SignIn({ beside, photo, onDone }: { beside: Img; photo: string | null; onDone?: () => void }) {
  const t = useWords();
  const { setMe } = useMe();
  const [fresh, setFresh] = useState(true);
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
        <Picture tree={beside.tree} width={width} height={height} photo={photo} />
      </div>
      {/* the sentences about what is wrong are Imogene's own, in the language of the page */}
      <form onSubmit={enter} noValidate>
        <h2>{fresh ? t.openTitle : t.signInTitle}</h2>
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
        <Trouble with={trouble} />
        <button className="go" disabled={busy}>
          {fresh ? t.openGarden : t.signIn}
        </button>
        <button type="button" className="quiet" onClick={() => setFresh(!fresh)}>
          {fresh ? t.haveOne : t.haveNone}
        </button>
      </form>
    </main>
  );
}
