// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { Fragment, useEffect } from 'react';
import { useMe } from '../pieces';
import { useWords } from '../words';

/** What is kept about people, who sees it, and how to have it erased: for everyone to read. */
export function YourData() {
  const t = useWords();
  const { me } = useMe();
  useEffect(() => void scrollTo(0, 0), []);
  return (
    <main className="terms">
      <h2>{t.data.title}</h2>
      <p>{t.data.who}</p>
      {t.data.parts.map(([title, text]) => (
        <Fragment key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
        </Fragment>
      ))}
      {me?.contact && (
        <>
          <h3>{t.data.question}</h3>
          <p>
            {t.writeTo} <a href={`mailto:${me.contact}`}>{me.contact}</a>
          </p>
        </>
      )}
    </main>
  );
}
