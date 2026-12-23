// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Me, Refusal, api } from './api';
import { Link, MeContext } from './pieces';
import { go, invitation, usePlace } from './place';
import { Garden } from './screens/Garden';
import { Keep } from './screens/Keep';
import { People } from './screens/People';
import { Pool } from './screens/Pool';
import { SignIn } from './screens/SignIn';
import { CHANCE, Start } from './screens/Start';
import { ground } from './studio';
import './style.css';
import { LANGUAGES, WordsContext, firstLanguage, rememberLanguage } from './words';

const STRANGER: Me = { email: null, name: '', admitted: true, admin: false };

/** Open the invitation in the address, if there is one. */
async function arrive(): Promise<{ me: Me; refused: Refusal | null }> {
  const code = invitation(location.search);
  let refused: Refusal | null = null;
  if (code) {
    try {
      const me = await api.accept(code);
      go({ screen: 'start' }, true);
      return { me, refused };
    } catch (e) {
      refused = e as Refusal;
    }
  }
  return { me: await api.me(), refused };
}
let arrival: ReturnType<typeof arrive> | undefined;

function App() {
  const place = usePlace();
  const [language, setLanguage] = useState(firstLanguage);
  const t = LANGUAGES[language];
  const [me, setMe] = useState<Me | null>(null);
  const [refused, setRefused] = useState<Refusal | null>(null);
  useEffect(() => {
    arrival ??= arrive();
    arrival.then(
      (a) => (setMe(a.me), setRefused(a.refused)),
      () => setMe(STRANGER), // each screen says that Imogene cannot be reached
    );
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    rememberLanguage(language);
  }, [language]);
  return (
    <WordsContext value={t}>
    <MeContext value={{ me, setMe }}>
      <header>
        <h1>
          <Link to={{ screen: 'start' }}>Imogene</Link>
        </h1>
        <nav>
          {me?.admin && place.screen !== 'people' && <Link to={{ screen: 'people' }}>{t.people}</Link>}
          {me?.admitted && place.screen !== 'garden' && <Link to={{ screen: 'garden', kept: false }}>{t.garden}</Link>}
          {me?.admitted && place.screen !== 'start' && (
            <Link to={{ screen: 'start' }} aria-label={t.start}>
              <span className="wide">{t.start}</span>
              <span className="narrow">{t.startShort}</span>
            </Link>
          )}
          <button lang={language === 'en' ? 'fr' : 'en'} onClick={() => setLanguage(language === 'en' ? 'fr' : 'en')}>
            {t.other}
          </button>
        </nav>
      </header>
      {!me && <main />}
      {me && !me.admitted && <SignIn beside={{ tree: CHANCE, formula: '' }} photos={[]} closed refused={refused} onDone={() => go({ screen: 'garden', kept: false })} />}
      {me?.admitted && (
        <>
          {place.screen === 'start' && <Start />}
          {place.screen === 'pool' && <Pool key={place.evolution} {...place} />}
          {place.screen === 'garden' && <Garden kept={place.kept} />}
          {place.screen === 'keep' && <Keep key={place.image} image={place.image} />}
          {place.screen === 'people' && <People />}
        </>
      )}
    </MeContext>
    </WordsContext>
  );
}

document.documentElement.style.setProperty('--ground', ground());
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
