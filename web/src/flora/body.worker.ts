// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { serve } from '../rooted/serve';
import { bodyOf } from './body';
import type { Wish } from './hand';

serve(({ plant, plain }: Wish) => bodyOf(plant, plain));
