"use client";
import { wait } from "@/build/builder";
import { brain } from "@/creature/brain";
import { stage } from "@/creature/stage";
import { play } from "@/lib/sound";
import { createStore } from "@/lib/store";
import type { Outcome } from "./agent";
import { react } from "./toys";

export type Shot = { id: number; src: string; x: number; y: number; tilt: number };
export const shots = createStore<{ list: Shot[] }>({ list: [] });
let n = 0;
export const bin = (id: number) => shots.set({ list: shots.get().list.filter((s) => s.id !== id) });

/** A web page cannot photograph your screen, so the cursor poses instead. */
export async function photo(plan: string, signal: AbortSignal): Promise<Outcome> {
  const line = `On a Mac this ${plan}. Here you get a photo of the cursor.`;
  react("camera");
  if (!brain.ready || !stage.snap) return { status: "Dry run", line: `On a Mac this ${plan}. Nothing ran here.` };
  const size = Math.min(innerWidth * 0.5, innerHeight * 0.36, 340);
  await brain.moveTo(() => ({ x: innerWidth / 2, y: innerHeight * 0.52, size, rot: 0.05 }));
  brain.lookAt({ x: innerWidth / 2 + 4, y: innerHeight * 0.5 });
  brain.cheese = true;
  await wait(brain.reduced ? 0 : 420);
  if (!signal.aborted) {
    const src = stage.snap();
    document.querySelector(".flash")?.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: brain.reduced ? 1 : 380, easing: "ease-out" });
    const id = ++n;
    // Dropped where the cursor will not sit on it when it goes home.
    const w = Math.min(230, innerWidth * 0.44);
    const home = brain.rest.x / innerWidth;
    const left = home > 0.62 || (home > 0.38 && id % 2 === 0);
    const x = left ? innerWidth * 0.05 + ((id * 41) % 70) : innerWidth * 0.95 - w - ((id * 41) % 70);
    shots.set({ list: [...shots.get().list.slice(-5), { id, src, x, y: scrollY + innerHeight * 0.34 + ((id * 53) % 90), tilt: [-7, 5, -3, 8][id % 4] }] });
    void play("sticker");
    await wait(brain.reduced ? 0 : 200);
  }
  brain.cheese = false;
  brain.lookAt(null);
  return { status: "Dry run", line, undo: signal.aborted ? undefined : () => bin(n) };
}
