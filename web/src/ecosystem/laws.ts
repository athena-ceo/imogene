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
  sits: 8, // steps a hunter stays at its prey, however small
  chews: 12, // and as many more for each time its own mass that it eats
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
  rethinks: 0.08, // how often an urge changes, or how much a sense gets used to things
  tires: 0.5, // how much slower one is that is out of breath
  winded: 0.012, // how soon one that runs is out of breath, in a step
  breath: 0.02, // and how soon it gets it back, standing still
  grazes: 0.6, // how much more often a strike wounds than it kills, when it doesn't kill
  gash: 0.4, // how badly
  lames: 0.5, // how much slower one is that is as wounded as can be
  heals: 0.006, // how much of a wound closes in a step, standing still
  mending: 0.6, // what closing a whole wound costs, for a mass of 1
  plain: 0.45, // how unlike the ground a coat is that hides nothing
  glimpse: 0.1, // from how far one is seen that hides as well as can be, against one in plain sight
  heeds: 1, // how much a hunter that sees several goes for the one that stands out
  picks: 1, // how much more a hunter goes for one that is badly wounded
  woven: 0.5, // how much a pattern unlike that of the ground shows, against another shade
  stirs: 0.2, // how much one that moves as fast as it can shows, whatever its coat (Hall and others 2013)
  // living reefs
  draws: 0.08, // the part of the dead in its reach that one takes in a step
  still: 0.00015, // what standing still costs in a step, for a mass of 1
  builds: 0.02, // how fast it builds
  lodging: 0.1, // the part it keeps of what is given off inside it
  brings: 1500, // every so many steps the sea brings another one
  spaces: 5, // metres around one in which no young one settles
  refuge: 0.1, // how well a strike goes in on one inside a lattice too fine for the hunter
  weathers: 0.00006, // the part of a ruin that is lost in a step
  reefOften: 0.35, // how often a gene of a reef changes
  reefFar: 0.2, // and how far at most
  // what an experiment can switch off
  confusion: true, // a hunter that sees many prey together often misses
  hiding: true, // a coat like the ground, in shade and in pattern, is harder to see
  hunting: true,
  wounding: true, // a strike that nearly kills leaves a wound
  herding: true,
  minds: true, // each decides as its own formulas say; without, all do as animals do by nature
};
export type Laws = typeof LAWS;
