// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { type People as All, api } from '../api';
import { SureButton, Switch, Trouble, useWork } from '../pieces';
import { invitationLink, newPasswordLink } from '../place';
import { useWords } from '../words';

const MORE = 10; // places added at a time

/** Who may come in. The admin sees names and addresses, and nothing that anyone made. */
export function People() {
  const t = useWords();
  const [all, setAll] = useState<All | null>(null);
  const [name, setName] = useState('');
  const [link, setLink] = useState<{ to: string; lost?: string } | null>(null); // an invitation, or for who lost their password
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

  const show = (to: string, lost?: string): void => {
    setLink({ to, lost });
    setCopied(false);
  };
  const letChoose = (id: string, who: string): void =>
    change(async () => {
      show(newPasswordLink((await api.newPassword(id)).code), who);
      scrollTo({ top: 0, behavior: 'smooth' });
    });
  const make = (e: FormEvent): void => {
    e.preventDefault();
    if (!name.trim()) return field.current!.focus();
    change(async () => {
      show(invitationLink((await api.invite(name)).code));
      setName('');
    });
  };
  const copy = (): void =>
    void work(async () => {
      await navigator.clipboard.writeText(link!.to);
      setCopied(true);
    });

  const you = all?.members.filter((m) => m.you) ?? [];
  const others = all?.members.filter((m) => !m.you) ?? [];
  return (
    <main className="people">
      <h2>{t.people}</h2>
      {all && (
        <div className="beta">
          <Switch on={all.beta.on} says={t.beta} disabled={busy} onTurn={() => change(() => api.changeBeta({ on: !all.beta.on }))} />
          <p>
            {all.beta.on ? (
              <>
                <b>{t.placesLeft(all.beta.left)}</b> {t.placesOf(all.beta.places)}
              </>
            ) : (
              t.invitedOnly
            )}
          </p>
          {all.beta.on && (
            <button className="quiet" disabled={busy} onClick={() => change(() => api.changeBeta({ places: all.beta.places + MORE }))}>
              {t.morePlaces(MORE)}
            </button>
          )}
          <p className="spent">{t.spent(all.spent, all.limit)}</p>
        </div>
      )}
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
          <output>{link.to}</output>
          <button className="quiet" onClick={copy}>
            {copied ? t.copied : t.copy}
          </button>
          <p>{link.lost ? t.newPasswordOnce(link.lost) : t.onceOnly}</p>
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
            <button className="quiet" disabled={busy} onClick={() => letChoose(m.id, m.name || m.email)}>
              {t.newPassword}
            </button>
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
