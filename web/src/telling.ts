// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A rule of a mind said in plain words: what it senses comes first, and the urge that follows from it last (Harley,
// 2026-12-30). A part one points at gets a name, made from what is in it, and is spoken of by that name.
import { WORLD } from './brain';
import { SENSES, type Sense, type Urge } from './ecosystem/mind';
import { giving, isCall, partAt, type Thought, type Way } from './thought';

/** Words that stand out: `world` and `body` for what it senses, `urge` for what it wants, `name` for a part that has one. */
export type Tone = 'world' | 'body' | 'urge' | 'name';
export type Said = { text: string; tone?: Tone }[];
/** While a sentence is put together, a word that stands out is between these. */
export const mark = (tone: Tone, text: string): string => `‹${tone}:${text}›`;
export const spoken = (text: string): Said =>
  text
    .split(/(‹.*?›)/)
    .filter(Boolean)
    .map((part) => {
      const [, tone, its] = /^‹(\w+):(.*)›$/.exec(part) ?? [];
      return tone ? { text: its!, tone: tone as Tone } : { text: part };
    });
export const opened = (text: string): string => text.replace(/^(‹\w+:)?(\p{L})/u, (_, before: string | undefined, first: string) => (before ?? '') + first.toUpperCase());

type Two = (a: string, b: string) => string;
/** How a language says any formula. What is given to these is already said, and may begin with a mark. */
export type Speech = {
  number: (n: number) => string;
  nothing: string;
  two: Record<'add' | 'less' | 'mul' | 'max' | 'min' | '>' | 'and' | 'or', Two>;
  not: (a: string) => string;
  if: (truth: string, then: string, otherwise: string) => string;
};
/** And the formula of an urge. */
export type Telling = Speech & {
  felt: Record<Sense, string>;
  wish: Record<Urge, string>; // the urge
  none: Record<Urge, string>; // it has none
  rising: (a: string) => string;
  /** The names that parts are given: from what they are made of, without the article. */
  name: (t: Thought) => string;
  /** An amount, and a truth, spoken of by name. */
  the: (name: string) => string;
  there: (name: string) => string;
  letAmount: Two; letTruth: Two;
  sets: Two; take: Two;
  is: (urge: string, n: string) => string; always: (urge: string, n: string) => string; too: (n: string) => string;
  gauge: { amount: (what: string) => string; truth: (what: string) => string; number: (n: string) => string };
};

const same = (a: Way | null, b: Way): boolean => !!a && a.length > 0 && a.join() === b.join();

const called = (t: Thought, say: Telling): string => (giving(t) === 'truth' ? say.there : say.the)(mark('name', say.name(t)));
const heard = (s: string, say: Telling): string => ((SENSES as readonly string[]).includes(s) ? mark(WORLD.includes(s as Sense) ? 'world' : 'body', say.felt[s as Sense]) : mark('urge', say.wish[s as Urge]));

/** A formula in words. `hear` says what it listens to, and `other` may say a part of it in another way. */
export function plain(t: Thought, say: Speech, hear: (name: string) => string, other: (t: Thought, way: Way) => string | null = () => null, way: Way = []): string {
  if (typeof t === 'number') return t ? say.number(t) : say.nothing;
  if (typeof t === 'string') return hear(t);
  const own = other(t, way);
  if (own !== null) return own;
  // of two parts, the short one is said first where the order does not matter
  const flips = ['add', 'mul', 'max', 'min', 'and', 'or'].includes(t[0]) && isCall(t[1]!) && !isCall(t[2]!);
  const [a, b, c] = (flips ? [2, 1] : t.slice(1).map((_, i) => i + 1)).map((i) => plain(t[i]!, say, hear, other, [...way, i])) as [string, string, string];
  if (t[0] === 'if') return way.length ? `(${say.if(a, b, c)})` : say.if(a, b, c); // inside another part, it has to be seen where it ends
  return t[0] === 'not' ? say.not(a) : say.two[t[0] as keyof Speech['two']](a, b);
}
const told = (t: Thought, say: Telling, named: Way | null, way: Way = []): string =>
  plain(t, say, (s) => heard(s, say), (x, at) => (same(named, at) ? called(x, say) : isCall(x) && x[0] === 'rising' ? say.rising(heard(x[1] as string, say)) : null), way);

