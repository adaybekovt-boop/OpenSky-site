"use client";
// The page is a jacket with the other language underneath. While it opens, the old page is a still copy lying on top
// of the new one, and a wedge is cut out of it with its point at the slider.
import { flushSync } from "react-dom";
import { brain } from "@/creature/brain";
import { stage } from "@/creature/stage";
import { keep, lang, letters, type Lang } from "@/lib/lang";
import { tooth } from "@/lib/sound";

type P = { x: number; y: number };
const STEPS = 22;
const TOOTH = 13; // px of zipper per click
let ghost: HTMLElement | null = null;
let was: Lang = "en";
let rest: P = { x: 0, y: 0 };
let at: P = { x: 0, y: 0 };
let heard = 0;
let busy = false;

const handle = () => document.querySelector<HTMLElement>(".zip");
const seam = () => document.querySelector<SVGSVGElement>(".seam");
export const zipping = () => busy || !!ghost;

/** Where the slider hangs when nobody is pulling it. */
function hang(): P {
  const el = handle();
  if (!el) return { x: innerWidth / 2, y: 0 };
  const r = el.getBoundingClientRect();
  if (!r.width || r.bottom < 0) return { x: innerWidth * 0.62, y: 0 }; // scrolled away on a phone: it comes from the edge
  return { x: r.left + r.width / 2, y: r.top + 14 };
}

