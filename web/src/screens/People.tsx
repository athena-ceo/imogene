// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { type Invited, type Member, api } from '../api';
import { SureButton, Trouble, useWork } from '../pieces';
import { invitationLink } from '../place';
import { useWords } from '../words';

/** Who may come in. The admin sees names and addresses, and nothing that anyone made. */
export function People() {
  const t = useWords();
  const [all, setAll] = useState<{ members: Member[]; invited: Invited[] } | null>(null);
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const { busy, trouble, work } = useWork();

  const change = (what?: () => Promise<unknown>): void =>
    void work(async () => {
      try {
        await what?.();
      } finally {
        setAll(await api.people());
      }
    });
  useEffect(() => change(), []);

  const make = (e: FormEvent): void => {
    e.preventDefault();
    if (!name.trim()) return field.current!.focus();
    change(async () => {
      setLink(invitationLink((await api.invite(name)).code));
      setCopied(false);
      setName('');
    });
  };
  const copy = (): void =>
    void work(async () => {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    });

  const you = all?.members.filter((m) => m.you) ?? [];
  const others = all?.members.filter((m) => !m.you) ?? [];
  return (
    <main className="people">
      <h2>{t.people}</h2>
      <form className="invite" onSubmit={make}>
        <label>
          {t.whoFor}
          <input ref={field} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="go" disabled={busy}>
          {t.makeLink}
        </button>
      </form>
      {link && (
        <div className="link">
          <output>{link}</output>
          <button className="quiet" onClick={copy}>
            {copied ? t.copied : t.copy}
          </button>
          <p>{t.onceOnly}</p>
        </div>
      )}
      <Trouble with={trouble} />
      <ul>
        {you.map((m) => (
          <Row key={m.id} state="in" name={m.name || m.email} about={t.you} />
        ))}
        {all?.invited.map((i) => (
          <Row key={i.id} state="" name={i.name} about={i.came ? t.cameIn : t.invitedOn(i.created)}>
            {i.came ? (
              <SureButton label={t.withdraw} sure={t.withdrawSure} disabled={busy} onSure={() => change(() => api.withdraw(i.id))} />
            ) : (
              <button className="quiet" disabled={busy} onClick={() => change(() => api.withdraw(i.id))}>
                {t.withdraw}
              </button>
            )}
          </Row>
        ))}
        {others.map((m) => (
          <Row key={m.id} state={m.suspended ? 'out' : 'in'} name={m.name || m.email} about={[m.name && m.email, m.suspended ? t.suspended : t.joined(m.joined)].filter(Boolean).join(', ')}>
            <button className="quiet" disabled={busy} onClick={() => change(() => api.suspend(m.id, !m.suspended))}>
              {m.suspended ? t.letBack : t.suspend}
            </button>
            <SureButton label={t.remove} sure={t.removePersonSure} disabled={busy} onSure={() => change(() => api.removePerson(m.id))} />
          </Row>
        ))}
      </ul>
    </main>
  );
}

function Row({ state, name, about, children }: { state: string; name: string; about: string; children?: ReactNode }) {
  return (
    <li className={`person ${state}`} aria-label={name}>
      <i aria-hidden="true" />
      <b>{name}</b>
      <p>{about}</p>
      <div>{children}</div>
    </li>
  );
}
