"use client";
import { brain } from "@/creature/brain";
import { createStore } from "@/lib/store";
import { reveal } from "@/lib/scroll";
import type { Outcome } from "./agent";

/** Letters of the paragraph in the Stop section, in reading order. */
export const page: { letters: HTMLElement[] } = { letters: [] };
export const eraser = createStore({ left: -1, total: 0 });
const PER_SECOND = 34;

function show(left: number) {
  page.letters.forEach((l, i) => l.classList.toggle("eaten", i >= left));
  eraser.set({ left, total: page.letters.length });
}

/** Backspace, with a mouth. */
export async function erase(signal: AbortSignal): Promise<Outcome> {
  const all = page.letters;
  const total = all.length;
  const start = eraser.get().left < 0 ? total : eraser.get().left;
  if (!start) return { status: "Done", line: "That text is already gone." };
  await reveal("stop");
  const undo = () => show(start);
  let left = start;
  const pos = () => { const r = all[Math.max(0, left - 1)].getBoundingClientRect(); return { x: r.left + r.width * 0.3, y: r.top + r.height * 0.5 }; };
  if (!brain.reduced && brain.ready) await brain.pointAt(pos, 150);
  const t0 = performance.now();
  let bite = 0;
  await new Promise<void>((done) => {
    const step = () => {
      if (signal.aborted) return done();
      const want = Math.max(0, start - Math.floor(((performance.now() - t0) / 1000) * PER_SECOND));
      while (left > want) all[--left].classList.add("eaten");
      if (performance.now() - bite > 170) { bite = performance.now(); brain.squash = 0.55; }
      eraser.set({ left, total });
      if (left <= 0) return done();
      requestAnimationFrame(step);
    };
    step();
  });
  if (left > 0) return { status: "Partly done", line: `Ate ${start - left} of ${start} letters before you stopped it.`, undo };
  return { status: "Done", line: `All ${start} letters gone.`, undo };
}
