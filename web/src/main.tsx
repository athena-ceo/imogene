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
import { go, invitation, island, usePlace } from './place';
import { About, Guide, Ideas } from './screens/Guide';
import { Garden } from './screens/Garden';
import { Genes } from './screens/Genes';
import { Island } from './screens/Island';
import { Keep } from './screens/Keep';
import { Descent } from './screens/Descent';
import { Menagerie } from './screens/Menagerie';
import { NewPassword } from './screens/NewPassword';
import { People } from './screens/People';
import { Playground } from './screens/Playground';
import { Pool } from './screens/Pool';
import { SignIn } from './screens/SignIn';
import { CHANCE, Start } from './screens/Start';
import { YourData } from './screens/YourData';
import { ground } from './studio';
import './style.css';
import { LANGUAGES, WordsContext, firstLanguage, rememberLanguage, TONGUES, type Language } from './words';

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
          {me?.admitted && !['about', 'guide', 'ideas'].includes(place.screen) && <Link to={{ screen: 'about' }}>{t.guide.link}</Link>}
          {me?.admitted && !['garden', 'island', 'menagerie', 'descent'].includes(place.screen) && <Link to={{ screen: 'garden', kept: false }}>{t.garden}</Link>}
          {me?.admitted && place.screen !== 'island' && <Link to={island()}>{t.island.title}</Link>}
          {me?.admitted && <Link to={{ screen: 'genes', gene: null }}>{t.genes.title}</Link>}
          {me?.admitted && <Link to={{ screen: 'playground' }}>{t.play.title}</Link>}
          {me?.admitted && place.screen !== 'start' && (
            <Link to={{ screen: 'start' }} aria-label={t.start}>
              <span className="wide">{t.start}</span>
              <span className="narrow">{t.startShort}</span>
            </Link>
          )}
          <div className="tongues" role="group" aria-label={t.language}>
            {(Object.keys(TONGUES) as Language[]).map((l) => (
              <button key={l} lang={l} title={TONGUES[l]} aria-label={TONGUES[l]} aria-pressed={l === language} onClick={() => setLanguage(l)}>
                <span>{l.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </nav>
      </header>
      {!me && <main />}
      {/* what Imogene is, the ideas behind it and what it keeps are for everyone to read */}
      {me && place.screen === 'about' && <About />}
      {me && place.screen === 'ideas' && <Ideas />}
      {me && place.screen === 'data' && <YourData />}
      {me && place.screen === 'password' && <NewPassword key={place.code} code={place.code} />}
      {me && !me.admitted && !FREE.includes(place.screen) && <SignIn beside={{ tree: CHANCE, formula: '' }} photos={[]} door={me.door} refused={refused} onDone={() => go({ screen: 'garden', kept: false })} />}
      {me?.admitted && (
        <>
          {place.screen === 'start' && <Start key={String(place.photo)} photo={place.photo} />}
          {place.screen === 'pool' && <Pool key={place.evolution} {...place} />}
          {place.screen === 'garden' && <Garden kept={place.kept} />}
          {place.screen === 'island' && <Island {...place} />}
          {place.screen === 'menagerie' && <Menagerie {...place} />}
          {place.screen === 'descent' && <Descent creature={place.creature} />}
          {place.screen === 'keep' && <Keep key={place.image} image={place.image} />}
          {place.screen === 'genes' && <Genes gene={place.gene} />}
          {place.screen === 'playground' && <Playground />}
          {place.screen === 'people' && <People />}
          {place.screen === 'guide' && <Guide />}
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