/** The whole rule, in one sentence, or in two when a part of it is pointed at. */
export function rule(urge: Urge, t: Thought, part: Way | null, say: Telling): Said[] {
  const wish = mark('urge', say.wish[urge]);
  const follows = (x: Thought, way: Way, alone: boolean): string => {
    if (typeof x === 'number') return x ? (alone ? say.always : say.is)(wish, say.number(x)) : say.none[urge].replace(/\*(.*)\*/, (_, w: string) => mark('urge', w));
    if (typeof x === 'string' || same(part, way)) return say.sets(told(x, say, part, way), wish);
    if (x[0] !== 'if') return say.take(told(x, say, part, way), wish);
    const [, truth, then, otherwise] = x as readonly [string, Thought, Thought, Thought];
    const first = follows(then, [...way, 2], false);
    const last = typeof then === 'number' && then && typeof otherwise === 'number' && otherwise ? say.too(say.number(otherwise)) : follows(otherwise, [...way, 3], false);
    return say.if(told(truth, say, part, [...way, 1]), isCall(then) && then[0] === 'if' && !same(part, [...way, 2]) ? `(${first})` : first, last);
  };
  const its = part?.length ? partAt(t, part) : null;
  const defined = its !== null && isCall(its) ? [(giving(its) === 'truth' ? say.letTruth : say.letAmount)(mark('name', say.name(its)), told(its, say, null))] : [];
  return [...defined, `${follows(t, [], true)}.`].map((s) => spoken(opened(s)));
}

/** What the bar beside a rule measures: the urge, or the part that is pointed at. */
export function gauge(urge: Urge, t: Thought, part: Way | null, say: Telling): Said {
  const its = part?.length ? partAt(t, part) : null;
  if (its === null) return spoken(say.gauge.amount(mark('urge', say.wish[urge])));
  if (typeof its === 'number') return spoken(say.gauge.number(say.number(its)));
  if (typeof its === 'string') return spoken(say.gauge.amount(heard(its, say)));
  return spoken((giving(its) === 'truth' ? say.gauge.truth : say.gauge.amount)(called(its, say)));
}

// ---- English

