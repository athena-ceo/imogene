// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
/** How many creatures the menagerie begins with, in each place. It is here by itself because the home page says it, and has
 * no need of their bodies; a test counts them. */
export const FIRST_ONES = { land: 19, sea: 13, air: 8 } as const;
export const ALL_FIRST = FIRST_ONES.land + FIRST_ONES.sea + FIRST_ONES.air;
