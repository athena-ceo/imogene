// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A stick on the screen, for walking with a finger: it can be seen, and it follows the finger.

const REACH = 44; // dots from its middle to as fast as one walks

export class Stick {
  readonly element = Object.assign(document.createElement('div'), {
    className: 'stick',
    hidden: true,
    innerHTML: '<svg viewBox="-50 -50 100 100" aria-hidden="true"><path d="M-6-37 0-43 6-37M-6 37 0 43 6 37M-37-6-43 0-37 6M37-6 43 0 37 6"/></svg><i></i>',
  });
  /** Which way it leans, from -1 to 1. */
  side = 0;
  forward = 0;

  constructor(onStir: () => void) {
    const { element } = this;
    const lean = (x: number, y: number): void => {
      const much = Math.max(1, Math.hypot(x, y));
      [this.side, this.forward] = [x / much, -y / much];
      (element.lastElementChild as HTMLElement).style.transform = `translate(${this.side * REACH}px,${-this.forward * REACH}px)`;
    };
    const follow = (e: PointerEvent): void => {
      const { left, top, width, height } = element.getBoundingClientRect();
      lean((e.clientX - left - width / 2) / REACH, (e.clientY - top - height / 2) / REACH);
      onStir();
    };
    element.onpointerdown = (e) => {
      element.setPointerCapture(e.pointerId);
      follow(e);
    };
    element.onpointermove = (e) => void (element.hasPointerCapture(e.pointerId) && follow(e));
    element.onlostpointercapture = () => lean(0, 0);
  }
}
