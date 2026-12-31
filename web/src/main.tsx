// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// the letters come from Imogene itself, so that nobody else learns who opens it
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/federo/400.css';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Me, Refusal, api } from './api';
import { Link, MeContext } from './pieces';
import { Path } from './journey/Path';
import { MineProvider } from './journey/mine';
import { go, invitation, usePlace } from './place';
import { WayBack, useHeldPage } from './trail';
import { Album } from './screens/Album';
import { About, Guide, Ideas } from './screens/Guide';
import { Garden } from './screens/Garden';
import { Genes } from './screens/Genes';
import { Home } from './screens/Home';
import { Island } from './screens/Island';
import { Keep } from './screens/Keep';
import { Descent } from './screens/Descent';
import { Menagerie } from './screens/Menagerie';
import { OwnLife } from './screens/OwnLife';
import { NewPassword } from './screens/NewPassword';
import { People } from './screens/People';
import { Playground } from './screens/Playground';
import { Return } from './screens/Return';
import { Pond } from './screens/Pond';
import { Portrait } from './screens/Portrait';
import { Pool } from './screens/Pool';
import { SignIn } from './screens/SignIn';
import { CHANCE, Start } from './screens/Start';
import { YourData } from './screens/YourData';
import { ground } from './studio';
import './style.css';
import './menu/menu.css';
import './journey/journey.css';
import { LANGUAGES, type Language, TONGUES, WordsContext, firstLanguage, rememberLanguage } from './words';

const STRANGER: Me = { email: null, name: '', admitted: true, admin: false, words: false, door: 'closed', contact: '' };
/** What everyone may read, and the way back in after losing a password. */
const FREE = ['about', 'ideas', 'data', 'password'];

/** Open the invitation in the address, if there is one. */
async function arrive(): Promise<{ me: Me; refused: Refusal | null }> {
  const code = invitation(location.search);
  let refused: Refusal | null = null;
  if (code) {
    try {
      const me = await api.accept(code);
      go({ screen: 'home' }, true);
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
  useHeldPage();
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
    <MineProvider me={me} screen={place.screen}>
      <header>
        <WayBack place={place} />
        <h1>
          <Link to={{ screen: 'home' }}>Imogene</Link>
        </h1>
        {me?.admitted && place.screen !== 'home' && <Path place={place} />}
        <div className="ends">
          {me?.admin && place.screen !== 'people' && <Link to={{ screen: 'people' }}>{t.people}</Link>}
          {me?.admitted && !['about', 'guide', 'ideas'].includes(place.screen) && <Link to={{ screen: 'about' }}>{t.guide.link}</Link>}
          {me?.admitted && !me.email && !['garden', 'island', 'life', 'menagerie', 'descent', 'portrait', 'album', 'return'].includes(place.screen) && <Link to={{ screen: 'garden', kept: false }}>{t.signIn}</Link>}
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
      {/* what Imogene is, the ideas behind it and what it keeps are for everyone to read */}
      {me && place.screen === 'about' && <About />}
      {me && place.screen === 'ideas' && <Ideas />}
      {me && place.screen === 'data' && <YourData />}
      {me && place.screen === 'password' && <NewPassword key={place.code} code={place.code} />}
      {me && !me.admitted && !FREE.includes(place.screen) && <SignIn beside={{ tree: CHANCE, formula: '' }} photos={[]} door={me.door} refused={refused} onDone={() => go({ screen: 'home' })} />}
      {me?.admitted && (
        <>
          {place.screen === 'home' && <Home />}
          {place.screen === 'start' && <Start key={String(place.photo)} photo={place.photo} />}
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
          {place.screen === 'people' && <People />}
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
