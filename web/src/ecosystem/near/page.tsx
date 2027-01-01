// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The mock-up of life on the island: the screen of the application with Imogene's own creatures, on an island that nobody
// owns, and nothing is saved.
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/federo/400.css';
import { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import founders from '../../creatures/founders.json';
import { livesIn, genesOf } from '../../creatures/genes';
import type { Founder, Kind } from '../../creatures/home';
import { SKINS } from '../../creatures/wardrobe';
import { type Alive, Life } from '../../screens/Life';
import '../../style.css';
import '../../menu/menu.css';
import { LANGUAGES, type Language, WordsContext, firstLanguage } from '../../words';
import { each } from '../../world/garden';
import { isle, wild } from '../../world/isle';

const land = { seed: Number(new URLSearchParams(location.search).get('seed')) || 3 };
const wardrobe = { all: SKINS.map((s) => ({ ...s, urls: [] })), offered: SKINS.length };
const nothing = { landings: [], pages: [], moments: [], last: null };
const kinds = (founders as unknown as Founder[]).filter((f) => livesIn(f.creature) === 'land').map(({ name, creature }): Kind => {
  const skin = wardrobe.all[creature.skin]!;
  return { key: name, name, genes: genesOf(creature), skin, first: skin, founder: name, parents: [] };
});

// nobody's: what the menu of an animal reads of a garden is empty
const home = { beasts: [], founders: founders as unknown as Founder[], wardrobe, photos: [], beach: { land, worn: each((r) => ({ worn: wild(land)[r] })) } };

function Page() {
  const [language, setLanguage] = useState<Language>(firstLanguage);
  const t = LANGUAGES[language];
  const alive = useMemo((): Alive => ({ seed: land.seed, where: { isle: isle(land), worn: wild(land) }, past: nothing, settlers: [], kinds, wardrobe, home }), []);
  return (
    <WordsContext value={t}>
      <header>
        <h1>{t.life.title}</h1>
        <nav>
          <div className="tongues" role="group">
            {(Object.keys(LANGUAGES) as Language[]).map((l) => (
              <button key={l} lang={l} aria-pressed={l === language} onClick={() => setLanguage(l)}>
                <span>{l.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </nav>
      </header>
      <Life alive={alive} first={null}>
        {null}
      </Life>
    </WordsContext>
  );
}
createRoot(document.getElementById('root')!).render(<Page />);
