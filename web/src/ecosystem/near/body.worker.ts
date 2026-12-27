// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { embody, type Wish } from './bodies';

const here = self as unknown as { onmessage: (e: MessageEvent<Wish>) => void; postMessage: (v: unknown) => void };
here.onmessage = ({ data }) => here.postMessage(embody(data));
