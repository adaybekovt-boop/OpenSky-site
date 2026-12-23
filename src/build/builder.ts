"use client";
// The cursor puts the page together. Everything marked data-build waits, invisible, until it has been placed:
// by the cursor if it can get there in time, by itself if you scroll faster than it can fly.
import { brain } from "@/creature/brain";
import { createStore } from "@/lib/store";
import { play } from "@/lib/sound";
import { rowsOf } from "@/type/engine";

type Kind = "letters" | "toy" | "stick" | "doodle" | "pile";
type Item = { el: HTMLElement; kind: Kind; since: number };
export const site = createStore<{ phase: "blank" | "building" | "live" }>({ phase: "blank" });

const PATIENCE = 1000; // ms a visible thing may wait for the cursor
const WAITING = "[data-build]:not([data-placed]):not([data-queued])";
let queue: Item[] = [];
let working = false;
let looked = 0;
let scrolled = -1;
let rush = false;
let halted: (() => void) | null = null;
let gate: Promise<void> | null = null;
let slapped = 0;
/** True while a command is using the cursor. */
let borrowed = false;

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const root = () => document.documentElement;
const box = (el: Element) => el.getBoundingClientRect();
const onScreen = (r: DOMRect) => r.width > 0 && r.bottom > 0 && r.top < innerHeight;

function cue() {
  const t = performance.now();
  if (t - slapped < 90) return;
  slapped = t;
  void play("sticker", 0.4);
}

export function place(el: HTMLElement, quiet = false) {
  if (el.dataset.placed !== undefined) return;
  el.dataset.placed = "";
  delete el.dataset.queued;
  if (el.dataset.build === "letters" || el.dataset.build === "pile") el.querySelectorAll<HTMLElement>("[data-c],[data-drop]").forEach((l) => (l.dataset.on = ""));
  if (!quiet) cue();
}

/** Runs `step` every frame from 0 to 1. Stops short if the cursor is needed elsewhere. */
export function run(ms: number, step: (k: number) => void): Promise<void> {
  let last = performance.now();
  let spent = 0;
  return new Promise((done) => {
    const f = () => {
      const now = performance.now();
      if (!gate) spent += now - last; // stopped time does not count
      last = now;
      const k = Math.min(1, spent / ms);
      step(k);
      if (k < 1) requestAnimationFrame(f);
      else done();
    };
    f();
  });
}

let frame: HTMLElement | null = null;
/** The selection rectangle it drags out. */
function marquee(l: number, t: number, r: number, b: number) {
  frame ??= document.querySelector<HTMLElement>(".marquee");
  if (!frame) return;
  frame.style.cssText = `opacity:1;left:${Math.min(l, r)}px;top:${Math.min(t, b)}px;width:${Math.abs(r - l)}px;height:${Math.abs(b - t)}px`;
}
const unmarquee = () => { if (frame) frame.style.opacity = "0"; };

const hand = () => (innerWidth < 700 ? 74 : 116);

async function letters(el: HTMLElement) {
  for (const row of rowsOf(el)) {
    const b = row.box();
    let k = 0;
    const left = row.letters.map((l) => l.querySelector<HTMLElement>("[data-c]")!);
    const tip = () => { const q = row.box(); return { x: q.left + (q.right - q.left) * k, y: q.top + (q.bottom - q.top) * (0.1 + 0.9 * k) }; };
    await brain.pointAt(tip, hand());
    if (borrowed) return;
    brain.trace(tip, hand());
    await run(rush ? 90 : Math.min(270, 120 + row.letters.length * 13), (v) => {
      k = v;
      const q = tip();
      marquee(b.left, row.box().top, q.x, q.y);
      while (left.length && box(left[0]).left < q.x - 4) { left.shift()!.dataset.on = ""; cue(); }
    });
    left.forEach((l) => (l.dataset.on = ""));
  }
  unmarquee();
}

