// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { finish, type Wish } from './bodies';
import { heavy } from './hide';

const here = self as unknown as { onmessage: (e: MessageEvent<Wish>) => void; postMessage: (v: unknown, moved: Transferable[]) => void };
here.onmessage = ({ data }) => {
  const made = finish(data);
  here.postMessage(made, heavy(made.hides));
};
