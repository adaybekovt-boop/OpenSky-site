"use client";
// The animal's hand: go to a thing on the page and press or drag it.
import { brain } from "@/creature/brain";

const centre = (el: Element) => () => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
export const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, brain.reduced ? 0 : ms));
const shown = (el: Element | null): el is Element => !!el && el.getClientRects().length > 0;

export async function press(el: Element | null, size?: number) {
  if (!brain.ready || !shown(el)) return;
  await brain.pointAt(centre(el), size);
  brain.tap();
}

/** Takes a range input by its thumb and moves it. `set` runs for every step on the way. */
export async function dragSlider(id: string, to: number, set: (v: number) => void, signal: AbortSignal) {
  const el = document.getElementById(id) as HTMLInputElement | null;
  const from = Number(el?.value ?? to);
  if (!brain.ready || brain.reduced || !shown(el) || from === to) {
    set(to);
    return;
  }
  const lo = Number(el.min);
  const hi = Number(el.max);
  let v = from;
  await brain.pointAt(() => {
    const r = el.getBoundingClientRect();
    return { x: r.left + 7 + ((v - lo) / (hi - lo)) * (r.width - 14), y: r.top + r.height / 2 };
  }, 84);
  if (signal.aborted) return;
  brain.tap();
  const ms = Math.min(900, 260 + (Math.abs(to - from) / (hi - lo)) * 900);
  const t0 = performance.now();
  await new Promise<void>((done) => {
    const step = () => {
      if (signal.aborted) return done();
      const k = Math.min(1, (performance.now() - t0) / ms);
      v = from + (to - from) * (k * k * (3 - 2 * k));
      set(Math.round(v));
      if (k < 1) requestAnimationFrame(step);
      else done();
    };
    step();
  });
}
