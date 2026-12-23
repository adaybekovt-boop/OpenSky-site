"use client";
// The first headline is a text field. Whatever you write there is in the address, so the page is built with your words
// for whoever opens the link.
import table from "@/data/advances.json";
import { report, type Outcome } from "@/agent/agent";
import { run as over, wait } from "@/build/builder";
import { brain } from "@/creature/brain";
import { cyrillic, letters, t } from "@/lib/lang";
import { scrollTo } from "@/lib/scroll";
import { play } from "@/lib/sound";
import { createStore } from "@/lib/store";

export const MOST = 26;
export const headline = createStore({ text: "", open: false });
const KNOWN = new Set(Object.keys(table.adv));
/** Capitals the headline has letters for. */
export const clean = (s: string) => [...s.toUpperCase().replace(/\s+/g, " ").trimStart()].filter((c) => KNOWN.has(c)).slice(0, MOST).join("");

/** The words over as few lines as look right, as even as they go. */
export function rowsFor(text: string, tall: boolean): string[] {
  const words = text.trim().split(" ");
  const n = Math.min(words.length, tall ? (text.length > 15 ? 3 : text.length > 7 ? 2 : 1) : text.length > 11 ? 2 : 1);
  let best: string[] = [text.trim()];
  let score = Infinity;
  const split = (rest: string[], left: number, rows: string[]) => {
    if (left === 1) {
      const all = [...rows, rest.join(" ")];
      const longest = Math.max(...all.map((r) => r.length));
      if (longest < score) { score = longest; best = all; }
      return;
    }
    for (let i = 1; i <= rest.length - left + 1; i++) split(rest.slice(i), left - 1, [...rows, rest.slice(0, i).join(" ")]);
  };
  split(words, n, []);
  return best;
}

function address(text: string) {
  try { history.replaceState(history.state, "", text ? `#${new URLSearchParams({ say: text })}` : location.pathname + location.search); } catch { /* sandboxed */ }
}
/** What the link says. Its letters are fetched before anything is built. */
export async function fromAddress() {
  const text = clean(new URLSearchParams(location.hash.slice(1)).get("say") ?? "").trim();
  if (!text) return;
  headline.set({ text });
  if (cyrillic(text)) await letters("ru");
}

export function write(text: string) {
  text = clean(text);
  if (cyrillic(text)) void letters("ru");
  headline.set({ text });
}
function kept(before: string): Outcome {
  const text = headline.get().text.trim();
  headline.set({ text });
  address(text);
  const undo = () => { headline.set({ text: before }); address(before); };
  const link = { label: t().write.copy, done: t().write.copied, run: () => void navigator.clipboard?.writeText(location.href) };
  return { status: "Done", line: "", undo, act: text ? link : undefined };
}

let before = "";
export const begin = () => { before = headline.get().text; headline.set({ open: true }); };
export function end(keep: boolean) {
  headline.set({ open: false });
  if (!keep) headline.set({ text: before });
  else if (headline.get().text.trim() !== before) report(kept(before), headline.get().text);
}

/** "type hello": the cursor writes it. */
export async function dictate(words: string, signal: AbortSignal): Promise<Outcome | null> {
  const text = clean(words).trim();
  if (!text) return null;
  const was = headline.get().text;
  if (cyrillic(text)) await letters("ru");
  if (scrollY > innerHeight * 0.3) { scrollTo(0); await wait(brain.reduced ? 0 : 700); }
  if (brain.ready && !brain.reduced) {
    const tip = () => { const r = [...document.querySelectorAll<HTMLElement>(".hero [data-caret]")].find((e) => e.getClientRects().length)?.getBoundingClientRect(); return r ? { x: r.left, y: r.top + r.height * 0.7 } : { x: innerWidth / 2, y: innerHeight / 2 }; };
    brain.haste = 0.62;
    headline.set({ open: true });
    await brain.pointAt(tip, 128);
    let n = 0;
    await over(text.length * 75, (k) => {
      if (signal.aborted) return;
      const now = Math.max(1, Math.ceil(k * text.length));
      if (now === n) return;
      n = now;
      headline.set({ text: text.slice(0, n) });
      brain.tap();
      void play("sticker", 0.35);
    });
    brain.haste = 0;
    headline.set({ open: false });
  } else headline.set({ text });
  return { ...kept(was), status: signal.aborted ? "Partly done" : "Done" };
}
