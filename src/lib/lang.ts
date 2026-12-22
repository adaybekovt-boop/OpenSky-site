"use client";
import { en, type Copy } from "@/data/copy.en";
import { ru } from "@/data/copy.ru";
import { createStore, useStore } from "./store";

export type Lang = "en" | "ru";
const COPY: Record<Lang, Copy> = { en, ru };
/** The page is delivered in English and turned before anything is built. */
export const lang = createStore<{ now: Lang }>({ now: "en" });
export const t = () => COPY[lang.get().now];
export const useT = () => COPY[useStore(lang, (l) => l.now)];
export const useLang = () => useStore(lang, (l) => l.now);
export const other = (): Lang => (lang.get().now === "en" ? "ru" : "en");

export function duration(s: number): string {
  const [h, m, r] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  return t().span(h, m, r) || t().span(0, 0, 1).replace("1", "0");
}

/** Makes a language the page's own: the document says so, the address says so, and the next visit starts there. */
export function keep(next: Lang) {
  document.documentElement.lang = next;
  document.title = COPY[next].title;
  try { localStorage.setItem("lang", next); } catch { /* private window */ }
  try { history.replaceState(history.state, "", `?${next}${location.hash}`); } catch { /* sandboxed */ }
}

/** The Cyrillic letters are a file of their own. Resolves when they are there, or when waiting stops making sense. */
export const letters = (to: Lang) => (to === "en" ? Promise.resolve() : Promise.race([document.fonts.load('800 20px Flex', "Я").then(() => {}, () => {}), new Promise<void>((r) => setTimeout(r, 1500))]));

const QWERTY = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const JCUKEN = "ёйцукенгшщзхъфывапролджэячсмитьбю";
/** What the same keys would have typed on the other keyboard layout. */
export function relayout(s: string): string {
  const [from, to] = /[а-яё]/i.test(s) ? [JCUKEN, QWERTY] : [QWERTY, JCUKEN];
  return [...s.toLowerCase()].map((c) => to[from.indexOf(c)] ?? c).join("");
}
export const cyrillic = (s: string) => /[а-яё]/i.test(s);
