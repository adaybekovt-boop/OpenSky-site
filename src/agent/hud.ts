"use client";
// The slider that drops out under the capsule while something is being changed, like the one macOS shows.
import { createStore } from "@/lib/store";

export type HudKind = "" | "sound" | "hour";
export const hud = createStore<{ kind: HudKind; at: number }>({ kind: "", at: 0 });

/** Shows a slider and waits until it is on the page. */
export async function showHud(kind: HudKind) {
  hud.set({ kind, at: Date.now() });
  await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
}
export const keepHud = () => hud.set({ at: Date.now() });
