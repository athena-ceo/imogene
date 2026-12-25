// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Arithmetic that gives the same answer on every machine. Browsers may differ in the last digit of Math.sin, and a body
// that sets off differently by one digit soon walks differently: a creature must move on a phone as it did when it was chosen.

const TURN = 6.283185307179586;

export const sin = (x: number): number => {
  let t = x / TURN;
  t -= Math.floor(t + 0.5); // -0.5 to 0.5 of a turn
  if (t > 0.25) t = 0.5 - t;
  else if (t < -0.25) t = -0.5 - t;
  const a = t * TURN;
  const q = a * a;
  return a * (1 - (q / 6) * (1 - (q / 20) * (1 - (q / 42) * (1 - (q / 72) * (1 - (q / 110) * (1 - q / 156))))));
};
export const cos = (x: number): number => sin(x + TURN / 4);

export { chance } from '../world/land';
/** Numbers by chance, the same ones for the same seed. */
export type Chance = () => number;
