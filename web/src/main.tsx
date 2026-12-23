// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Me, api } from './api';
import { Link, MeContext } from './pieces';
import { usePlace } from './place';
import { Garden } from './screens/Garden';
import { Keep } from './screens/Keep';
import { Pool } from './screens/Pool';
import { Start } from './screens/Start';
import { ground } from './studio';
import './style.css';
import { LANGUAGES, WordsContext, firstLanguage, rememberLanguage } from './words';

function App() {
  const place = usePlace();
  const [language, setLanguage] = useState(firstLanguage);
  const t = LANGUAGES[language];
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => void api.me().then(setMe, () => setMe({ email: null })), []);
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
          {place.screen !== 'garden' && <Link to={{ screen: 'garden', kept: false }}>{t.garden}</Link>}
          {place.screen !== 'start' && (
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
      {place.screen === 'start' && <Start />}
      {place.screen === 'pool' && <Pool key={place.evolution} {...place} />}
      {place.screen === 'garden' && <Garden kept={place.kept} />}
      {place.screen === 'keep' && <Keep key={place.image} image={place.image} />}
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
