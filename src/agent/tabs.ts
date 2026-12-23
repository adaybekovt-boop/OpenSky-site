"use client";
import { brain } from "@/creature/brain";
import { createStore } from "@/lib/store";
import { reveal } from "@/lib/scroll";
import { lang, t } from "@/lib/lang";
import { play } from "@/lib/sound";
import { pause } from "./hand";
import type { Outcome } from "./agent";

export type Tab = { id: number; title: string; ru: string; site: string };
export const titleOf = (x: Tab) => (lang.get().now === "ru" ? x.ru : x.title);
const LIST = `
gmail|Inbox (4,182)|Входящие (4 182)
youtube|How to fold a fitted sheet|Как сложить простыню на резинке
youtube|How to fold a fitted sheet (slower)|Как сложить простыню на резинке (медленно)
web|is it normal for cats to|нормально ли что кот
web|Flights to Lisbon, 1 adult|Билеты в Лиссабон, 1 взрослый
web|Flights to Lisbon, 1 adult|Билеты в Лиссабон, 1 взрослый
docs|Untitled document|Документ без названия
web|OpenSky|OpenSky
stackoverflow|How do I exit Vim|Как выйти из Vim
youtube|Raccoon opens fridge, closes fridge|Енот открыл холодильник, закрыл холодильник
docs|Budget FINAL 2|Бюджет ФИНАЛ 2
shop|Cart (1)|Корзина (1)
web|webp to png|webp в png
maps|Pharmacy open now|Аптека рядом круглосуточно
github|Pull request, 214 files changed|Pull request, 214 файлов
reddit|Anyone else’s dishwasher hum in B flat|У кого ещё посудомойка гудит в си-бемоль
gov|Tax return, step 3 of 19|Налоговая декларация, шаг 3 из 19
wikipedia|Capybara|Капибара
youtube|Vim in 100 seconds|Vim за 100 секунд
calendar|Dentist, moved again|Стоматолог, опять перенёс
web|New Tab|Новая вкладка
web|How many tabs is too many|Сколько вкладок — это слишком много`;
export const ALL: Tab[] = LIST.trim().split("\n").map((l, id) => { const [site, title, ru] = l.split("|"); return { id, site, title, ru }; });
export const START = ALL.findIndex((t) => t.title === "OpenSky");

/** What is open when you come. The race opens the rest. */
export const FEW = ALL.slice(0, 9);

export const tabs = createStore<{ open: Tab[]; active: number }>({ open: FEW, active: START });
const history: Tab[][] = [];
let nextId = ALL.length;

export const activate = (id: number) => tabs.set({ active: id });
export const elOf = (id: number) => document.querySelector<HTMLElement>(`[data-tab="${id}"]`);

/** Throws one tab off the heap. False if it is already gone. */
export function toss(id: number, n: number): boolean {
  const el = elOf(id);
  if (!el || !tabs.get().open.some((x) => x.id === id)) return false;
  flick(el, n);
  drop([id]);
  return true;
}

/** Flicks something off the page: a copy flies, the real one is gone at once. */
export function flick(el: HTMLElement, n: number) {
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
  if (!ids.length) return { status: "Done", line: t().tab.none(what) };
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
  if (n < ids.length) return { status: "Partly done", line: t().tab.part(n, ids.length), undo };
  return { status: "Done", line: t().tab.closed(n, tabs.get().open.length), undo };
}

export const tabCommands = {
  duplicates(s: AbortSignal) {
    const seen = new Set<string>();
    const ids = tabs.get().open.filter((t) => { const k = t.site + t.title; const dup = seen.has(k); seen.add(k); return dup; }).map((t) => t.id);
    return close(ids, t().tab.duplicates, s);
  },
  site: (site: string, label: string, s: AbortSignal) => close(tabs.get().open.filter((t) => t.site === site).map((t) => t.id), t().tab.of(label), s),
  word: (w: string, s: AbortSignal) => close(tabs.get().open.filter((t) => `${t.title}\n${t.ru}`.toLowerCase().includes(w.toLowerCase()) || t.site === w.toLowerCase()).map((t) => t.id), t().tab.with(w), s),
  others: (s: AbortSignal) => close(tabs.get().open.filter((t) => t.id !== tabs.get().active).map((t) => t.id), t().tab.others, s),
  all: (s: AbortSignal) => close(tabs.get().open.map((x) => x.id), t().tab.all, s),
  current: (s: AbortSignal) => close([tabs.get().active].filter((i) => i >= 0), t().tab.all, s),
  async reopen(): Promise<Outcome> {
    const before = history.pop();
    if (!before) return { status: "Done", line: t().tab.fresh };
    const now = tabs.get().open;
    await reveal("tabs");
    restore(before);
    return { status: "Done", line: t().tab.back(before.length - now.length, before.length), undo: () => restore(now) };
  },
  async open(): Promise<Outcome> {
    const before = tabs.get().open;
    await reveal("tabs");
    const x = { id: nextId++, title: "New Tab", ru: "Новая вкладка", site: "web" };
    tabs.set({ open: [...before, x], active: x.id });
    return { status: "Done", line: t().tab.now(before.length + 1), undo: () => restore(before) };
  },
  step(d: 1 | -1): Outcome {
    const { open, active } = tabs.get();
    if (!open.length) return { status: "Done", line: t().tab.empty };
    const next = open[(open.findIndex((x) => x.id === active) + d + open.length) % open.length];
    activate(next.id);
    return { status: "Done", line: t().tab.on(titleOf(next)) };
  },
  list(): Outcome {
    const { open } = tabs.get();
    const yt = open.filter((t) => t.site === "youtube").length;
    return { status: "Done", line: t().tab.list(open.length, yt) };
  },
};
