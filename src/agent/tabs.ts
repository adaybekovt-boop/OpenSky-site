"use client";
import { brain } from "@/creature/brain";
import { createStore } from "@/lib/store";
import { reveal } from "@/lib/scroll";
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
dev|localhost:3000
docs|Untitled document
web|OpenSky
wikipedia|List of lists of lists
stackoverflow|How do I exit Vim
youtube|Raccoon opens fridge, closes fridge
docs|Budget FINAL
docs|Budget FINAL 2
web|Weather
shop|Cart (1)
dev|localhost:3000
web|Banana bread, 47 comments
web|New Tab
web|webp to png
maps|Pharmacy open now
web|webp to png
github|Pull request, 214 files changed
web|Washing machine manual, p. 61
youtube|10 hours of rain
web|Weather
reddit|Anyone else’s dishwasher hum in B flat
web|New Tab
gov|Tax return, step 3 of 19
wikipedia|Capybara
translate|Translate
dev|localhost:3001
youtube|Vim in 100 seconds
web|Airport Wi-Fi: you are connected
docs|Untitled document
calendar|Dentist, moved again
web|New Tab
web|Flights to Lisbon, 1 adult
music|Rain (10 hours) (remastered)
web|How many tabs is too many
shop|Session expired`;
export const ALL: Tab[] = LIST.trim().split("\n").map((l, id) => { const [site, title] = l.split("|"); return { id, site, title }; });
const START = ALL.findIndex((t) => t.title === "OpenSky");

export const tabs = createStore<{ open: Tab[]; active: number; leaving: number }>({ open: ALL, active: START, leaving: -1 });
const history: Tab[][] = [];
let nextId = ALL.length;

export const activate = (id: number) => tabs.set({ active: id });
export const elOf = (id: number) => document.querySelector(`[data-tab="${id}"]`);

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
    // A few it closes one by one; a lot it sweeps through.
    for (const id of ids) {
      if (signal.aborted) break;
      const el = elOf(id);
      if (!el) continue;
      await brain.pointAt(() => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(120, r.height * 0.3) }; }, 104);
      if (signal.aborted) break;
      brain.tap();
      tabs.set({ leaving: id });
      await pause(ids.length > 12 ? 24 : 80);
      drop([id]);
      n++;
    }
    tabs.set({ leaving: -1 });
  }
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
