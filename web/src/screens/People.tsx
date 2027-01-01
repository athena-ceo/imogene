// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type ReactNode, useEffect, useState } from 'react';
import { type People as All, api } from '../api';
import { Link, SureButton, Switch, Trouble, useWork } from '../pieces';
import { newPasswordLink } from '../place';
import { useWords } from '../words';

/** What only whoever looks after the people sees. */
export function Sides({ at }: { at: 'people' | 'activity' }) {
  const t = useWords();
  return (
    <nav className="tabs">
      <Link to={{ screen: 'people' }} aria-current={at === 'people' ? 'page' : undefined}>
        {t.people}
      </Link>
      <Link to={{ screen: 'people', activity: true }} aria-current={at === 'activity' ? 'page' : undefined}>
        {t.activity.title}
      </Link>
    </nav>
  );
}

/** Who has an account. The admin sees names and addresses, and nothing that anyone made. */
export function People() {
  const t = useWords();
  const [all, setAll] = useState<All | null>(null);
  const [link, setLink] = useState<{ to: string; lost: string } | null>(null); // for who lost their password
  const [copied, setCopied] = useState(false);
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

  const letChoose = (id: string, who: string): void =>
    change(async () => {
      setLink({ to: newPasswordLink((await api.newPassword(id)).code), lost: who });
      setCopied(false);
      scrollTo({ top: 0, behavior: 'smooth' });
    });
  const copy = (): void =>
    void work(async () => {
      await navigator.clipboard.writeText(link!.to);
      setCopied(true);
    });

  const you = all?.members.filter((m) => m.you) ?? [];
  const others = all?.members.filter((m) => !m.you) ?? [];
  return (
    <>
    <Sides at="people" />
    <main className="people">
      {all && (
        <div className="doorway">
          <Switch on={all.open} says={t.newAccounts} disabled={busy} onTurn={() => change(() => api.turnDoor(!all.open))} />
          <p>{all.open ? t.anyoneOpens : t.nobodyOpens}</p>
          <p className="spent">{t.spent(all.spent, all.limit)}</p>
        </div>
      )}
      {link && (
        <div className="link">
          <output>{link.to}</output>
          <button className="quiet" onClick={copy}>
            {copied ? t.copied : t.copy}
          </button>
          <p>{t.newPasswordOnce(link.lost)}</p>
        </div>
      )}
      <Trouble with={trouble} />
      <ul>
        {you.map((m) => (
          <Row key={m.id} state="in" name={m.name || m.email} about={t.you} />
        ))}
        {others.map((m) => (
          <Row key={m.id} state={m.suspended ? 'out' : 'in'} name={m.name || m.email} about={[m.name && m.email, m.suspended ? t.suspended : t.joined(m.joined)].filter(Boolean).join(', ')}>
            {m.followed && (
              <Link className="quiet" to={{ screen: 'people', of: m.id }}>
                {t.history.title}
              </Link>
            )}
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
    </>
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
