"use client";
// What a plush toy does when its command runs.
import { brain } from "@/creature/brain";
import { createStore } from "@/lib/store";

type Move = "boing" | "spin" | "ring";
const MOVES: Record<Move, [Keyframe[], KeyframeAnimationOptions]> = {
  boing: [[{ scale: "1 1" }, { scale: "1.16 0.8", offset: 0.22 }, { scale: "0.9 1.14", offset: 0.5 }, { scale: "1.04 0.97", offset: 0.76 }, { scale: "1 1" }], { duration: 420, easing: "ease-out" }],
  spin: [[{ rotate: "0deg", scale: "1" }, { rotate: "200deg", scale: "0.86", offset: 0.5 }, { rotate: "360deg", scale: "1" }], { duration: 760, easing: "cubic-bezier(.3,0,.2,1)" }],
  ring: [[{ rotate: "0deg" }, { rotate: "-13deg" }, { rotate: "13deg" }, { rotate: "0deg" }], { duration: 120, iterations: 14 }],
};

export function react(name: string, move: Move = "boing") {
  if (brain.reduced) return;
  for (const el of document.querySelectorAll<HTMLElement>(`[data-toy="${name}"] .plush`)) el.animate(...MOVES[move]);
}

export const die = {
  store: createStore({ face: 5 }),
  async roll(): Promise<number> {
    const face = 1 + Math.floor(Math.random() * 6);
    const el = document.querySelector<HTMLElement>('[data-toy="die"] .plush');
    if (!el || brain.reduced) { this.store.set({ face }); return face; }
    const throwIt = el.animate(
      [
        { translate: "0 0", rotate: "0deg", scale: "1 1" },
        { translate: "0 0", rotate: "-20deg", scale: "1.14 0.8", offset: 0.12 },
        { translate: "0 -190%", rotate: "250deg", scale: "1 1", offset: 0.45, easing: "ease-in" },
        { translate: "0 0", rotate: "540deg", scale: "1.22 0.74", offset: 0.74 },
        { translate: "0 -26%", rotate: "640deg", scale: "0.96 1.05", offset: 0.86 },
        { translate: "0 0", rotate: "720deg", scale: "1 1" },
      ],
      { duration: 1000, easing: "ease-out" },
    );
    const tumble = setInterval(() => this.store.set({ face: 1 + Math.floor(Math.random() * 6) }), 90);
    await throwIt.finished.catch(() => {});
    clearInterval(tumble);
    this.store.set({ face });
    return face;
  },
};
