// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, useEffect, useState } from 'react';
import { api } from '../api';
import { Trouble, useMe, useWork } from '../pieces';
import { go } from '../place';
import { useWords } from '../words';
import { Beside, Secret } from './SignIn';
import { CHANCE } from './Start';

/** Where the link for a lost password leads. It stays in the address until it is used, so that the page can be opened again. */
export function NewPassword({ code }: { code: string }) {
  const t = useWords();
  const { setMe } = useMe();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, trouble, work } = useWork();
  useEffect(() => void work(async () => setEmail((await api.whose(code)).email)), [code]);
  const choose = (e: FormEvent): void => {
    e.preventDefault();
    void work(async () => {
      const me = await api.choosePassword(code, password);
      setMe(me);
      go({ screen: 'garden', kept: false }, true);
    });
  };
  return (
    <Beside image={{ tree: CHANCE, formula: '' }} photos={[]}>
      <form onSubmit={choose} noValidate>
        <h2>{t.newPasswordTitle}</h2>
        {email && (
          <>
            <p>{t.newPasswordFor(email)}</p>
            <input type="email" autoComplete="username" value={email} readOnly hidden />
            <Secret label={t.newPassword} value={password} onChange={setPassword} fresh />
          </>
        )}
        <Trouble with={trouble} />
        {email && (
          <button className="go" disabled={busy}>
            {t.openGarden}
          </button>
        )}
      </form>
    </Beside>
  );
}
