// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Every word on the screens, in each language. A new language is one more entry here.
import { createContext, useContext } from 'react';
import type { Refusal } from './api';

const en = {
  begin: 'Begin',
  again: 'Throw again',
  growFrom: 'What will it grow from?',
  origins: { chance: 'Chance', photo: 'A photo', kept: 'An image I kept', formula: 'A formula' },
  characters: { everything: 'Everything', tissue: 'Living tissue', land: 'Land and sky', ink: 'Ink and line', geometry: 'Geometry' } as Record<string, string>,
  choosePhoto: 'Choose a photo',
  private: 'Only you can see it.',
  formula: 'Formula',
  hideFormula: 'Hide formula',
  firstImages: 'First images',
  start: 'New evolution',
  generation: (n: number) => `Generation ${n}`,
  earlier: 'Earlier generations',
  pick: 'Pick your favourites',
  breed: (n: number) => (n === 1 ? 'Breed this one' : `Breed these ${n}`),
  keepPart: { form: 'Keep the form', colour: 'Keep the colours' },
  close: 'Stay close',
  surprise: 'Surprise me',
  look: (n: number) => `Look closer at image ${n}`,
  choose: (n: number) => `Choose image ${n}`,
  chooseThis: 'Choose this one',
  chosen: 'Chosen. Undo',
  tree: 'Family tree',
  closeUp: 'Close-up',
  pool: 'Pool',
  ancestors: (n: number, g: number) => `${n} ${n === 1 ? 'ancestor' : 'ancestors'} over ${g} ${g === 1 ? 'generation' : 'generations'}`,
  lookCloser: 'Look closer',
  name: 'Name',
  untitled: 'Untitled',
  keep: 'Keep',
  keepIt: 'Keep it',
  keepFilter: 'Keep the filter',
  kept: 'Kept',
  another: 'Try it on another photo',
  take: 'Take it with you',
  shapes: { screen: 'Screen', phone: 'Phone', square: 'Square', a4: 'A4', a3: 'A3', photo: 'As the photo' },
  size: (w: number, h: number, print: boolean) => `${w} × ${h} pixels${print ? ', prints at 300 dots per inch' : ''}`,
  download: 'Download',
  working: 'Working',
  other: 'Français',
  errors: {
    unreachable: 'Imogene can’t be reached. Check your connection and try again.',
    evolution_missing: 'This evolution isn’t in your garden.',
    image_missing: 'This image isn’t in your garden.',
    photo_missing: 'This photo is no longer here. Choose another.',
    photo_unreadable: 'This file isn’t a photo Imogene can read. Try a JPEG or a PNG.',
    photo_large: 'This photo is too large. The limit is 30 megabytes.',
    account_needed: 'You need an account to keep an image.',
    unknown: 'This belongs to someone who is signed in. Sign in to see it.',
    formula: 'This formula can’t be read.',
    character_unknown: 'This starting point no longer exists. Choose another.',
    enough: 'This generation can’t grow any further.',
    unexpected: 'Something went wrong. Try again.',
  } as Record<string, string>,
  /** What is wrong with a formula. The genetic engine says it in English itself. */
  mistakes: {} as Record<string, (about: Record<string, string | number>) => string>,
};

const KINDS: Record<string, string> = { number: 'un nombre', colour: 'une couleur', place: 'un endroit', picture: 'une image' };

