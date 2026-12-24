// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { type Belongings, api } from '../api';
import { Trouble, useMe, useWork } from '../pieces';
import { go } from '../place';
import { useWords } from '../words';
import { Secret } from './SignIn';

/** Leave for good, after seeing what goes. It asks for the password, since nothing brings any of it back. */
export function Leave({ onStay }: { onStay: () => void }) {
  const t = useWords();
  const { setMe } = useMe();
  const dialog = useRef<HTMLDialogElement>(null);
  const [all, setAll] = useState<Belongings | null>(null);
  const [password, setPassword] = useState('');
  const { busy, trouble, work } = useWork();
  useEffect(() => {
    dialog.current!.showModal();
    void work(async () => setAll(await api.belongings()));
  }, []);
  const leave = (e: FormEvent): void => {
    e.preventDefault();
    void work(async () => {
      await api.leave(password);
      setMe(await api.me());
      go({ screen: 'start' });
    });
  };
  return (
    <dialog className="goodbye" ref={dialog} aria-labelledby="goodbye" onClose={onStay}>
      <form onSubmit={leave} noValidate>
        <h2 id="goodbye">{t.leaveTitle}</h2>
        <p>{all && t.leaveWith(all)}</p>
        <Secret label={t.password} value={password} onChange={setPassword} />
        <Trouble with={trouble} />
        <div className="both">
          <button className="go" disabled={busy || !all}>
            {t.leaveNow}
          </button>
          <button type="button" className="quiet" onClick={() => dialog.current!.close()}>
            {t.stay}
          </button>
        </div>
      </form>
    </dialog>
  );
}
