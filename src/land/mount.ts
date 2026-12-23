"use client";
// Puts the one drawing into whichever window onto it is on the screen, and tells it what goes on there: your pointer, the
// plush cursor, the volume, the hour. Holes in the page look at it too. Nothing is drawn while none of them is in sight.
import { site } from "@/build/builder";
import { brain } from "@/creature/brain";
import { blurred } from "@/creature/paint";
import { stage } from "@/creature/stage";
import { page, rgb } from "@/lib/sky";
import { play } from "@/lib/sound";
import { loudness, world } from "@/lib/world";
import { desk } from "@/paper/desk";
import { holes, through } from "@/paper/holes";
import { Land } from "./land";

const BUSY = "a,button,input,label,p,h1,h2,.toy,[data-loose],.pill,.hud,.zip";
const OPEN = { solid: 0, fluff: 0, top: false };
const FLUFF = 0.13; // how much of the height the edge of the cloud bank takes

export function mountLand(): () => void {
  const hosts = [...document.querySelectorAll<HTMLElement>("[data-land]")];
  const canvas = document.createElement("canvas");
  let land: Land | null = null;
  /** The window onto it that is on the screen. None, and there may still be holes in the page. */
  let host: HTMLElement | null = null;
  let bank = OPEN;
  let gone = false;
  let stale = true; // something changed that a still picture has to show
  let still = false;
  /** The still picture without its cloud bank, for the holes. */
  let plain: HTMLCanvasElement | null = null;
  let gust = 0;
  let wait = 0;
  let flip = false;
  let seen = -1;
  let rolled = -1;
  let [w, h] = [0, 0];
  const was = { x: 0, y: 0, on: false };

  const spoil = () => { stale = true; plain = null; };
  const fit = () => { spoil(); w = 0; };
  const measure = () => {
    if (!land) return;
    w = host?.clientWidth ?? innerWidth;
    h = host?.clientHeight ?? innerHeight;
    // The line under the headline lies on the cloud, however long it is.
    const text = host?.parentElement?.querySelector<HTMLElement>(".what");
    const solid = host?.dataset.land === "top" && text ? (host.getBoundingClientRect().bottom - text.getBoundingClientRect().top + 6) / h : 0;
    bank = !host || host.dataset.land === "full" ? OPEN : { solid, fluff: FLUFF, top: host.dataset.land === "end" };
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

  /** The holes in the page that are on the screen. Behind all of them is one wallpaper, as big as the window. */
  const gaps = () => {
    if (!holes.get().list.length && !desk.get().on) return [];
    return [...document.querySelectorAll<HTMLCanvasElement>("[data-hole]")].map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ el, r }) => (el.dataset.hole !== "desk" || desk.get().on) && r.bottom > 0 && r.top < innerHeight);
  };
  const fill = (list: ReturnType<typeof gaps>, from: HTMLCanvasElement) => {
    const [kx, ky] = [from.width / w, from.height / h];
    for (const { el, r } of list) {
      const [cw, ch] = [Math.round(r.width * kx), Math.round(r.height * ky)];
      if (el.width !== cw || el.height !== ch) { el.width = cw; el.height = ch; }
      el.getContext("2d")?.drawImage(from, r.left * kx, r.top * ky, r.width * kx, r.height * ky, 0, 0, cw, ch);
      el.dataset.up = "";
    }
  };
  const paint = (dt: number, look: number | null, to = bank, only: Land["only"] = null) => { land!.bank = to; land!.only = only; land!.draw(dt, world.get().hour, look); };

  const tick = (dt: number) => {
    if (!land) return;
    let best: HTMLElement | null = null;
    for (const el of hosts) {
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight && r.height) { best = el; break; }
    }
    const open = gaps();
    if (!best && !open.length) return;
    if (best !== host) { host = best; if (host) host.append(canvas); else canvas.remove(); fit(); }
    if (!w) measure();
    const { hour } = world.get();
    if (hour !== seen) { seen = hour; spoil(); land.page = rgb(page(hour)); }
    // One frame ahead of time, while the page is still white: starting up is the slow part.
    if (host && canvas.dataset.up !== undefined && !stale && host.dataset.land !== "full" && site.get().phase === "blank") return;
    const spent = land.done();
    if (spent < 0) return;
    if (spent > 0) pace(spent);
    if (still || brain.reduced) {
      if (open.length) {
        if (!plain) {
          paint(0, 0, OPEN);
          plain = document.createElement("canvas");
          plain.width = canvas.width;
          plain.height = canvas.height;
          plain.getContext("2d")?.drawImage(canvas, 0, 0);
          stale = true;
        }
        fill(open, plain);
      }
      if (!stale) return;
      stale = false;
      if (host) paint(0, 0);
      canvas.dataset.up = "";
      return;
    }
    wait += dt;
    const p = brain.ptr;
    const box = host?.getBoundingClientRect() ?? new DOMRect(0, 0, w, h);
    const inside = !host || desk.get().on || through(p.x, p.y);
    const fast = brain.time - p.moved < 0.4 && (inside || (p.y > box.top && p.y < box.bottom));
    // Behind a hole the wallpaper has to keep up with the page.
    const rolling = open.length > 0 && scrollY !== rolled;
    rolled = scrollY;
    flip = !flip;
    if (!fast && !brain.flying && !rolling && flip) return; // grass in the wind is fine at half the rate
    const at = (x: number, y: number) => (inside ? [x / w, y / h] as const : [(x - box.left) / box.width, (y - box.top) / box.height] as const);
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
    const look = fast ? (p.x / innerWidth) * 2 - 1 : null;
    if (open.length) {
      const side = (pick: "min" | "max", of: (r: DOMRect) => number) => Math.min(1, Math.max(0, Math[pick](...open.map(({ r }) => of(r)))));
      paint(step, look, OPEN, [side("min", (r) => r.left / w), side("min", (r) => r.top / h), side("max", (r) => r.right / w), side("max", (r) => r.bottom / h)]);
      fill(open, canvas);
    }
    if (host) paint(open.length ? 1e-6 : step, look);
    stale = false;
    canvas.dataset.up = "";
  };

  // A press on the grass leaves a flower, a press on the sky a cloud in the shape of the cursor.
  let from = { x: 0, y: 0, ok: false };
  const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY, ok: !e.button && (host?.dataset.land === "full" || site.get().phase === "live") && (!!host || desk.get().on || through(e.clientX, e.clientY)) && !(e.target as Element).closest?.(BUSY) && !brain.hit(e.clientX, e.clientY) }; };
  const up = (e: PointerEvent) => {
    if (!land || !from.ok || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6) return;
    const inside = desk.get().on || through(e.clientX, e.clientY);
    const r = inside || !host ? new DOMRect(0, 0, w, h) : host.getBoundingClientRect();
    const [u, v] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    const edge = inside ? 0 : bank.solid + bank.fluff * 0.5;
    if (v < (bank.top ? edge : 0) || v > (bank.top ? 1 : 1 - edge)) return;
    land.tap(u, v, still || brain.reduced);
    spoil();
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
    if (!land || !w) return false;
    paint(0, null);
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
