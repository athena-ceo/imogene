// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The laws of the island: every number that decides how its life goes, in one place, and what an experiment can switch off.
// They are the only thing that was tuned. None of them looks at how many animals there are.

export const LAWS = {
  rich: 1.4, // matter in each cell at the start
  growth: 0.014, // how much a plant grows in a step, at best
  wide: 10000, // cells of land under which an island is greener
  uneven: 0.7, // how much better the best places are than the usual, and the worst are worse
  root: 0.06, // what no animal can reach, and plants grow again from
  sward: 0.6, // under this much, grazing is slower the shorter the plant
  bite: 0.07, // what a mouth can take in a step, for a mass of 1
  fromLeaves: 0.6, // the part of a meal that is used, for one made to eat it
  fromFlesh: 0.9,
  choosy: 2, // how much less is used of the plants of another ground than the one its taste is for
  burn: 0.005, // what living costs in a step, for a mass of 1
  work: 0.02, // what moving costs, by mass and by speed squared
  seeing: 0.4, // what the best eyes cost, against the body
  ills: 0.08, // what the parasites of each neighbour of its own line cost, against living
  full: 3, // the store it can carry, against its mass
  touch: 1, // nearer than this nobody needs eyes, and a hunter can strike
  crowd: 2.5, // how near to its prey others confuse a hunter
  loose: 2.5, // how far from the middle of its herd one is at ease
  calls: 9, // how far off its own kind is heard, whatever its eyes
  ease: 0.5, // how much the herd counts while nothing threatens
  alarm: 2, // and when a hunter is in sight
  aim: 1.8, // how good a strike is; against one alone, in the open and of the same size, it nearly always succeeds
  span: 1100, // how long a life can be, for a mass of 1
  often: 0.18, // how often a gene changes
  far: 0.16, // and how far at most
  // what an experiment can switch off
  confusion: true, // a hunter that sees many prey together often misses
  hiding: true, // a coat like the ground is harder to see
  hunting: true,
  herding: true,
};
export type Laws = typeof LAWS;