/** Draws an outline with the tip, then the thing pops into it. */
async function trace(path: SVGPathElement, ms: number) {
  const total = path.getTotalLength();
  const m = () => path.getScreenCTM()!;
  let k = 0;
  const tip = () => { const p = path.getPointAtLength(total * k).matrixTransform(m()); return { x: p.x, y: p.y }; };
  // The stroke keeps its width at any size, which makes the browser count dashes in screen pixels.
  const c = m();
  const px = total * Math.hypot(c.a, c.b) + 2;
  path.style.strokeDasharray = `${px}`;
  path.style.strokeDashoffset = `${px}`;
  await brain.pointAt(tip, hand());
  if (borrowed) return;
  brain.trace(tip, hand());
  path.style.visibility = "visible";
  await run(ms, (v) => { k = v; path.style.strokeDashoffset = `${px * (1 - v)}`; });
  path.style.strokeDasharray = "none"; // whole at any size from here on
}

async function pile(el: HTMLElement) {
  const all = [...el.querySelectorAll<HTMLElement>("[data-drop]")];
  let k = 0;
  const tip = () => { const r = box(el); return { x: r.left + r.width * (0.5 + 0.44 * Math.sin(k * 11)), y: r.top + r.height * (0.08 + 0.84 * k) }; };
  await brain.pointAt(tip, hand());
  if (borrowed) return;
  brain.trace(tip, hand());
  let n = 0;
  await run(rush ? 300 : 850, (v) => { k = v; while (n < all.length * v) { all[n++].dataset.on = ""; cue(); } });
}

async function put(it: Item) {
  const { el, kind } = it;
  if (kind === "letters") await letters(el);
  else if (kind === "pile") await pile(el);
  else if ((kind === "toy" || kind === "doodle") && !rush) await trace(el.querySelector<SVGPathElement>("svg.sketch path")!, kind === "toy" ? 150 : 240);
  else await brain.pointAt(() => { const r = box(el); return { x: r.left + r.width * 0.55, y: r.top + r.height * 0.6 }; }, hand());
  if (!borrowed) brain.tap();
  place(el);
}

async function work() {
  working = true;
  brain.haste = 0.42;
  while (queue.length) {
    if (gate) await gate;
    if (borrowed) break;
    rush = queue.length > 7 && site.get().phase === "live";
    brain.haste = rush ? 0.28 : 0.42;
    const it = queue.shift()!;
    if (it.el.dataset.placed !== undefined || !it.el.isConnected) continue;
    if (!onScreen(box(it.el))) { place(it.el, true); continue; }
    brain.mood = "busy";
    await put(it);
  }
  unmarquee();
  brain.haste = 0;
  working = false;
  if (!borrowed) {
    brain.mood = "awake";
    void brain.goHome();
  }
}

/** Looks for things that have come into view. Called every frame, does its work a few times a second. */
export function tickBuilder() {
  const now = performance.now();
  const { phase } = site.get();
  if (phase === "blank" || gate) return;
  const moved = Math.abs(scrollY - scrolled) > 24;
  if (moved || now - looked > 200) {
    looked = now;
    scrolled = scrollY;
    // Before you scroll, and at the very end, all of the window counts.
    const edge = innerHeight * (scrollY < 4 || scrollY + innerHeight > root().scrollHeight - 40 ? 1 : 0.9);
    for (const el of document.querySelectorAll<HTMLElement>(WAITING)) {
      const r = box(el);
      if (!r.width && !r.height) continue;
      if (r.bottom < 0) { place(el, true); continue; }
      if (r.top > edge) continue;
      if (brain.reduced || !brain.ready) { place(el, true); continue; }
      el.dataset.queued = "";
      queue.push({ el, kind: el.dataset.build as Kind, since: now });
    }
  }
  if (phase === "live") {
    queue = queue.filter((it) => {
      if (now - it.since < PATIENCE && !borrowed) return true;
      place(it.el);
      return false;
    });
  }
  if (queue.length && !working && !borrowed) void work();
}

/** A command needs the cursor: the rest of the page finishes itself. */
export function borrow(on: boolean) {
  borrowed = on;
  if (on) { brain.haste = 0; unmarquee(); }
}
export const busy = () => working;

