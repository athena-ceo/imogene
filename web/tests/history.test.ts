// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What is told of someone's visits, and what the browser says of them.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { type Visit, api } from '../src/api';
import { did, follows, lines, opens, strip } from '../src/history';
import { album, life, menagerie, pond, rooted } from '../src/place';
import { LANGUAGES } from '../src/words';

const visit = (since: Date, ...what: [Visit['did'][number]['what'], number][]): Visit => ({
  since: since.toISOString(),
  until: since.toISOString(),
  did: what.map(([what, many]) => ({ what, many, area: 'images' })),
  many: what.reduce((n, [, many]) => n + many, 0),
});

describe('what the browser says', () => {
  const sent = vi.spyOn(api, 'did').mockResolvedValue(undefined);
  const said = () => sent.mock.calls.map(([what]) => what);
  beforeEach(() => (sent.mockClear(), follows(true)));

  test('nothing, of who did not agree or no longer does', () => {
    follows(false);
    opens(life()), did('shared');
    expect(said()).toEqual([]);
  });
  test('each part of Imogene once, as long as one stays there', () => {
    opens({ screen: 'home' }), opens({ screen: 'garden', kept: false }), opens(pond()), opens(pond('a')), opens(album()), opens({ screen: 'ideas' }), opens({ screen: 'guide' });
    expect(said()).toEqual(['opened', 'opened images', 'opened album', 'opened guide']);
  });
  test('each litter once, whoever is looked at in it', () => {
    const young = { of: ['Pip'], seed: 1 };
    opens(menagerie()), opens(menagerie(null, young)), opens(menagerie('0.1', young)), opens(menagerie(null, { ...young, seed: 2 })), opens(rooted('kelp')), opens(rooted('kelp', 0));
    expect(said()).toEqual(['opened creatures', 'young', 'young', 'opened creatures', 'young']);
  });
});

test('the days of the last thirty are those of the clock here', () => {
  const now = new Date(2027, 0, 1, 9);
  const days = strip([visit(new Date(2027, 0, 1, 0, 5), ['kept', 2]), visit(new Date(2026, 11, 31, 23, 55), ['kept', 1]), visit(new Date(2026, 11, 31, 8), ['bred', 3]), visit(new Date(2026, 11, 2, 23, 59), ['bred', 9])], now);
  expect(days).toHaveLength(30);
  expect(days[0]!.day).toEqual(new Date(2026, 11, 3));
  expect(days.slice(-3).map((d) => d.many)).toEqual([0, 4, 2]);
  expect(days.reduce((n, d) => n + d.many, 0)).toBe(6);
});

test('growing some images and breeding them on is told as one thing', () => {
  const told = lines(visit(new Date(), ['chance', 1], ['bred', 5], ['kept', 2], ['bred', 1], ['photo', 1])).map((l) => l.map((d) => d.what));
  expect(told).toEqual([['chance', 'bred'], ['kept'], ['bred'], ['photo']]);
});

test('every thing that is done has its words in every language', () => {
  const [en, fr] = [LANGUAGES.en.history.did, LANGUAGES.fr.history.did];
  expect(Object.keys(fr)).toEqual(Object.keys(en));
  for (const did of [en, fr]) for (const say of Object.values(did)) for (const n of [1, 3]) expect(say(n)).not.toMatch(/undefined|\$/);
});