const fr: typeof en = {
  begin: 'Commencer',
  again: 'Relancer',
  growFrom: 'D’où va-t-elle pousser ?',
  origins: { chance: 'Le hasard', photo: 'Une photo', kept: 'Une image gardée', formula: 'Une formule' },
  characters: { everything: 'Tout', tissue: 'Tissu vivant', land: 'Terre et ciel', ink: 'Encre et trait', geometry: 'Géométrie' },
  choosePhoto: 'Choisir une photo',
  private: 'Personne d’autre ne la voit.',
  formula: 'Formule',
  hideFormula: 'Masquer la formule',
  firstImages: 'Premières images',
  start: 'Nouvelle évolution',
  generation: (n) => `Génération ${n}`,
  earlier: 'Générations précédentes',
  pick: 'Choisissez vos préférées',
  breed: (n) => (n === 1 ? 'Croiser celle-ci' : `Croiser ces ${n}`),
  keepPart: { form: 'Garder la forme', colour: 'Garder les couleurs' },
  close: 'Rester proche',
  surprise: 'Me surprendre',
  look: (n) => `Regarder l’image ${n} de près`,
  choose: (n) => `Choisir l’image ${n}`,
  chooseThis: 'Choisir celle-ci',
  chosen: 'Choisie. Annuler',
  tree: 'Arbre généalogique',
  closeUp: 'De près',
  pool: 'Bassin',
  ancestors: (n, g) => `${n} ${n === 1 ? 'ancêtre' : 'ancêtres'} sur ${g} ${g === 1 ? 'génération' : 'générations'}`,
  lookCloser: 'Regarder de près',
  name: 'Nom',
  untitled: 'Sans titre',
  keep: 'Garder',
  keepIt: 'La garder',
  keepFilter: 'Garder le filtre',
  kept: 'Gardée',
  another: 'L’essayer sur une autre photo',
  take: 'L’emporter',
  shapes: { screen: 'Écran', phone: 'Téléphone', square: 'Carré', a4: 'A4', a3: 'A3', photo: 'Comme la photo' },
  size: (w, h, print) => `${w} × ${h} pixels${print ? ', s’imprime à 300 points par pouce' : ''}`,
  download: 'Télécharger',
  working: 'En cours',
  other: 'English',
  errors: {
    unreachable: 'Imogene est injoignable. Vérifiez votre connexion et réessayez.',
    evolution_missing: 'Cette évolution n’est pas dans votre jardin.',
    image_missing: 'Cette image n’est pas dans votre jardin.',
    photo_missing: 'Cette photo n’est plus là. Choisissez-en une autre.',
    photo_unreadable: 'Imogene ne peut pas lire ce fichier. Essayez un JPEG ou un PNG.',
    photo_large: 'Cette photo est trop lourde. La limite est de 30 mégaoctets.',
    account_needed: 'Il faut un compte pour garder une image.',
    unknown: 'Ceci appartient à une personne connectée. Connectez-vous pour le voir.',
    formula: 'Cette formule est illisible.',
    character_unknown: 'Ce point de départ n’existe plus. Choisissez-en un autre.',
    enough: 'Cette génération ne peut plus grandir.',
    unexpected: 'Quelque chose s’est mal passé. Réessayez.',
  },
  mistakes: {
    too_long: () => 'Cette expression est trop longue.',
    unreadable: (a) => `Je ne peux pas lire « ${a.text} ».`,
    empty: () => 'L’expression est vide.',
    after_end: (a) => `Il y a quelque chose après la fin : « ${a.text} ».`,
    too_deep: () => 'Cette expression est trop imbriquée.',
    unclosed: () => 'Il manque une parenthèse fermante.',
    bad_colour: () => 'Une couleur demande trois nombres, comme #(0.9 0.5 0.3).',
    extra_bracket: () => 'Il y a une parenthèse fermante de trop.',
    no_name: () => 'Une parenthèse doit être suivie du nom d’une fonction.',
    unclosed_name: (a) => `Il manque la parenthèse fermante de « ${a.name} ».`,
    no_function: (a) => `Aucune fonction ne s’appelle « ${a.name} ».`,
    three_parts: () => 'Une image a trois parties : (form …), (light …) et (colour …), dans cet ordre.',
    free_one: () => '« free » prend une seule expression.',
    bad_start: () => 'Une expression commence par « image » ou « free ».',
    over_limit: (a) => `Cette expression dépasse la limite (${a.what}) : ${a.value}, au plus ${a.limit}.`,
    wrong_type: (a) => `« ${a.text} » donne ${KINDS[a.given!]}, mais il faut ici ${KINDS[a.wanted!]}.`,
    not_inside: (a) => `« ${a.name} » ne peut pas se trouver dans une autre expression.`,
    wrong_part: (a) => `« ${a.name} » ne s’emploie que dans les parties light et colour.`,
    arguments: (a) => `« ${a.name} » prend ${a.takes} arguments, pas ${a.given}.`,
    plain_number: (a) => `« ${a.name} » demande ici un simple nombre, pas « ${a.text} ».`,
    whole_range: (a) => `« ${a.name} » demande un nombre entier de ${a.least} à ${a.most}, pas ${a.value}.`,
    range: (a) => `« ${a.name} » demande un nombre de ${a.least} à ${a.most}, pas ${a.value}.`,
    few_genes: () => 'Rien ne peut pousser avec si peu de gènes.',
  },
};

export const LANGUAGES = { en, fr };
export type Language = keyof typeof LANGUAGES;
export type Words = typeof en;

const STORE = 'imogene.language';
export const firstLanguage = (): Language => {
  const wanted = localStorage.getItem(STORE) ?? navigator.language.slice(0, 2);
  return wanted in LANGUAGES ? (wanted as Language) : 'en';
};
export const rememberLanguage = (l: Language): void => localStorage.setItem(STORE, l);

/** A refusal as a sentence. */
export const explain = (t: Words, { code, detail }: Refusal): string =>
  (code === 'formula' && (t.mistakes[detail.mistake!]?.(detail.about!) ?? detail.message)) || t.errors[code] || t.errors.unexpected!;

export const WordsContext = createContext<Words>(en);
export const useWords = (): Words => useContext(WordsContext);