const isNumber = (t: Thought | undefined): t is number => typeof t === 'number';
type Nouns = Record<Sense | Urge, string>;
const NOUNS: Nouns = { hunger: 'hunger', danger: 'danger', prey: 'prey', food: 'food', company: 'company', tired: 'tiredness', age: 'age', hidden: 'cover', sheltered: 'shelter', ripe: 'readiness', hurt: 'pain', eat: 'appetite', hunt: 'urge to hunt', flee: 'fear', herd: 'urge to herd', rest: 'urge to rest' };
function nameIt(t: Thought): string {
  if (isNumber(t)) return String(t);
  if (typeof t === 'string') return NOUNS[t as Sense];
  const [word, a, b] = t;
  const of = (x: Thought): string => (isCall(x) && x[0] !== 'rising' ? `of the ${nameIt(x)}` : nameIt(x));
  switch (word) {
    case 'rising': return `rise in ${nameIt(a!)}`;
    case '>': return isNumber(a) ? (isNumber(b) ? 'certainty' : `little ${of(b!)}`) : isNumber(b) ? `enough ${isCall(a!) && a[0] === 'rising' ? 'of a ' : ''}${of(a!)}` : `more ${of(a!)} than ${of(b!)}`;
    case 'not': {
      if (!isCall(a!)) return 'doubt';
      if (a[0] === 'not') return nameIt(a[1]!);
      if (a[0] !== '>') return `no ${nameIt(a)}`;
      const [, c, d] = a;
      return isNumber(c) ? (isNumber(d) ? 'uncertainty' : `plenty of ${isCall(d!) && d[0] !== 'rising' ? 'the ' : ''}${nameIt(d!)}`) : isNumber(d) ? `too little ${of(c!)}` : `no more ${of(c!)} than ${of(d!)}`;
    }
    case 'mul': return `scaled ${nameIt(isNumber(a) ? b! : a!)}`;
    default: return { max: 'larger signal', min: 'smaller signal', add: 'sum', less: 'difference', if: 'choice', and: 'agreement', or: 'good reason' }[word]!;
  }
}
export const english: Telling = {
  number: String,
  nothing: 'nothing',
  felt: { hunger: 'its hunger', danger: 'the danger', prey: 'the prey in sight', food: 'the food around', company: 'its company', tired: 'its tiredness', age: 'its age', hidden: 'its cover', sheltered: 'its shelter', ripe: 'its readiness to breed', hurt: 'its pain' },
  wish: { eat: 'its urge to eat', hunt: 'its urge to hunt', flee: 'its urge to flee', herd: 'its urge to keep with its own', rest: 'its urge to rest' },
  none: { eat: 'it has *no urge to eat*', hunt: 'it has *no urge to hunt*', flee: 'it has *no urge to flee*', herd: 'it has *no urge to keep with its own*', rest: 'it has *no urge to rest*' },
  two: {
    add: (a, b) => `the sum of ${a} and ${b}`, less: (a, b) => `${a} minus ${b}`, mul: (a, b) => `${a} times ${b}`, max: (a, b) => `the larger of ${a} and ${b}`, min: (a, b) => `the smaller of ${a} and ${b}`,
    '>': (a, b) => `${a} is more than ${b}`, and: (a, b) => `${a} and ${b}`, or: (a, b) => `${a} or ${b}`,
  },
  not: (a) => `it is not so that ${a}`,
  rising: (a) => `how fast ${a} grows`,
  if: (truth, then, otherwise) => `if ${truth}, ${then}; otherwise, ${otherwise}`,
  name: nameIt,
  the: (name) => `the ${name}`,
  there: (name) => `there is ${name}`,
  letAmount: (name, x) => `let the ${name} be ${x}.`,
  letTruth: (name, x) => `let ${name} mean that ${x}.`,
  sets: (x, urge) => `${x} sets ${urge}`,
  take: (x, urge) => `take ${x}: that sets ${urge}`,
  is: (urge, n) => `${urge} is ${n}`,
  always: (urge, n) => `${urge} is always ${n}`,
  too: (n) => `it is ${n}`,
  gauge: { amount: (what) => `How strong ${what} is right now`, truth: (what) => `How true it is right now that ${what}`, number: (n) => `This number is always ${n}` },
};

// ---- French

