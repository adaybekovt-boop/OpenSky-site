"use client";
// Stickers and toys can be picked up and left anywhere. "tidy up" sends the cursor to put them back, and to mend the page.
import { brain } from "@/creature/brain";
import { createStore } from "@/lib/store";
import { t } from "@/lib/lang";
import { play } from "@/lib/sound";
import type { Outcome } from "@/agent/agent";
import { desk, hideDesk } from "@/paper/desk";
import { holes, patch, whole } from "@/paper/holes";

const moved = new Map<HTMLElement, [number, number]>();
export const mess = createStore({ count: 0 });
const put = (el: HTMLElement, x: number, y: number) => {
  el.style.setProperty("--dx", `${x.toFixed(1)}px`);
  el.style.setProperty("--dy", `${y.toFixed(1)}px`);
};
let top = 1;

export function mountLoose(): () => void {
  let held: { el: HTMLElement; x: number; y: number; from: [number, number]; live: boolean; lean: number } | null = null;
  const down = (e: PointerEvent) => {
    // On a touch screen a finger is for scrolling.
    if (e.button || e.pointerType === "touch" || e.defaultPrevented || brain.dragging) return;
    const el = (e.target as Element).closest?.<HTMLElement>("[data-loose]");
    if (el) held = { el, x: e.clientX, y: e.clientY, from: moved.get(el) ?? [0, 0], live: false, lean: 0 };
  };
  const move = (e: PointerEvent) => {
    if (!held) return;
    const dx = e.clientX - held.x;
    const dy = e.clientY - held.y;
    if (!held.live) {
      if (Math.hypot(dx, dy) < 6) return;
      held.live = true;
      held.el.dataset.held = "";
      held.el.style.zIndex = String(++top + 3);
      getSelection()?.removeAllRanges();
    }
    held.lean += (Math.max(-14, Math.min(14, e.movementX * 0.9)) - held.lean) * 0.25;
    held.el.style.setProperty("--lean", `${held.lean.toFixed(2)}deg`);
    const at: [number, number] = [held.from[0] + dx, held.from[1] + dy];
    put(held.el, ...at);
    moved.set(held.el, at);
  };
  const up = () => {
    if (!held) return;
    const { el, live } = held;
    held = null;
    if (!live) return;
    delete el.dataset.held;
    el.style.setProperty("--lean", "0deg");
    void play("sticker");
    mess.set({ count: moved.size });
    // The click that ends a drag is not a press.
    const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
    addEventListener("click", eat, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", eat, true), 60);
  };
  const native = (e: DragEvent) => { if ((e.target as Element).closest?.("[data-loose]")) e.preventDefault(); };
  addEventListener("pointerdown", down);
  addEventListener("pointermove", move);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  addEventListener("dragstart", native);
  return () => {
    removeEventListener("pointerdown", down);
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", up);
    removeEventListener("dragstart", native);
  };
}

export async function tidy(signal: AbortSignal): Promise<Outcome> {
  const all = [...moved].filter(([el]) => el.isConnected);
  const torn = holes.get().list.filter((h) => !h.shut);
  const bare = desk.get().on;
  if (bare) hideDesk();
  if (!all.length && !torn.length) return { status: "Done", line: bare ? "" : t().tidyNone };
  let n = 0;
  brain.haste = 0.7;
  for (const h of torn) {
    if (signal.aborted) break;
    const spot = () => ({ x: h.x + h.side / 2 - scrollX, y: h.y + h.side / 2 - scrollY });
    if (spot().y > 0 && spot().y < innerHeight && brain.ready && !brain.reduced) { await brain.pointAt(spot, 110); if (signal.aborted) break; brain.tap(); void play("sticker", 0.6); }
    patch(h.id);
    n++;
  }
  const mended = n;
  for (const [el, [dx, dy]] of all) {
    if (signal.aborted) break;
    const r = el.getBoundingClientRect();
    const seen = r.bottom > 0 && r.top < innerHeight && brain.ready && !brain.reduced;
    if (seen) {
      const grip = () => { const b = el.getBoundingClientRect(); return { x: b.left + b.width * 0.55, y: b.top + b.height * 0.55 }; };
      await brain.pointAt(grip, 110);
      if (signal.aborted) break;
      brain.tap();
      el.dataset.held = "";
      const ms = Math.min(420, 140 + Math.hypot(dx, dy) * 0.45);
      const t0 = performance.now();
      brain.trace(grip, 110);
      await new Promise<void>((done) => {
        const f = () => {
          const k = Math.min(1, (performance.now() - t0) / ms);
          const e = 1 - (1 - k) ** 3;
          put(el, dx * (1 - e), dy * (1 - e));
          if (k < 1) requestAnimationFrame(f);
          else done();
        };
        f();
      });
      delete el.dataset.held;
      void play("sticker", 0.6);
    } else put(el, 0, 0);
    el.style.zIndex = "";
    moved.delete(el);
    n++;
  }
  brain.haste = 0;
  mess.set({ count: moved.size });
  const back = all.slice(0, n - mended);
  const undo = !back.length ? undefined : () => { for (const [el, at] of back) { put(el, ...at); moved.set(el, at); } mess.set({ count: moved.size }); };
  if (n < all.length + torn.length) return { status: "Partly done", line: t().tidyPart(n, all.length + torn.length), undo };
  return { status: "Done", line: t().tidyAll(n), undo };
}

export function forget() {
  for (const el of moved.keys()) { put(el, 0, 0); el.style.zIndex = ""; }
  moved.clear();
  hideDesk();
  whole();
  mess.set({ count: 0 });
}
