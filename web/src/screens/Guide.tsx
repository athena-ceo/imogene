// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What Imogene is, for everyone, and how to use it. Every image is really evolved: `child` was bred from `flower` and `maze`.
// The pictures of `story` were taken in Imogene, where a creature wears that child and an island has its form.
import { type CSSProperties, Fragment, type ReactNode, useEffect, useRef, useState } from 'react';
import { flower } from '../arrange';
import type { Tree } from '../drawing/plan';
import { type Branch, branches } from '../formula';
import { membrane, outline } from '../membrane';
import { Icon } from '../menu/Menu';
import { ACTS } from '../menu/acts';
import { Formula } from '../Explained';
import { type Idea, type Part, type Step, Told, stepsOf } from '../Help';
import { useReturning } from '../trail';
import { Link, Picture, SAMPLE, useMe, useSize } from '../pieces';
import { useWords } from '../words';
import { Contents } from './Contents';
import { Example } from './Mind';
import { Letter } from './Pond';
import family from './family.json';
import { PHOTO } from '../photo';
import ashore from './story/ashore.webp';
import alive from './story/alive.webp';
import described from './story/described.webp';
import dress from './story/dress.webp';
import lineage from './story/family.webp';
import grows from './story/grows.webp';
import hero from './story/hero.webp';
import home from './story/home.webp';
import hunt from './story/hunt.webp';
import land from './story/land.webp';
import meet from './story/meet.webp';
import portrait from './story/portrait.webp';
import reef from './story/reef.webp';
import reshape from './story/reshape.webp';
import round from './story/round.webp';
import rules from './story/rules.webp';
import air from './story/air.webp';
import sea from './story/sea.webp';
import meadow from './story/meadow.webp';
import seabed from './story/seabed.webp';
import settle from './story/settle.webp';
import watch from './story/watch.webp';
import worn from './story/worn.webp';
import young from './story/young.webp';

type Name = keyof typeof family;
/** A flower as the images of a generation make one, in a field of 560 by 400. */
const BLOOM = flower('child', ['maze', 'daisy', 'warm', 'reef', 'cells', 'whorl', 'coral', 'spots', 'carved', 'ten'] satisfies Name[], 0, { width: 560, height: 400, shape: 4 / 3 });
const NONE: string[] = [];
const OWN = [SAMPLE];
const TURNS: Name[] = ['flower', 'eleven', 'warm', 'carved'];
const STORY = { worn, young, land, hunt };