/** After « de », as a quantity (« assez de danger ») and as a thing (« la hausse du danger »). */
const DE: Nouns = { hunger: 'de faim', danger: 'de danger', prey: 'de proies', food: 'de nourriture', company: 'de compagnie', tired: 'de fatigue', age: 'd’âge', hidden: 'de camouflage', sheltered: 'd’abri', ripe: 'de maturité', hurt: 'de douleur', eat: 'd’appétit', hunt: 'd’envie de chasser', flee: 'de peur', herd: 'd’envie de se grouper', rest: 'd’envie de se reposer' };
const DU: Nouns = { hunger: 'de la faim', danger: 'du danger', prey: 'des proies', food: 'de la nourriture', company: 'de la compagnie', tired: 'de la fatigue', age: 'de l’âge', hidden: 'du camouflage', sheltered: 'de l’abri', ripe: 'de la maturité', hurt: 'de la douleur', eat: 'de l’appétit', hunt: 'de l’envie de chasser', flee: 'de la peur', herd: 'de l’envie de se grouper', rest: 'de l’envie de se reposer' };
const nombre = (n: number): string => String(n).replace('.', ',');
function nommer(t: Thought): string {
  if (isNumber(t)) return nombre(t);
  if (typeof t === 'string') return DE[t as Sense].replace(/^(de |d’)/, '');
  const [word, a, b] = t;
  const de = (x: Thought): string => (typeof x === 'string' ? DE[x as Sense] : `de ${nommer(x)}`);
  const du = (x: Thought): string => (typeof x === 'string' ? DU[x as Sense] : `de la ${nommer(x)}`);
  switch (word) {
    case 'rising': return `hausse ${du(a!)}`;
    case '>': return isNumber(a) ? (isNumber(b) ? 'certitude' : `peu ${de(b!)}`) : isNumber(b) ? `assez ${de(a!)}` : `plus ${de(a!)} que ${de(b!)}`;
    case 'not': {
      if (!isCall(a!)) return 'doute';
      if (a[0] === 'not') return nommer(a[1]!);
      if (a[0] !== '>') return a[0] === 'and' ? 'désaccord' : 'manque de raisons';
      const [, c, d] = a;
      return isNumber(c) ? (isNumber(d) ? 'incertitude' : `beaucoup ${de(d!)}`) : isNumber(d) ? `trop peu ${de(c!)}` : `au plus autant ${de(c!)} que ${de(d!)}`;
    }
    case 'mul': return `part ${du(isNumber(a) ? b! : a!)}`;
    default: return { max: 'plus forte valeur', min: 'plus faible valeur', add: 'somme', less: 'différence', if: 'valeur choisie', and: 'accord', or: 'une bonne raison' }[word]!;
  }
}
const que = (a: string): string => (/^il/.test(a) ? `qu’${a}` : `que ${a}`);
export const french: Telling = {
  number: nombre,
  nothing: 'zéro',
  felt: { hunger: 'sa faim', danger: 'le danger', prey: 'la proie en vue', food: 'la nourriture autour de lui', company: 'la compagnie des siens', tired: 'sa fatigue', age: 'son âge', hidden: 'son camouflage', sheltered: 'son abri', ripe: 'sa maturité', hurt: 'sa douleur' },
  wish: { eat: 'son envie de manger', hunt: 'son envie de chasser', flee: 'son envie de fuir', herd: 'son envie de rester avec les siens', rest: 'son envie de se reposer' },
  none: { eat: 'il n’a *aucune envie de manger*', hunt: 'il n’a *aucune envie de chasser*', flee: 'il n’a *aucune envie de fuir*', herd: 'il n’a *aucune envie de rester avec les siens*', rest: 'il n’a *aucune envie de se reposer*' },
  two: {
    add: (a, b) => `${a} plus ${b}`, less: (a, b) => `${a} moins ${b}`, mul: (a, b) => `${a} fois ${b}`, max: (a, b) => `la plus grande valeur entre ${a} et ${b}`, min: (a, b) => `la plus petite valeur entre ${a} et ${b}`,
    '>': (a, b) => `${a} dépasse ${b}`, and: (a, b) => `${a} et ${b}`, or: (a, b) => `${a} ou ${b}`,
  },
  not: (a) => `il est faux ${que(a)}`,
  rising: (a) => `la vitesse à laquelle ${a} augmente`,
  if: (truth, then, otherwise) => `${/^il/.test(truth) ? 's’' : 'si '}${truth}, ${then} ; sinon, ${otherwise}`,
  name: nommer,
  the: (name) => `la ${name}`,
  there: (name) => `il y a ${name}`,
  letAmount: (name, x) => `appelons ${name} ${x}.`,
  letTruth: (name, x) => `disons qu’il y a ${name} quand ${x}.`,
  sets: (x, urge) => `${x} règle ${urge}`,
  take: (x, urge) => `prenons ${x} : cela règle ${urge}`,
  is: (urge, n) => `${urge} vaut ${n}`,
  always: (urge, n) => `${urge} vaut toujours ${n}`,
  too: (n) => `elle vaut ${n}`,
  gauge: { amount: (what) => `En ce moment, ${what}`, truth: (what) => `À quel point il est vrai en ce moment ${que(what)}`, number: (n) => `Ce nombre vaut toujours ${n}` },
};
