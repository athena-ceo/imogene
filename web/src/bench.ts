// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A page without a screen of its own: tests and the contact-sheet tool drive the drawing library through it.
import * as catalogue from './drawing/catalogue';
import * as checks from './drawing/checks';
import { Engine } from './drawing/engine';
import * as plan from './drawing/plan';
import { survey } from './drawing/survey';

const bench = { Engine, catalogue, checks, plan, survey };
export type Bench = typeof bench;
Object.assign(window, { bench });