const idle = () => new Promise<void>((done) => { const f = () => { if (!working && !queue.length) done(); else setTimeout(f, 40); }; f(); });

/** Lays the wallpaper: drags a rectangle from one corner of the window to the other. */
async function flood() {
  const el = document.querySelector<HTMLElement>(".flood")!;
  const land = document.querySelector<HTMLElement>(".land-top");
  let k = 0;
  const e = (v: number) => v * v * (3 - 2 * v);
  const tip = () => ({ x: 10 + (innerWidth - 20) * e(k), y: 10 + (innerHeight - 20) * e(k) });
  await brain.pointAt(tip, hand());
  brain.tap();
  brain.trace(tip, hand());
  el.style.opacity = "1";
  site.set({ phase: "building" });
  if (land) Object.assign(land.style, { visibility: "visible", clipPath: "inset(10px 100% 100% 10px)" });
  await run(460, (v) => {
    k = v;
    const p = tip();
    el.style.clipPath = `inset(10px ${innerWidth - p.x}px ${innerHeight - p.y}px 10px)`;
    if (land) land.style.clipPath = `inset(10px ${innerWidth - p.x}px ${Math.max(0, land.offsetHeight - p.y)}px 10px)`;
    marquee(10, 10, p.x, p.y);
  });
  if (land) land.style.visibility = land.style.clipPath = "";
  unmarquee();
  delete root().dataset.blank;
  el.style.opacity = "0";
  brain.tap();
}

/** From a white screen to a page. `from` is the button it comes out of. */
export async function build(from: () => DOMRect | undefined) {
  brain.born = true;
  if (brain.reduced) { delete root().dataset.blank; site.set({ phase: "live" }); return; }
  brain.haste = 0.8;
  const r = from();
  Object.assign(brain, { x: r ? r.left + r.width / 2 : innerWidth / 2, y: r ? r.top + r.height / 2 : 30, size: 10, rot: 0 });
  const big = Math.min(innerWidth * 0.42, innerHeight * 0.36, 330);
  await brain.moveTo(() => ({ x: innerWidth / 2, y: innerHeight * 0.52, size: big, rot: 0 }));
  brain.tap();
  await wait(300);
  brain.shutEyes();
  await wait(220);
  if (gate) await gate;
  brain.haste = 0.6;
  brain.mood = "busy";
  await flood();
  brain.haste = 0;
  site.set({ phase: "building" });
  looked = 0;
  scrolled = -1;
  tickBuilder();
  await idle();
  site.set({ phase: "live" });
}

/** Takes everything down again. */
export async function tear() {
  site.set({ phase: "blank" });
  queue = [];
  const all = [...document.querySelectorAll<HTMLElement>("[data-placed]")].filter((el) => onScreen(box(el)));
  if (!brain.reduced) {
    cue();
    await Promise.all(all.map((el, i) => el.animate([{}, { translate: `${(i % 2 ? 1 : -1) * 30}px ${innerHeight * 1.1}px`, rotate: `${(i % 3 - 1) * 40}deg` }], { duration: 420, delay: Math.min(i * 14, 260), easing: "cubic-bezier(.5,0,.9,.6)", fill: "forwards" }).finished));
  }
  for (const el of document.querySelectorAll<HTMLElement>("[data-placed],[data-queued]")) {
    delete el.dataset.placed;
    delete el.dataset.queued;
    el.getAnimations().forEach((a) => a.cancel());
  }
  document.querySelectorAll<HTMLElement>("[data-on]").forEach((l) => delete l.dataset.on);
  document.querySelectorAll<SVGPathElement>("svg.sketch path").forEach((p) => (p.style.visibility = ""));
  root().dataset.blank = "";
}

/** Stop, in the middle of building. */
export function halt(): boolean {
  if (site.get().phase !== "building" && !(site.get().phase === "blank" && brain.mood === "busy")) return false;
  if (gate) return false;
  gate = new Promise((r) => (halted = r));
  brain.mood = "awake";
  return true;
}
export function resume() {
  const go = halted;
  gate = halted = null;
  go?.();
}
