"use client";
// Puts the one drawing into whichever window onto it is on the screen, and tells it what goes on there: your pointer, the
// plush cursor, the volume, the hour. Nothing is drawn while neither is in sight.
import { site } from "@/build/builder";
import { brain } from "@/creature/brain";
import { blurred } from "@/creature/paint";
import { stage } from "@/creature/stage";
import { page, rgb } from "@/lib/sky";
import { play } from "@/lib/sound";
import { loudness, world } from "@/lib/world";
import { Land } from "./land";

const BUSY = "a,button,input,label,p,h1,h2,.toy,[data-loose],.pill,.hud,.zip";
const FLUFF = 0.13; // how much of the height the edge of the cloud bank takes

export function mountLand(): () => void {
  const hosts = [...document.querySelectorAll<HTMLElement>("[data-land]")];
  const canvas = document.createElement("canvas");
  let land: Land | null = null;
  let host: HTMLElement | null = null;
  let gone = false;
  let stale = true; // something changed that a still picture has to show
  let still = false;
  let gust = 0;
  let wait = 0;
  let flip = false;
  let seen = -1;
  let [w, h] = [0, 0];
  const was = { x: 0, y: 0, on: false };

  const fit = () => { stale = true; w = 0; };
  const measure = () => {
    if (!land || !host) return;
    w = host.clientWidth;
    h = host.clientHeight;
    // The line under the headline lies on the cloud, however long it is.
    const text = host.parentElement?.querySelector<HTMLElement>(".what");
    const solid = host.dataset.land === "top" && text ? (host.getBoundingClientRect().bottom - text.getBoundingClientRect().top + 6) / h : 0;
    land.bank = host.dataset.land === "full" ? { solid: 0, fluff: 0, top: false } : { solid, fluff: FLUFF, top: host.dataset.land === "end" };
    land.resize(w, h);
  };

  /** Slow machines get fewer dots, then a picture that stands still. The first frame is spent on starting up. */
  let laps = -1;
  let late = 0;
  const pace = (ms: number) => {
    if (++laps < 1) return;
    late += (ms - late) * (laps < 4 ? 0.5 : 0.12);
    if (laps < 4 || late < 42) return;
    if (late > 160 || land!.scale < 0.6) still = true;
    else land!.scale *= 0.75;
    laps = 0;
    late = 0;
    fit();
  };

  const tick = (dt: number) => {
    if (!land) return;
    let best: HTMLElement | null = null;
    let box: DOMRect | null = null;
    for (const el of hosts) {
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight && r.height) { best = el; box = r; break; }
    }
    if (!best || !box) return;
    if (best !== host) { host = best; host.append(canvas); fit(); }
    if (!w) measure();
    const { hour } = world.get();
    if (hour !== seen) { seen = hour; stale = true; land.page = rgb(page(hour)); }
    // One frame ahead of time, while the page is still white: starting up is the slow part.
    if (canvas.dataset.up !== undefined && !stale && host.dataset.land !== "full" && site.get().phase === "blank") return;
    const spent = land.done();
    if (spent < 0) return;
    if (spent > 0) pace(spent);
    if (still || brain.reduced) {
      if (!stale) return;
      stale = false;
      land.draw(0, hour, 0);
      canvas.dataset.up = "";
      return;
    }
    wait += dt;
    const p = brain.ptr;
    const fast = brain.time - p.moved < 0.4 && p.y > box.top && p.y < box.bottom;
    flip = !flip;
    if (!fast && !brain.flying && flip) return; // grass in the wind is fine at half the rate
    const at = (x: number, y: number) => [(x - box.left) / box.width, (y - box.top) / box.height] as const;
    const step = Math.min(wait, 0.1);
    wait = 0;
    if (fast) land.pass(...at(p.x, p.y), clip(p.vx / h), clip(p.vy / h), 0.075, 0);
    // While it builds it flies past everything ten times over, and the sky should still be there afterwards.
    if (brain.ready && brain.size > 4 && site.get().phase !== "building") {
      const [vx, vy] = [(brain.x - was.x) / step / h, (brain.y - was.y) / step / h];
      if (was.on && Math.hypot(vx, vy) > 0.05) land.pass(...at(brain.x, brain.y), clip(vx), clip(vy), (brain.size / h) * 0.42, 1);
      Object.assign(was, { x: brain.x, y: brain.y, on: true });
    }
    const shove = Math.min(1.4, Math.abs(stage.push) / 160);
    gust += (shove - gust) * Math.min(1, step * (gust < shove ? 8 : 0.9));
    land.gust = 0.05 + 0.62 * (loudness() / 100) ** 2 + gust;
    land.draw(step, hour, fast ? (p.x / innerWidth) * 2 - 1 : null);
    stale = false;
    canvas.dataset.up = "";
  };

  // A press on the grass leaves a flower, a press on the sky a cloud in the shape of the cursor.
  let from = { x: 0, y: 0, ok: false };
  const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY, ok: !e.button && (host?.dataset.land === "full" || site.get().phase === "live") && !(e.target as Element).closest?.(BUSY) && !brain.hit(e.clientX, e.clientY) }; };
  const up = (e: PointerEvent) => {
    if (!land || !host || !from.ok || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6) return;
    const r = host.getBoundingClientRect();
    const [u, v] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    const edge = land.bank.solid + land.bank.fluff * 0.5;
    if (v < (land.bank.top ? edge : 0) || v > (land.bank.top ? 1 : 1 - edge)) return;
    land.tap(u, v, still || brain.reduced);
    stale = true;
    void play("sticker", 0.35);
  };
  const lost = (e: Event) => { e.preventDefault(); land = null; canvas.remove(); };
  const back = () => void start();
  const sizes = new ResizeObserver(fit);

  async function start() {
    try {
      const made = await Land.make(canvas, () => blurred());
      if (gone) return;
      land = made;
      land.scale = Math.min(devicePixelRatio, 1.25);
      if (made.soft) { still = true; land.scale = 0.7; }
      host = null;
    } catch { canvas.remove(); /* the flat colours stay */ }
  }
  void start();
  hosts.forEach((el) => sizes.observe(el));
  document.querySelectorAll(".what").forEach((el) => sizes.observe(el));
  addEventListener("pointerdown", down);
  addEventListener("pointerup", up);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", back);
  stage.land = tick;
  stage.view = (to) => {
    if (!land || !host) return false;
    land.draw(0, world.get().hour, null);
    to.width = canvas.width;
    to.height = canvas.height;
    to.getContext("2d")?.drawImage(canvas, 0, 0);
    return true;
  };
  return () => {
    gone = true;
    stage.land = stage.view = null;
    sizes.disconnect();
    removeEventListener("pointerdown", down);
    removeEventListener("pointerup", up);
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.removeEventListener("webglcontextrestored", back);
    canvas.remove();
  };
}
const clip = (v: number) => Math.max(-3, Math.min(3, v));
