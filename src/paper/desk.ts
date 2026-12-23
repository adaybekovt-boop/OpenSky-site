"use client";
// "Show desktop": what is on the page slides over its edges, the way windows do, and the wallpaper is all there is.
import { brain } from "@/creature/brain";
import type { Outcome } from "@/agent/agent";
import { play } from "@/lib/sound";
import { createStore } from "@/lib/store";

export const desk = createStore({ on: false, x: 0, y: 0 });
let away: Animation[] = [];

export function showDesk(): Outcome {
  if (desk.get().on) { hideDesk(); return { status: "Done", line: "" }; }
  const [w, h] = [innerWidth, innerHeight];
  desk.set({ on: true, x: Math.round(brain.x), y: Math.round(brain.y) });
  void play("sticker");
  for (const el of document.querySelectorAll<HTMLElement>("main [data-placed],main [data-tab],.bar [data-placed],.zip,.shot")) {
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > h) continue;
    // Over whichever edge is nearest.
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    const ways = [[-r.right - 40, 0, x], [w - r.left + 40, 0, w - x], [0, -r.bottom - 40, y], [0, h - r.top + 40, h - y]].sort((a, b) => a[2] - b[2]);
    const a = el.animate([{}, { transform: `translate(${ways[0][0]}px, ${ways[0][1]}px)` }], { duration: brain.reduced ? 1 : 420, easing: "cubic-bezier(.6,0,.3,1)", fill: "forwards" });
    away.push(a);
  }
  addEventListener("wheel", hideDesk, { passive: true });
  addEventListener("touchmove", hideDesk, { passive: true });
  addEventListener("resize", hideDesk);
  return { status: "Done", line: "", undo: hideDesk };
}

export function hideDesk() {
  if (!desk.get().on) return;
  removeEventListener("wheel", hideDesk);
  removeEventListener("touchmove", hideDesk);
  removeEventListener("resize", hideDesk);
  desk.set({ on: false, x: Math.round(brain.x), y: Math.round(brain.y) });
  const all = away;
  away = [];
  for (const a of all) { a.reverse(); void a.finished.then(() => a.cancel(), () => {}); }
}
