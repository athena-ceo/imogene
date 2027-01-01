// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// the letters come from Imogene itself, so that nobody else learns who opens it
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/federo/400.css';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Me, api } from './api';
import { Link, MeContext } from './pieces';
import { Help } from './Help';
import { follows, opens } from './history';
import { Path } from './journey/Path';
import { MineProvider } from './journey/mine';
import { usePlace } from './place';
import { WayBack, useHeldPage } from './trail';
import { Album } from './screens/Album';
import { About, Guide, Ideas } from './screens/Guide';
import { Garden } from './screens/Garden';
import { Genes } from './screens/Genes';
import { History } from './screens/History';
import { Home } from './screens/Home';
import { Island } from './screens/Island';
import { Keep } from './screens/Keep';
import { Descent } from './screens/Descent';
import { Menagerie } from './screens/Menagerie';
import { OwnLife } from './screens/OwnLife';
import { NewPassword } from './screens/NewPassword';
import { Activity } from './screens/Activity';
import { People } from './screens/People';
import { Playground } from './screens/Playground';
import { Return } from './screens/Return';
import { Pond } from './screens/Pond';
import { Portrait } from './screens/Portrait';
import { Pool } from './screens/Pool';
import { Start } from './screens/Start';
import { YourData } from './screens/YourData';
import { ground } from './studio';
import './style.css';
import './menu/menu.css';
import './journey/journey.css';
import { LANGUAGES, type Language, TONGUES, WordsContext, firstLanguage, rememberLanguage } from './words';

const STRANGER: Me = { email: null, name: '', admin: false, followed: false, words: false, door: 'closed', contact: '' };
let arrival: Promise<Me> | undefined; // asked once, as it counts a visit

function App() {
  const place = usePlace();
  useHeldPage();
  const [language, setLanguage] = useState(firstLanguage);
  const t = LANGUAGES[language];
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    arrival ??= api.me();
    arrival.then(setMe, () => setMe(STRANGER)); // each screen says that Imogene cannot be reached
  }, []);
  useEffect(() => follows(!!me?.followed), [me?.followed]);
  useEffect(() => opens(place), [place, me?.followed]);
  useEffect(() => {
    document.documentElement.lang = language;
    rememberLanguage(language);
  }, [language]);
  return (
    <WordsContext value={t}>
    <MeContext value={{ me, setMe }}>
    <MineProvider me={me} screen={place.screen}>
      <header>
        <WayBack place={place} />
        <h1>
          <Link to={{ screen: 'home' }}>Imogene</Link>
        </h1>
        {me && place.screen !== 'home' && <Path place={place} />}
        <div className="ends">
          {me?.admin && place.screen !== 'people' && <Link to={{ screen: 'people' }}>{t.people}</Link>}
          {me && <Help key={place.screen} screen={place.screen} />}
          {me && !me.email && !['garden', 'island', 'life', 'menagerie', 'descent', 'portrait', 'album', 'return'].includes(place.screen) && <Link to={{ screen: 'garden', kept: false }}>{t.signIn}</Link>}
          <div className="tongues" role="group" aria-label={t.language}>
            {(Object.keys(TONGUES) as Language[]).map((l) => (
              <button key={l} lang={l} title={TONGUES[l]} aria-label={TONGUES[l]} aria-pressed={l === language} onClick={() => setLanguage(l)}>
                <span>{l.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </div>
      </header>
      {!me && <main />}
      {me && (
        <>
          {place.screen === 'home' && <Home />}
          {place.screen === 'about' && <About />}
          {place.screen === 'ideas' && <Ideas />}
          {place.screen === 'data' && <YourData />}
          {place.screen === 'password' && <NewPassword key={place.code} code={place.code} />}
          {place.screen === 'start' && <Start key={String(place.from)} from={place.from} />}
          {place.screen === 'pool' && <Pool key={place.evolution} {...place} />}
          {place.screen === 'garden' && <Garden kept={place.kept} />}
          {place.screen === 'island' && <Island {...place} />}
          {place.screen === 'life' && <OwnLife {...place} />}
          {place.screen === 'return' && <Return key={place.image} image={place.image} young={place.young} />}
          {place.screen === 'menagerie' && <Menagerie {...place} />}
          {place.screen === 'descent' && <Descent creature={place.creature} />}
          {place.screen === 'portrait' && <Portrait key={place.creature} creature={place.creature} alone={place.alone} />}
          {place.screen === 'album' && <Album open={place.portrait} />}
          {place.screen === 'keep' && <Keep key={place.image} image={place.image} />}
          {place.screen === 'genes' && <Genes gene={place.gene} />}
          {place.screen === 'pond' && <Pond symbiont={place.symbiont} />}
          {place.screen === 'playground' && <Playground />}
          {place.screen === 'people' && (place.activity ? <Activity /> : place.of ? <History of={place.of} /> : <People />)}
          {place.screen === 'guide' && <Guide />}
        </>
      )}
    </MineProvider>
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