/** One of the family, or the photo, as wide as it is told and room allows. */
function Organism({ name, width, label, className = '', style }: { name: Name | 'photo'; width?: number; label?: string; className?: string; style?: CSSProperties }) {
  const [ref, size] = useSize<HTMLSpanElement>();
  const tree = name === 'photo' ? PHOTO : (family[name].tree as Tree);
  return (
    <span ref={ref} className={`organism ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label} style={{ width, borderRadius: outline(membrane(name)), ...style }}>
      <Picture tree={tree} width={size.width} height={size.height} photos={name === 'photo' ? OWN : NONE} />
    </span>
  );
}

const PAGES = ['about', 'guide', 'ideas'] as const;

/** One of them. A `long` one begins with its contents. */
function Page({ at, opening, long, children }: { at: (typeof PAGES)[number]; opening?: ReactNode; long?: boolean; children: ReactNode }) {
  const page = useRef<HTMLElement>(null);
  const t = useWords();
  const returning = useReturning();
  useEffect(() => {
    if (location.hash && !returning) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []); // eslint-disable-line
  const main = (
    <main className="about" ref={page}>
      {children}
    </main>
  );
  return (
    <>
      <nav className="tabs">
        {PAGES.map((p) => (
          <Link key={p} to={{ screen: p }} aria-current={at === p ? 'page' : undefined}>
            {t.guide.pages[p]}
          </Link>
        ))}
      </nav>
      {opening}
      {long ? (
        <div className="long">
          <Contents page={page} />
          {main}
        </div>
      ) : (
        main
      )}
    </>
  );
}

export function About() {
  const t = useWords();
  const [turn, setTurn] = useState(0);
  const name = TURNS[turn]!;
  return (
    <Page
      at="about"
      opening={
        <div className="opening">
          <img src={hero} alt="" />
          <div>
            <h2>{t.guide.title}</h2>
            {t.guide.lead.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </div>
      }
    >
      <p className="behind">{t.guide.behind}</p>
      {(Object.keys(t.guide.stages) as (keyof typeof t.guide.stages)[]).map((key, i) => {
        const [title, ...text] = t.guide.stages[key];
        return (
          <Fragment key={key}>
            {i > 0 && (
              <svg className="tendril" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true">
                <path d={i % 2 ? 'M740 0C740 80 260 40 260 120' : 'M260 0C260 80 740 40 740 120'} />
              </svg>
            )}
            <section className="stage-of">
              <div>
                <h2>{title}</h2>
                {text.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              {key === 'bred' ? (
                <figure className="kin">
                  <svg viewBox="0 0 520 500" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M112 150C112 230 200 210 240 300M405 160C405 235 310 215 270 300" />
                  </svg>
                  <Organism name="flower" label={t.guide.family[0]} />
                  <Organism name="maze" label={t.guide.family[1]} />
                  <Organism name="child" label={t.guide.family[2]} />
                </figure>
              ) : (
                <img src={STORY[key]} alt={t.guide.seen[key]} loading="lazy" style={{ borderRadius: outline(membrane(key)) }} />
              )}
            </section>
          </Fragment>
        );
      })}
      <div className="genes">
        <Organism key={name} name={name} label={t.guide.turns[turn]} />
        <div>
          <h2>{t.guide.gene}</h2>
          <p>{t.guide.geneText}</p>
          <div className="turns">
            {t.guide.turns.map((label, i) => (
              <button key={label} aria-pressed={i === turn} onClick={() => setTurn(i)}>
                {label}
              </button>
            ))}
          </div>
          <Formula text={family[name].text} unlike={family.flower.text} />
        </div>
      </div>
      <Link className="go" to={{ screen: 'guide' }}>
        {t.guide.pages.guide}
      </Link>
      <p className="small">
        <Link to={{ screen: 'data' }}>{t.data.title}</Link>
      </p>
    </Page>
  );
}

export function Guide() {
  const t = useWords();
  const { me } = useMe();
  const seen = (src: string): ReactNode => <img src={src} alt="" loading="lazy" />;
  const figures = {
    begin: (
      <>
        <Organism name="flower" width={120} />
        <Organism name="photo" width={132} />
        <i>( )</i>
      </>
    ),
    pick: (
      <>
        <Organism name="maze" width={128} className="picked" />
        <Organism name="coral" width={122} />
        <Organism name="flower" width={128} className="picked" />
        <Organism name="daisy" width={118} />
      </>
    ),
    none: (
      <>
        <Organism name="glow" width={116} className="refused" />
        <Organism name="half" width={116} className="refused" />
        <Organism name="ten" width={130} />
        <Organism name="sinuous" width={130} />
      </>
    ),
    closer: (
      <span className="bloom">
        {[...BLOOM].map(([name, s]) => (
          <Organism key={name} name={name as Name} style={{ left: `${(s.x - s.w / 2) / 5.6}%`, top: `${(s.y - s.h / 2) / 4}%`, width: `${s.w / 5.6}%`, borderRadius: outline(membrane(name), s.k) }} />
        ))}
      </span>
    ),
    keep: (
      <>
        <Organism name="ten" className="cut screen" />
        <Organism name="ten" className="cut phone" />
        <Organism name="ten" className="cut square" />
      </>
    ),
    pond: (
      <span className="puddle">
        <Organism name="cells" />
        <Organism name="whorl" />
        <Organism name="reef" />
      </span>
    ),
    menu: (
      <span className="eight">
        {ACTS.map((act) => (
          <span key={act}>
            <Icon of={act} />
            {t.menu.acts[act]}
          </span>
        ))}
      </span>
    ),
    back: (
      <span className="stalk">
        <svg viewBox="0 0 200 250" aria-hidden="true">
          <path d="M100 250C100 226 105 214 105 180C105 140 100 130 100 80" />
        </svg>
        <Organism name="flower" width={54} />
        <Organism name="child" width={128} />
      </span>
    ),
    meet: seen(meet),
    young: seen(young),
    dress: seen(dress),
    family: seen(lineage),
    portrait: seen(portrait),
    ashore: seen(ashore),
    grows: seen(grows),
    reshape: seen(reshape),
    words: seen(described),
    settle: seen(settle),
    watch: seen(watch),
    mind: <Example />,
    reefs: seen(reef),
    home: seen(home),
    round: seen(round),
  } satisfies Record<Step, ReactNode>;
  const parts = Object.keys(t.guide.steps) as Part[];
  return (
    <Page at="guide">
      <nav className="jump">
        {parts.map((part) => (
          <button key={part} onClick={() => document.getElementById(part)!.scrollIntoView({ behavior: 'smooth' })}>
            {t.guide.parts[part]}
          </button>
        ))}
      </nav>
      {parts.map((part) => (
        <section className="part" id={part} key={part}>
          <h2>{t.guide.parts[part]}</h2>
          {stepsOf(part, t, me).map(({ key, title, text }) => (
            <section className="step" key={key}>
              <div>
                <h3>{title}</h3>
                <Told text={text} />
              </div>
              <figure aria-hidden="true">{figures[key]}</figure>
            </section>
          ))}
        </section>
      ))}
      <Link className="go" to={{ screen: 'start' }}>
        {t.begin}
      </Link>
    </Page>
  );
}

const LISP = family.simple.text;
const GRAFT = 'veins'; // the branch that stands out, in the text and in the tree
const PRUNED = LISP.replace('(veins 3 7)', 'x');

/** A formula drawn as a tree. */
function Drawn({ text, label }: { text: string; label: string }) {
  const all = branches(text);
  const [x, y] = [(b: Branch) => 34 + b.x * 78, (b: Branch) => 26 + b.y * 76];
  const cut = (b: Branch | null): boolean => !!b && (b.name === GRAFT || cut(b.from));
  const [width, height] = [Math.max(...all.map(x)) + 34, Math.max(...all.map(y)) + 20];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      {all.map((b, i) => (
        <g key={i}>
          {b.from && <path className={cut(b.from) ? 'cut' : ''} d={`M${x(b.from)} ${y(b.from) + 14}C${x(b.from)} ${y(b.from) + 44} ${x(b)} ${y(b) - 42} ${x(b)} ${y(b) - 16}`} />}
          <text className={cut(b) ? 'cut' : ''} x={x(b)} y={y(b) + 6}>
            {b.name}
          </text>
        </g>
      ))}
    </svg>
  );
}

const SITES: Record<string, string> = {
  'Growing a Silica Skeleton in Code': 'https://medium.com/@pierrefeillet/growing-a-silica-skeleton-in-code-local-rules-no-master-plan-c35ea963a01b',
  'Alan Turing': 'https://doi.org/10.1098/rstb.1952.0012',
  'Adam Runions': 'http://algorithmicbotany.org/papers/colonization.egwnp2007.html',
  'Lewis Wolpert': 'https://embryo.asu.edu/pages/french-flag-model',
  'John Gosline': 'https://www.scientificamerican.com/article/jet-propelled-swimming-in-squids/',
  'Germán Sumbre': 'https://cris.huji.ac.il/en/publications/control-of-octopus-arm-extension-by-a-peripheral-motor-program/',
  'Michael Dickinson': 'https://authors.library.caltech.edu/records/k0ywt-79d59',
  'Kathleen Earls': 'https://doi.org/10.1242/jeb.203.4.725',
  'Leif Ristroph': 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3899867/',
  'Karl Sims': 'https://www.karlsims.com/',
  'Genetic Images': 'https://www.karlsims.com/genetic-images.html',
  'Evolved Virtual Creatures': 'https://www.karlsims.com/evolved-virtual-creatures.html',
  'Connection Machine': 'https://tamikothiel.com/cm/', // by its designer
  'Lotfi Zadeh': 'https://doi.org/10.1016/S0019-9958(65)90241-X',
  'Lynn Margulis': 'https://embryo.asu.edu/pages/origin-mitosing-cells-1967-lynn-sagan', // she signed it with her name then
  'Inigo Quilez': 'https://iquilezles.org/articles/warp',
};

/** Paragraphs, in which a book's title stands between underscores, and the name of a site between stars. */
const Said = ({ text }: { text: string[] }) =>
  text.map((p) => (
    <p key={p}>
      {p.split(/([_*].+?[_*])/).map((part, i) =>
        part.startsWith('_') ? (
          <cite key={i}>{part.slice(1, -1)}</cite>
        ) : part.startsWith('*') ? (
          <a key={i} href={SITES[part.slice(1, -1)]}>
            {part.slice(1, -1)}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  ));

type Book = readonly [who: string, title: string, year: number, site: string];
const GROWTH: Book[] = [
  ['D’Arcy Wentworth Thompson', 'On Growth and Form', 1917, 'https://www.gutenberg.org/ebooks/55264'],
  ['Alan Turing', 'The Chemical Basis of Morphogenesis', 1952, 'https://doi.org/10.1098/rstb.1952.0012'],
  ['Alfred Gierer, Hans Meinhardt', 'A Theory of Biological Pattern Formation', 1972, 'https://doi.org/10.1007/BF00289234'],
  ['James D. Murray', 'How the Leopard Gets Its Spots', 1988, 'https://doi.org/10.1038/scientificamerican0388-80'],
  ['John R. Koza', 'Genetic Programming: On the Programming of Computers by Means of Natural Selection', 1992, 'https://mitpress.mit.edu/9780262527910/genetic-programming/'],
  ['Hans Meinhardt', 'The Algorithmic Beauty of Sea Shells', 1995, 'https://doi.org/10.1007/978-3-662-13135-0'],
  ['Shigeru Kondo, Rihito Asai', 'A Reaction–Diffusion Wave on the Skin of the Marine Angelfish Pomacanthus', 1995, 'https://doi.org/10.1038/376765a0'],
];
const CHOICES: Book[] = [
  ['Gaston Julia', 'Mémoire sur l’itération des fonctions rationnelles', 1918, 'https://numdam.org/item/JMPA_1918_8_1__47_0/'],
  ['Lotfi Zadeh', 'Fuzzy Sets', 1965, 'https://doi.org/10.1016/S0019-9958(65)90241-X'],
];
const POND: Book[] = [
  ['Lynn Sagan (Margulis)', 'On the Origin of Mitosing Cells', 1967, 'https://doi.org/10.1016/0022-5193(67)90079-3'],
  ['John R. Koza', 'Genetic Programming II: Automatic Discovery of Reusable Programs', 1994, 'https://mitpress.mit.edu/9780262111898/genetic-programming-ii/'],
];
const BODIES: Book[] = [['Lewis Wolpert', 'Positional Information and the Spatial Pattern of Cellular Differentiation', 1969, 'https://embryo.asu.edu/pages/french-flag-model']];
const PLANS: Book[] = [
  ['Richard Owen', 'On the Nature of Limbs', 1849, 'https://archive.org/details/Owen1849br46D'],
  ['Edward Lewis', 'A Gene Complex Controlling Segmentation in Drosophila', 1978, 'https://doi.org/10.1038/276565a0'],
  ['Christiane Nüsslein-Volhard, Eric Wieschaus', 'Mutations Affecting Segment Number and Polarity in Drosophila', 1980, 'https://doi.org/10.1038/287795a0'],
];
const SEA: Book[] = [
  ['John Gosline, Edwin DeMont', 'Jet-Propelled Swimming in Squids', 1985, 'https://www.scientificamerican.com/article/jet-propelled-swimming-in-squids/'],
  ['Germán Sumbre, Yoram Gutfreund, Graziano Fiorito, Tamar Flash, Binyamin Hochner', 'Control of Octopus Arm Extension by a Peripheral Motor Program', 2001, 'https://cris.huji.ac.il/en/publications/control-of-octopus-arm-extension-by-a-peripheral-motor-program/'],
  ['Joel Lehman and colleagues', 'The Surprising Creativity of Digital Evolution', 2018, 'https://arxiv.org/abs/1803.03453'],
];
const AIR: Book[] = [
  ['Michael Dickinson, Fritz-Olaf Lehmann, Sanjay Sane', 'Wing Rotation and the Aerodynamic Basis of Insect Flight', 1999, 'https://authors.library.caltech.edu/records/k0ywt-79d59'],
  ['Kathleen Earls', 'Kinematics and Mechanics of Ground Take-Off in the Starling and the Quail', 2000, 'https://doi.org/10.1242/jeb.203.4.725'],
  ['Leif Ristroph, Stephen Childress', 'Stable Hovering of a Jellyfish-Like Flying Machine', 2014, 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3899867/'],
];
const SEABED: Book[] = [
  ['Adam Runions, Brendan Lane, Przemyslaw Prusinkiewicz', 'Modeling Trees with a Space Colonization Algorithm', 2007, 'http://algorithmicbotany.org/papers/colonization.egwnp2007.html'],
];
const MEADOW: Book[] = [
  ['Johann Wolfgang von Goethe', 'Versuch die Metamorphose der Pflanzen zu erklären', 1790, 'https://archive.org/details/Versuch-die-Metamorphose-der-Pflanzen-zu-erklaren-PHAIDRA_o_415796'],
  ['Helmut Vogel', 'A Better Way to Construct the Sunflower Head', 1979, 'https://doi.org/10.1016/0025-5564(79)90080-4'],
  ['Rolf Borchert, Hisao Honda', 'Control of Development in the Bifurcating Branch System of Tabebuia rosea: A Computer Simulation', 1984, 'https://www.journals.uchicago.edu/doi/10.1086/337445'],
  ['Wojciech Pałubicki, Kipp Horel, Steven Longay, Adam Runions, Brendan Lane, Radomír Měch, Przemyslaw Prusinkiewicz', 'Self-Organizing Tree Models for Image Synthesis', 2009, 'https://www.algorithmicbotany.org/papers/selforg.sig2009.html'],
];
const REEFS: Book[] = [
  ['Pierre Feillet', 'Growing a Silica Skeleton in Code: Local Rules, No Master Plan', 2026, 'https://medium.com/@pierrefeillet/growing-a-silica-skeleton-in-code-local-rules-no-master-plan-c35ea963a01b'],
  ['Ernst Haeckel', 'Kunstformen der Natur', 1904, 'https://archive.org/details/KunstformenderN00Haec'],
  ['John E. Pearson', 'Complex Patterns in a Simple System', 1993, 'https://arxiv.org/abs/patt-sol/9304003'],
  ['Clive Jones, John Lawton, Moshe Shachak', 'Organisms as Ecosystem Engineers', 1994, 'https://doi.org/10.2307/3545850'],
  ['Robert MacArthur, Edward Wilson', 'The Theory of Island Biogeography', 1967, 'https://press.princeton.edu/isbn/9780691088365'],
];
const MINDS: Book[] = [
  ['Jerome Lettvin, Humberto Maturana, Warren McCulloch, Walter Pitts', 'What the Frog’s Eye Tells the Frog’s Brain', 1959, 'https://courses.csail.mit.edu/6.803/pdf/lettvin.pdf'],
  ['Lotfi Zadeh', 'Fuzzy Sets', 1965, 'https://doi.org/10.1016/S0019-9958(65)90241-X'],
  ['Valentino Braitenberg', 'Vehicles: Experiments in Synthetic Psychology', 1984, 'https://search.worldcat.org/title/18269344'],
];
/** Each idea that the life of the island rests on (Harley, 2026-12-25). One that is no longer used there leaves the list. */
const LIFE: Book[] = [
  ['Max Kleiber', 'Body Size and Metabolism', 1932, 'https://doi.org/10.3733/hilg.v06n11p315'],
  ['Georgy Gause', 'The Struggle for Existence', 1934, 'https://archive.org/details/struggleforexist00gauz'],
  ['Raymond Lindeman', 'The Trophic-Dynamic Aspect of Ecology', 1942, 'https://doi.org/10.2307/1930126'],
  ['Carl Huffaker', 'Experimental Studies on Predation', 1958, 'https://doi.org/10.3733/hilg.v27n14p343'],
  ['C. S. Holling', 'Some Characteristics of Simple Types of Predation and Parasitism', 1959, 'https://doi.org/10.4039/Ent91385-7'],
  ['Daniel Janzen', 'Herbivores and the Number of Tree Species in Tropical Forests', 1970, 'https://doi.org/10.1086/282687'],
  ['W. D. Hamilton', 'Geometry for the Selfish Herd', 1971, 'https://doi.org/10.1016/0022-5193(71)90189-5'],
  ['Craig Reynolds', 'Flocks, Herds and Schools: A Distributed Behavioral Model', 1987, 'https://doi.org/10.1145/37401.37406'],
  ['Karl Sims', 'Evolving Virtual Creatures', 1994, 'https://doi.org/10.1145/192161.192167'],
  ['Larry Yaeger', 'PolyWorld: Life in a New Context', 1994, 'https://shinyverse.org/larryy/Yaeger.ALife3.pdf'],
  ['Alan Bond, Alan Kamil', 'Visual Predators Select for Crypticity and Polymorphism in Virtual Prey', 2002, 'https://doi.org/10.1038/415609a'],
  ['Joanna Hall and others', 'Camouflage, Detection and Identification of Moving Targets', 2013, 'https://doi.org/10.1098/rspb.2013.0064'],
  ['Meritxell Genovart and others', 'The Young, the Weak and the Sick: Evidence of Natural Selection by Predation', 2010, 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2841644/'],
  ['Randal Olson, Arend Hintze, Fred Dyer, David Knoester, Christoph Adami', 'Predator Confusion Is Sufficient to Evolve Swarming Behaviour', 2013, 'https://doi.org/10.1098/rsif.2013.0305'],
];

function Reading({ books }: { books: Book[] }) {
  const { ideas } = useWords().guide;
  return (
    <div className="reading">
      <h3>{ideas.reading}</h3>
      <ul>
        {books.map(([who, title, year, site]) => (
          <li key={title}>
            {who}, <a href={site}>{title}</a>, {year}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What a part of the page is called, which is also where its contents lead. */
function Title({ of }: { of: Idea }) {
  return (
    <h2 id={of} tabIndex={-1}>
      {useWords().guide.ideas[of][0]}
    </h2>
  );
}
export function Ideas() {
  const { ideas } = useWords().guide;
  return (
    <Page at="ideas" long>
      <section className="principles">
        <Title of="evolution" />
        <Said text={ideas.evolution.slice(1)} />
        <dl>
          {ideas.contrast.map(([principle, ...sides]) => (
            <div key={principle}>
              <dt>{principle}</dt>
              {sides.map((side, i) => (
                <dd key={side}>
                  <span>{ideas.sides[i]}</span>
                  {side}
                </dd>
              ))}
            </div>
          ))}
        </dl>
      </section>
      <div className="idea">
        <div>
          <Title of="environment" />
          <Said text={ideas.environment.slice(1)} />
        </div>
        <div className="grows">
          <figure>
            <Formula text={family.flower.text} />
            <figcaption>{ideas.genotype}</figcaption>
          </figure>
          <svg viewBox="0 0 60 24" aria-hidden="true">
            <path d="M4 12H50M42 5L51 12L42 19" />
          </svg>
          <figure>
            <Organism name="flower" />
            <figcaption>{ideas.phenotype}</figcaption>
          </figure>
        </div>
      </div>
      <div className="ideas">
        {(['programs', 'models'] as const).map((part) => (
          <section key={part}>
            <Title of={part} />
            <Said text={ideas[part].slice(1)} />
          </section>
        ))}
      </div>
      <div className="idea">
        <div>
          <Title of="lisp" />
          <Said text={ideas.lisp.slice(1)} />
        </div>
        <div>
          <Formula text={LISP} unlike={PRUNED} />
          <Drawn text={LISP} label={ideas.drawn} />
        </div>
      </div>
      <section className="nature">
        <div>
          <Title of="choices" />
          <Said text={ideas.choices.slice(1)} />
        </div>
        <figure>
          {(['border', 'folded', 'fractal'] as const).map((name, i) => (
            <Organism key={name} name={name} label={ideas.chosen[i]} />
          ))}
        </figure>
        <Reading books={CHOICES} />
      </section>
      <section className="nature">
        <div>
          <Title of="pond" />
          <Said text={ideas.pond.slice(1)} />
          <div className="letter">
            <Letter />
          </div>
        </div>
        <span className="puddle">
          {(['cells', 'whorl', 'reef'] as const).map((name, i) => (
            <Organism key={name} name={name} label={ideas.drifting[i]} />
          ))}
        </span>
        <Reading books={POND} />
      </section>
      <section className="nature">
        <div>
          <Title of="nature" />
          <Said text={ideas.nature.slice(1)} />
        </div>
        <figure>
          {(['spots', 'whorl', 'reef'] as const).map((name, i) => (
            <Organism key={name} name={name} label={ideas.grown[i]} />
          ))}
        </figure>
        <Reading books={GROWTH} />
      </section>
      <section className="nature">
        <div>
          <Title of="life" />
          <Said text={ideas.life.slice(1)} />
        </div>
        <figure>
          <img src={alive} alt={ideas.alive} loading="lazy" style={{ borderRadius: outline(membrane('alive')) }} />
        </figure>
        <Reading books={LIFE} />
      </section>
      <section className="nature">
        <div>
          <Title of="bodies" />
          <Said text={ideas.bodies.slice(1)} />
        </div>
        <figure>
          <img src={rules} alt={ideas.ruled} loading="lazy" style={{ borderRadius: outline(membrane('rules')) }} />
        </figure>
        <Reading books={BODIES} />
      </section>
      <section className="nature">
        <div>
          <Title of="plans" />
          <Said text={ideas.plans.slice(1)} />
        </div>
        <Reading books={PLANS} />
      </section>
      <section className="nature">
        <div>
          <Title of="sea" />
          <Said text={ideas.sea.slice(1)} />
        </div>
        <figure>
          <img src={sea} alt={ideas.swimming} loading="lazy" style={{ borderRadius: outline(membrane('sea')) }} />
        </figure>
        <Reading books={SEA} />
      </section>
      <section className="nature">
        <div>
          <Title of="air" />
          <Said text={ideas.air.slice(1)} />
        </div>
        <figure>
          <img src={air} alt={ideas.flying} loading="lazy" style={{ borderRadius: outline(membrane('air')) }} />
        </figure>
        <Reading books={AIR} />
      </section>
      <section className="nature">
        <div>
          <Title of="seabed" />
          <Said text={ideas.seabed.slice(1)} />
        </div>
        <figure>
          <img src={seabed} alt={ideas.gardened} loading="lazy" style={{ borderRadius: outline(membrane('seabed')) }} />
        </figure>
        <Reading books={SEABED} />
      </section>
      <section className="nature">
        <div>
          <Title of="meadow" />
          <Said text={ideas.meadow.slice(1)} />
        </div>
        <figure>
          <img src={meadow} alt={ideas.meadowed} loading="lazy" style={{ borderRadius: outline(membrane('meadow')) }} />
        </figure>
        <Reading books={MEADOW} />
      </section>
      <section className="nature">
        <div>
          <Title of="reefs" />
          <Said text={ideas.reefs.slice(1)} />
        </div>
        <figure>
          <img src={reef} alt={ideas.reefed} loading="lazy" style={{ borderRadius: outline(membrane('reef')) }} />
        </figure>
        <Reading books={REEFS} />
      </section>
      <section className="nature">
        <div>
          <Title of="minds" />
          <Said text={ideas.minds.slice(1)} />
        </div>
        <Example label={ideas.minded} />
        <Reading books={MINDS} />
      </section>
      <section className="past">
        <Title of="history" />
        <Said text={ideas.history.slice(1)} />
        <p className="signed">Harley Davis</p>
      </section>
    </Page>
  );
}
