"use client";
// You against the cursor, one heap of tabs, both at once: the page really has two cursors.
import { wait } from "@/build/builder";
import { brain } from "@/creature/brain";
import { t } from "@/lib/lang";
import { scrollTo } from "@/lib/scroll";
import { play } from "@/lib/sound";
import { createStore } from "@/lib/store";
import type { Outcome } from "./agent";
import { hideDesk } from "@/paper/desk";
import { ALL, elOf, FEW, START, tabs, toss } from "./tabs";

export const race = createStore<{ phase: "off" | "ready" | "on" | "over"; count: number; you: number; it: number }>({ phase: "off", count: 0, you: 0, it: 0 });
let rested = 0;
// An odd number, so somebody wins.
const HEAP = ALL.slice(0, 21);

/** You got this one. */
export function take(id: number) {
  if (race.get().phase !== "on" || !toss(id, race.get().you)) return;
  race.set({ you: race.get().you + 1 });
  void play("sticker", 0.6);
}

export async function runRace(signal: AbortSignal): Promise<Outcome> {
  clearTimeout(rested);
  hideDesk();
  const before = tabs.get().open.length ? tabs.get().open : FEW;
  tabs.set({ open: HEAP, active: START });
  race.set({ phase: "ready", count: 3, you: 0, it: 0 });
  const ready = brain.ready && !brain.reduced;
  const pile = () => document.querySelector(".pile")!.getBoundingClientRect();
  // The whole heap has to be in reach, clear of the capsule. On a phone the score sits right above it.
  const { top, height } = pile();
  const stacked = document.querySelector(".tabs-side")!.getBoundingClientRect().bottom <= top;
  const goal = stacked ? innerHeight - height - 12 : Math.max(84, (innerHeight - height) / 2);
  if (Math.abs(top - goal) > 24) { scrollTo(scrollY + top - goal); await wait(brain.reduced ? 0 : 620); }
  if (ready) await brain.pointAt(() => ({ x: pile().left - 6, y: pile().top + pile().height * 0.45 }), 130);
  for (let n = 3; n && !signal.aborted; n--) {
    race.set({ phase: "ready", count: n, you: 0, it: 0 });
    brain.tap();
    void play("sticker", 0.6);
    await wait(520);
  }
  if (!signal.aborted) race.set({ phase: "on" });
  while (!signal.aborted && tabs.get().open.length) {
    const open = tabs.get().open;
    // It goes for something near, the way a hand does.
    const near = open.map((x) => { const r = elOf(x.id)?.getBoundingClientRect(); return { id: x.id, r, d: r ? Math.hypot(r.left + r.width / 2 - brain.x, r.top + r.height / 2 - brain.y) : 1e9 }; }).sort((a, b) => a.d - b.d);
    const next = near[Math.floor(Math.random() * Math.min(4, near.length))];
    if (ready && next.r) {
      let p = { x: 0, y: 0 };
      brain.haste = 0.62;
      await brain.pointAt(() => { const r = elOf(next.id)?.getBoundingClientRect(); return (p = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : p.x ? p : { x: next.r!.left, y: next.r!.top }); }, 104);
    } else await wait(420);
    if (signal.aborted) break;
    brain.tap();
    const { you, it } = race.get();
    if (!toss(next.id, it)) { await wait(120); continue; } // you were quicker
    race.set({ it: it + 1 });
    void play("sticker", 0.4);
    // It holds back when it is ahead and hurries when it is not, so it stays a race.
    await wait(Math.max(40, Math.min(800, 430 + (it + 1 - you) * 85)));
  }
  brain.haste = 0;
  const { you, it } = race.get();
  const undo = () => { race.set({ phase: "off" }); tabs.set({ open: before, active: before[0]?.id ?? -1 }); };
  if (signal.aborted) {
    undo();
    return { status: "Partly done", line: t().race.stopped(you, it) };
  }
  race.set({ phase: "over" });
  rested = window.setTimeout(() => { if (race.get().phase === "over") undo(); }, 9000);
  if (you > it) brain.mood = "puzzled";
  else { brain.cheese = true; setTimeout(() => { brain.cheese = false; }, 1900); }
  return { status: "Done", line: you > it ? t().race.won(you, it) : t().race.lost(you, it), undo };
}
