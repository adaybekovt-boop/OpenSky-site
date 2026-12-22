"use client";
// A second browser window. Both draw the same cursor at the same place on your screen, so it can walk from one into the other.
import { wait } from "@/build/builder";
import { brain } from "@/creature/brain";
import { asset } from "@/lib/asset";
import { world } from "@/lib/world";
import { report, type Outcome } from "./agent";

export type At = { x: number; y: number };
export type Link = { brain: typeof brain; world: typeof world; origin: () => At };
type Far = Window & { __origin?: () => At };
let far: Far | null = null;

/** Null until the page in it is up, and for good if it never comes: a browser throws on touching its own error page. */
function farOrigin() {
  try { return far?.__origin?.() ?? null; } catch { return null; }
}

/** Where a window's page begins on the screen. The width of its frame is a guess until a pointer event tells. */
export function originOf(w: Window): () => At {
  let inset: [number, number] | null = null;
  const seen = (e: PointerEvent) => { inset = [e.screenX - e.clientX - w.screenX, e.screenY - e.clientY - w.screenY]; };
  w.addEventListener("pointermove", seen, { passive: true });
  w.addEventListener("pointerdown", seen, { passive: true });
  return () => {
    const side = (w.outerWidth - w.innerWidth) / 2;
    const [l, t] = inset ?? [side, w.outerHeight - w.innerHeight - side];
    return { x: w.screenX + l, y: w.screenY + t };
  };
}
let mine: (() => At) | null = null;
export const watchOrigin = () => { mine ??= originOf(window); };

export const isOut = () => !!far;

/** Has to run inside the click itself, or the browser blocks the window. */
export function openWindow(): Outcome {
  if (far && !far.closed) { far.focus(); return { status: "Done", line: "It’s in the other window. Close that and it comes back." }; }
  watchOrigin();
  (window as unknown as { __sky: Link }).__sky = { brain, world, origin: mine! };
  const s = Math.round(Math.min(420, screen.availWidth * 0.4));
  const room = screen.availWidth - (screenX + outerWidth);
  const left = Math.round(room > s * 0.6 ? screenX + outerWidth - 20 : screenX + outerWidth - s - 60);
  const top = Math.round(screenY + Math.max(120, outerHeight * 0.3));
  far = window.open(asset("/window/"), "opensky-window", `popup,width=${s},height=${s},left=${left},top=${top}`) as Far | null;
  if (!far) return { status: "Failed", line: "Your browser blocked the window. Allow pop-ups here and press it again." };
  brain.outdoors = true;
  void (async () => {
    // It waits until there is something to walk into.
    const from = performance.now();
    while (performance.now() - from < 5000 && far && !far.closed && !farOrigin()) await wait(50);
    if (!far || far.closed) return;
    if (!farOrigin()) {
      far.close();
      report({ status: "Failed", line: "The window didn’t load. Press it again." }, "open a window");
      return;
    }
    let last = { x: 0, y: 0, size: 200, rot: 0 };
    brain.setHome(() => {
      const w = far!;
      const o = farOrigin();
      if (!o) { w.close(); return last; }
      const m = mine!();
      return last = { x: o.x + w.innerWidth / 2 - m.x, y: o.y + w.innerHeight / 2 - m.y, size: Math.min(w.innerWidth, w.innerHeight) * 0.62, rot: 0 };
    });
  })();
  return { status: "Done", line: "It’s outside. Drag that window around.", undo: closeWindow };
}

export function closeWindow() { far?.close(); }

/** Every frame. True once, when the window has gone and the cursor needs its old place back. */
export function tickOutside(): boolean {
  if (!far || !far.closed) return false;
  far = null;
  brain.outdoors = false;
  return true;
}
