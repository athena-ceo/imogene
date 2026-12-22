// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Link } from './pieces';
import { usePlace } from './place';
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
  useEffect(() => {
    document.documentElement.lang = language;
    rememberLanguage(language);
  }, [language]);
  return (
    <WordsContext value={t}>
      <header>
        <h1>
          <Link to={{ screen: 'start' }}>Imogene</Link>
        </h1>
        <nav>
          {place.screen !== 'start' && <Link to={{ screen: 'start' }}>{t.start}</Link>}
          <button lang={language === 'en' ? 'fr' : 'en'} onClick={() => setLanguage(language === 'en' ? 'fr' : 'en')}>
            {t.other}
          </button>
        </nav>
      </header>
      {place.screen === 'start' && <Start />}
      {place.screen === 'pool' && <Pool key={place.evolution} {...place} />}
      {place.screen === 'keep' && <Keep key={place.image} image={place.image} />}
    </WordsContext>
  );
}

document.documentElement.style.setProperty('--ground', ground());
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
