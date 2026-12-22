"use client";
import { brain } from "@/creature/brain";
import { createStore } from "@/lib/store";
import { reveal } from "@/lib/scroll";
import { play } from "@/lib/sound";
import { pause } from "./hand";
import type { Outcome } from "./agent";

export type Tab = { id: number; title: string; site: string };
const LIST = `
gmail|Inbox (4,182)
youtube|How to fold a fitted sheet
youtube|How to fold a fitted sheet (slower)
web|is it normal for cats to
web|Flights to Lisbon, 1 adult
web|Flights to Lisbon, 1 adult
docs|Untitled document
web|OpenSky
stackoverflow|How do I exit Vim
youtube|Raccoon opens fridge, closes fridge
docs|Budget FINAL 2
shop|Cart (1)
web|webp to png
maps|Pharmacy open now
github|Pull request, 214 files changed
reddit|Anyone else’s dishwasher hum in B flat
gov|Tax return, step 3 of 19
wikipedia|Capybara
youtube|Vim in 100 seconds
calendar|Dentist, moved again
web|New Tab
web|How many tabs is too many`;
export const ALL: Tab[] = LIST.trim().split("\n").map((l, id) => { const [site, title] = l.split("|"); return { id, site, title }; });
const START = ALL.findIndex((t) => t.title === "OpenSky");

export const tabs = createStore<{ open: Tab[]; active: number }>({ open: ALL, active: START });
const history: Tab[][] = [];
let nextId = ALL.length;

export const activate = (id: number) => tabs.set({ active: id });
export const elOf = (id: number) => document.querySelector<HTMLElement>(`[data-tab="${id}"]`);

/** Flicks a tab off the page: a copy flies, the real one is gone at once. */
function flick(el: HTMLElement, n: number) {
  const r = el.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  const ghost = el.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("data-tab");
  ghost.removeAttribute("aria-pressed");
  ghost.setAttribute("aria-hidden", "true");
  ghost.style.cssText += `;position:fixed;margin:0;left:${r.left + r.width / 2 - el.offsetWidth / 2}px;top:${r.top + r.height / 2 - el.offsetHeight / 2}px;width:${el.offsetWidth}px;z-index:18;pointer-events:none;--dx:0px;--dy:0px`;
  document.body.append(ghost);
  const side = r.left + r.width / 2 < innerWidth / 2 ? -1 : 1;
  const out = side < 0 ? -(r.right + 80) : innerWidth - r.left + 80;
  ghost.animate(
    [{ transform: "none" }, { transform: `translate(${out * 0.55}px, ${-160 - (n % 4) * 34}px) rotate(${side * 170}deg)`, easing: "ease-in", offset: 0.5 }, { transform: `translate(${out}px, ${120 + (n % 3) * 60}px) rotate(${side * 380}deg)` }],
    { duration: 620, easing: "ease-out" },
  ).finished.finally(() => ghost.remove());
}

function drop(ids: number[]) {
  const { open, active } = tabs.get();
  const left = open.filter((t) => !ids.includes(t.id));
  const at = open.findIndex((t) => t.id === active);
  const stay = left.some((t) => t.id === active) ? active : (left[Math.min(at, left.length - 1)]?.id ?? -1);
  tabs.set({ open: left, active: stay });
}
const restore = (before: Tab[]) => { tabs.set({ open: before, active: before.some((t) => t.id === tabs.get().active) ? tabs.get().active : before[0]?.id ?? -1 }); };

async function close(ids: number[], what: string, signal: AbortSignal): Promise<Outcome> {
  if (!ids.length) return { status: "Done", line: `No ${what} to close.` };
  const before = tabs.get().open;
  await reveal("tabs");
  let n = 0;
  if (brain.reduced || !brain.ready) {
    drop(ids);
    n = ids.length;
  } else {
    if (ids.length > 6) brain.haste = 0.45;
    // A few it closes one by one; a lot it sweeps through.
    for (const id of ids) {
      if (signal.aborted) break;
      const el = elOf(id);
      if (!el) continue;
      await brain.pointAt(() => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, 104);
      if (signal.aborted) break;
      brain.tap();
      flick(el, n);
      drop([id]);
      void play("sticker", 0.5);
      await pause(ids.length > 12 ? 0 : 70);
      n++;
    }
  }
  brain.haste = 0;
  if (n) history.push(before);
  const undo = n ? () => restore(before) : undefined;
  if (n < ids.length) return { status: "Partly done", line: `Closed ${n} of ${ids.length} before you stopped it.`, undo };
  return { status: "Done", line: `Closed ${n} ${n === 1 ? "tab" : "tabs"}. ${tabs.get().open.length} left.`, undo };
}

export const tabCommands = {
  duplicates(s: AbortSignal) {
    const seen = new Set<string>();
    const ids = tabs.get().open.filter((t) => { const k = t.site + t.title; const dup = seen.has(k); seen.add(k); return dup; }).map((t) => t.id);
    return close(ids, "duplicates", s);
  },
  site: (site: string, label: string, s: AbortSignal) => close(tabs.get().open.filter((t) => t.site === site).map((t) => t.id), `${label} tabs`, s),
  word: (w: string, s: AbortSignal) => close(tabs.get().open.filter((t) => t.title.toLowerCase().includes(w.toLowerCase()) || t.site === w.toLowerCase()).map((t) => t.id), `tabs with “${w}” in the title`, s),
  others: (s: AbortSignal) => close(tabs.get().open.filter((t) => t.id !== tabs.get().active).map((t) => t.id), "other tabs", s),
  all: (s: AbortSignal) => close(tabs.get().open.map((t) => t.id), "tabs", s),
  current: (s: AbortSignal) => close([tabs.get().active].filter((i) => i >= 0), "tabs", s),
  async reopen(): Promise<Outcome> {
    const before = history.pop();
    if (!before) return { status: "Done", line: "Nothing has been closed yet." };
    const now = tabs.get().open;
    await reveal("tabs");
    restore(before);
    return { status: "Done", line: `${before.length - now.length} back. ${before.length} open.`, undo: () => restore(now) };
  },
  async open(): Promise<Outcome> {
    const before = tabs.get().open;
    await reveal("tabs");
    const t = { id: nextId++, title: "New Tab", site: "web" };
    tabs.set({ open: [...before, t], active: t.id });
    return { status: "Done", line: `${before.length + 1} tabs now.`, undo: () => restore(before) };
  },
  step(d: 1 | -1): Outcome {
    const { open, active } = tabs.get();
    if (!open.length) return { status: "Done", line: "There are no tabs." };
    const t = open[(open.findIndex((x) => x.id === active) + d + open.length) % open.length];
    activate(t.id);
    return { status: "Done", line: `On “${t.title}”.` };
  },
  list(): Outcome {
    const { open } = tabs.get();
    const yt = open.filter((t) => t.site === "youtube").length;
    return { status: "Done", line: `${open.length} open, ${yt} of them YouTube.` };
  },
};