/** A still copy of what can be seen, without anything the page looks for. */
function copy(): HTMLElement {
  const layer = document.createElement("div");
  layer.className = "ghost";
  layer.inert = true;
  layer.setAttribute("aria-hidden", "true");
  for (const el of document.querySelectorAll<HTMLElement>(".holes, main > section, .bar, .shot")) {
    const r = el.getBoundingClientRect();
    if (!el.matches(".holes") && (!r.width || r.bottom < 0 || r.top > innerHeight)) continue;
    const c = el.cloneNode(true) as HTMLElement;
    const shot = el.classList.contains("shot");
    if (el.classList.contains("holes")) c.style.cssText = `position:absolute;left:${-scrollX}px;top:${-scrollY}px`;
    else     c.style.cssText += shot ? `;top:${el.offsetTop - scrollY}px` : `;position:absolute;margin:0;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    for (const x of [c, ...c.querySelectorAll<HTMLElement>("*")]) {
      if (x.dataset?.build !== undefined && x.dataset.placed === undefined) x.style.visibility = "hidden";
      for (const a of ["id", "data-build", "data-queued", "data-tab", "data-perch", "data-toy", "data-loose-id"]) x.removeAttribute(a);
      if (x instanceof HTMLImageElement) { x.loading = "eager"; x.decoding = "sync"; }
    }
    const pics = el.querySelectorAll("canvas");
    c.querySelectorAll("canvas").forEach((x, i) => {
      if (pics[i].dataset.hole !== undefined) { if (pics[i].width) x.getContext("2d")?.drawImage(pics[i], 0, 0); }
      else if (pics[i].dataset.up === undefined || !stage.view?.(x)) x.remove();
    });
    layer.append(c);
  }
  return layer;
}

/** Puts the old page on top and turns the one underneath. */
function open(to: Lang) {
  was = lang.get().now;
  rest = hang();
  at = { ...rest };
  heard = 0;
  // Whatever you were looking at stays where it is, however long the other language is.
  const here = [...document.querySelectorAll<HTMLElement>("main > section")].find((s) => s.getBoundingClientRect().bottom > innerHeight * 0.4);
  const y = here?.getBoundingClientRect().top ?? 0;
  ghost = copy();
  document.body.append(ghost);
  document.documentElement.dataset.zip = "";
  flushSync(() => lang.set({ now: to }));
  if (here) scrollBy({ top: here.getBoundingClientRect().top - y, behavior: "instant" });
  draw(rest, 0);
}

function close() {
  ghost?.remove();
  ghost = null;
  delete document.documentElement.dataset.zip;
  const el = handle();
  if (el) el.style.transform = "";
}

/** Cuts the wedge: point at `p`, `wide` px open on each side at the top. */
function draw(p: P, wide: number) {
  if (!ghost) return;
  const far = innerWidth * 4;
  const l: string[] = [];
  const r: string[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const k = i / STEPS;
    const y = p.y * k;
    const mid = rest.x + (p.x - rest.x) * k ** 1.5;
    const half = wide * (1 - k) ** 1.3;
    l.push(`${(mid - half).toFixed(1)}px ${y.toFixed(1)}px`);
    r.unshift(`${(mid + half).toFixed(1)}px ${y.toFixed(1)}px`);
  }
  const end = Math.max(innerHeight, p.y) + 20;
  ghost.style.clipPath = `polygon(evenodd, ${-far}px 0px, ${l.join(",")}, ${r.join(",")}, ${far}px 0px, ${far}px ${end}px, ${-far}px ${end}px)`;
  const s = seam();
  if (s) {
    const line = (a: string[]) => `M${a.map((q) => q.replaceAll("px", "")).join("L")}`;
    const both = line(l) + line(r);
    s.querySelectorAll(".seam-open").forEach((e) => e.setAttribute("d", both));
    const shut = Math.max(0, Math.min(1, (performance.now() - began) / 200));
    s.querySelectorAll(".seam-shut").forEach((e) => e.setAttribute("d", p.y < innerHeight ? `M${p.x.toFixed(1)} ${p.y.toFixed(1)}V${(p.y + (innerHeight + 20 - p.y) * shut).toFixed(1)}` : ""));
  }
  const el = handle();
  if (el) el.style.transform = `translate(${(p.x - rest.x).toFixed(1)}px, ${(p.y - rest.y).toFixed(1)}px)`;
  const moved = Math.hypot(p.x - at.x, p.y - at.y);
  el?.style.setProperty("--swing", `${Math.max(-40, Math.min(40, (at.x - p.x) * 2.4)).toFixed(1)}deg`);
  heard += moved;
  if (heard > TOOTH) { heard %= TOOTH; tooth(0.8 + Math.min(1, moved / 60) * 0.7); }
  at = p;
}
let began = 0;
/** The further it is pulled, the wider it falls open. */
const gape = (y: number) => Math.min(innerWidth * 0.4, Math.max(0, y - rest.y) * 0.62);

function run(ms: number, step: (k: number) => void): Promise<void> {
  const t0 = performance.now();
  return new Promise((done) => {
    const f = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      step(k);
      if (k < 1) requestAnimationFrame(f);
      else done();
    };
    f();
  });
}
const smooth = (k: number) => k * k * (3 - 2 * k);

/** Both halves fly off to the sides and the slider is back at the top, with the other language on it. */
async function fling() {
  const from = { ...at };
  const wide = gape(from.y);
  await run(420, (k) => {
    const e = k * k;
    draw({ x: from.x, y: from.y + (innerHeight * 2.4 - from.y) * e }, wide + (innerWidth * 2.8 - wide) * e);
  });
  close();
  keep(lang.get().now);
  handle()?.animate([{ translate: "0 -130px" }, { translate: "0 12px", offset: 0.55 }, { translate: "0 0" }], { duration: 520, easing: "cubic-bezier(.3,0,.3,1)" });
}

/** The cursor takes the slider and pulls. Resolves when the page is in the other language. */
export async function zip(to: Lang) {
  if (lang.get().now === to || zipping()) return;
  busy = true;
  try {
    await letters(to);
    if (brain.reduced) {
      flushSync(() => lang.set({ now: to }));
      keep(to);
      return;
    }
    if (brain.ready) {
      rest = hang();
      await brain.pointAt(() => ({ x: rest.x, y: rest.y + 8 }), innerWidth < 700 ? 96 : 150);
      brain.tap();
    }
    began = performance.now();
    open(to);
    if (brain.ready) brain.trace(() => ({ x: at.x, y: at.y + 8 }), innerWidth < 700 ? 96 : 150);
    const x = rest.x + (innerWidth * 0.5 - rest.x) * 0.8;
    await run(680, (k) => {
      const e = smooth(k);
      const y = rest.y + (innerHeight * 1.02 - rest.y) * e;
      draw({ x: rest.x + (x - rest.x) * e + Math.sin(k * 9) * 9 * k, y }, gape(y));
    });
    const p = { x: at.x, y: at.y - 40 };
    if (brain.ready) brain.trace(() => p, innerWidth < 700 ? 96 : 150);
    await fling();
  } finally {
    busy = false;
    if (ghost) close();
  }
}

/** Your own hand on the slider. Let go early and it closes again. */
export function pull(to: Lang, grip: P) {
  began = performance.now();
  open(to);
  const off = { x: rest.x - grip.x, y: rest.y - grip.y };
  return {
    move(p: P) { const y = Math.max(rest.y, p.y + off.y); draw({ x: p.x + off.x, y }, gape(y)); },
    async drop(): Promise<boolean> {
      busy = true;
      const from = { ...at };
      const far = from.y - rest.y > innerHeight * 0.33;
      if (far) await fling();
      else {
        await run(240, (k) => { const e = 1 - smooth(k); const y = rest.y + (from.y - rest.y) * e; draw({ x: rest.x + (from.x - rest.x) * e, y }, gape(y)); });
        flushSync(() => lang.set({ now: was }));
        close();
      }
      busy = false;
      return far;
    },
  };
}
