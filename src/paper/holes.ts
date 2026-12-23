"use client";
// The page is paper. Cut a shape out of it and the piece falls off, along with whatever was stuck to it. Behind it is the
// wallpaper, which stays where it is while the page scrolls over it.
import { borrow, run } from "@/build/builder";
import { brain } from "@/creature/brain";
import { OUTLINE } from "@/creature/outline";
import { shapeOf, type P } from "@/draw/shape";
import { drawn } from "@/draw/store";
import { play, tooth } from "@/lib/sound";
import { createStore } from "@/lib/store";

/** A box on the page and the outline inside it, both in px. `shut`: a patch is being stuck over it. */
export type Hole = { id: number; d: string; x: number; y: number; side: number; shut?: boolean };
export const holes = createStore<{ list: Hole[] }>({ list: [] });
const MOST = 7;
const gone = new Map<number, HTMLElement[]>();
let made = 0;

const pen = () => document.createElement("canvas").getContext("2d")!;
let probe: CanvasRenderingContext2D | null = null;
const outlines = new Map<number, Path2D>();
/** Whether a point of the screen looks through a hole. */
export function through(x: number, y: number): boolean {
  probe ??= pen();
  return holes.get().list.some((h) => !h.shut && probe!.isPointInPath(outlines.get(h.id)!, x + scrollX - h.x, y + scrollY - h.y));
}

/** Everything that is stuck to the piece goes with it. */
function stuck(path: Path2D, x: number, y: number): HTMLElement[] {
  probe ??= pen();
  return [...document.querySelectorAll<HTMLElement>("main [data-placed]:not([data-build=pile])")].filter((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) return false;
    return [[0.5, 0.5], [0.16, 0.2], [0.84, 0.2], [0.16, 0.8], [0.84, 0.8]].every(([u, v]) => probe!.isPointInPath(path, r.left + r.width * u - x, r.top + r.height * v - y));
  });
}

/** Takes something off the page. The builder puts it back once it is let go of. */
function peel(el: HTMLElement) {
  el.dataset.queued = "";
  delete el.dataset.placed;
  el.querySelectorAll<HTMLElement>("[data-on]").forEach((l) => delete l.dataset.on);
  el.querySelectorAll<SVGPathElement>(".sketch path").forEach((p) => (p.style.visibility = ""));
}

function cut(d: string, x: number, y: number, side: number) {
  const id = ++made;
  const path = new Path2D(d);
  const off = stuck(path, x, y);
  outlines.set(id, path);
  gone.set(id, off);
  if (!brain.reduced) {
    const piece = document.createElement("div");
    piece.className = "piece";
    piece.style.cssText = `left:${x}px;top:${y}px;width:${side}px;height:${side}px`;
    piece.innerHTML = `<i style='clip-path:path("${d}")'></i>`;
    document.body.append(piece);
    const turn = (x + side / 2 < innerWidth / 2 ? -1 : 1) * (24 + (id % 3) * 14);
    const drop: Keyframe[] = [{ transform: "none", easing: "ease-out" }, { transform: `translate(0, -10px) rotate(${turn * 0.12}deg) scale(1.03)`, offset: 0.2, easing: "cubic-bezier(.5,0,.9,.6)" }, { transform: `translate(${turn}px, ${innerHeight * 1.2}px) rotate(${turn}deg)` }];
    const falls = [piece, ...off].map((el) => el.animate(drop, { duration: 860, fill: "forwards" }));
    void falls[0].finished.finally(() => { piece.remove(); off.forEach(peel); falls.forEach((a) => a.cancel()); });
  } else off.forEach(peel);
  const list = [...holes.get().list, { id, d, x: x + scrollX, y: y + scrollY, side }];
  holes.set({ list });
  if (list.length > MOST) patch(list.find((h) => !h.shut)!.id);
  void play("sticker", 0.7);
}

/** Your scissors. A line that does not come back to where it began cuts nothing. */
export function snip(line: P[]) {
  const s = shapeOf(line, 0.34);
  drawn.set({ line: [] });
  if (!s?.closed) return;
  const k = s.side / 100;
  cut(s.path.replace(/[\d.]+/g, (n) => (Number(n) * k).toFixed(1)), s.x - s.side / 2, s.y - s.side / 2, s.side);
}

let biting = false;
/** The cursor cuts out itself, where you pressed. */
export async function bite(x: number, y: number) {
  if (biting) return;
  biting = true;
  const size = Math.max(120, Math.min(230, innerWidth * 0.3, innerHeight * 0.26));
  const side = size * 1.2;
  const from = scrollY;
  const pts = [...OUTLINE, OUTLINE[0]].map(([a, b]): P => [x + a * size, y - b * size]);
  const at = (k: number): P => { const p = pts[Math.min(pts.length - 1, Math.floor(k * pts.length))]; return [p[0], p[1] + from - scrollY]; };
  let k = 0;
  borrow(true);
  if (brain.ready && !brain.reduced) {
    brain.mood = "busy";
    const tip = () => { const p = at(k); return { x: p[0], y: p[1] }; };
    await brain.pointAt(tip, 96);
    brain.trace(tip, 96);
    let teeth = 0;
    await run(460, (v) => {
      k = v;
      drawn.set({ line: pts.slice(0, Math.max(2, Math.ceil(v * pts.length))).map(([a, b]): P => [a, b + from - scrollY]), scissors: true });
      if (v * 16 > teeth) { teeth++; tooth(1.5); }
    });
  }
  drawn.set({ line: [] });
  const f = (n: number) => n.toFixed(1);
  cut(`M${OUTLINE.map(([a, b]) => `${f(side / 2 + a * size)} ${f(side / 2 - b * size)}`).join("L")}Z`, x - side / 2, y + from - scrollY - side / 2, side);
  brain.mood = "awake";
  borrow(false);
  biting = false;
  void brain.goHome();
}

/** Sticks a patch over a hole and lets the builder put back what fell. */
export function patch(id: number) {
  holes.set({ list: holes.get().list.map((h) => (h.id === id ? { ...h, shut: true } : h)) });
  setTimeout(() => {
    holes.set({ list: holes.get().list.filter((h) => h.id !== id) });
    gone.get(id)?.forEach((el) => { if (el.dataset.placed === undefined) delete el.dataset.queued; });
    gone.delete(id);
    outlines.delete(id);
  }, brain.reduced ? 0 : 300);
}

/** The page is new again. */
export function whole() {
  gone.forEach((off) => off.forEach((el) => delete el.dataset.queued));
  gone.clear();
  outlines.clear();
  holes.set({ list: [] });
}
