"use client";
// A canvas just big enough for the cursor. It lies on the page, not on the window, so scrolling carries it along for free.
import { useEffect, useRef } from "react";
import { drawn } from "@/draw/store";
import { asset } from "@/lib/asset";
import { air, isNight, tint } from "@/lib/sky";
import { world } from "@/lib/world";
import { brain } from "./brain";
import { Painter, SIDE, type Look } from "./paint";
import { stage } from "./stage";

const SHARP = 800; // pixels to a unit in the picture of the coat: more than that is wasted
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

export default function Creature() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    let paint: Painter | null = null;
    let gone = false;
    let side = 0;
    let sharp = 1;
    let shown = true;
    // A slow machine gets fewer pixels, not fewer frames.
    let fine = 1;
    let sum = 0;
    let n = 0;
    const pace = () => {
      if (stage.ms > 400) return;
      sum += stage.ms;
      if (++n < 24) return;
      if (sum / n > 40 && fine > 0.4) fine = Math.max(0.4, fine * 0.75);
      sum = n = 0;
    };
    let look: Look & { hour: number } = { hour: -1, sky: [0, 0, 0], night: false };
    const coat = new Image();
    coat.src = asset("/fur.webp");

    const draw = () => {
      const b = brain;
      const on = b.ready && b.size > 4;
      if (on !== shown) el.style.visibility = (shown = on) ? "" : "hidden";
      if (!paint || !on) return;
      pace();
      const { hour } = world.get();
      if (look.hour !== hour) look = { hour, sky: tint(hour).map(linear) as Look["sky"], night: isNight(hour) };
      const dpr = devicePixelRatio;
      // Room for the size it is flying to, so the canvas is not made anew on the way.
      const most = Math.max(b.size, b.aim);
      const r = Math.min(dpr, 2, SHARP / most) * fine;
      sharp = r;
      const want = Math.ceil((SIDE * most * r + 2) / 128) * 128;
      if (want > side || (want < side * 0.6 && !b.flying)) el.width = el.height = side = want;
      const box = SIDE * b.size;
      const px = Math.min(side, Math.ceil(box * r) + 1);
      // The canvas sits on whole pixels; what is left over moves the drawing instead.
      const x = b.x + scrollX - px / r / 2;
      const y = b.y + scrollY + px / r / 2 - side / r;
      const gx = Math.round(x * dpr) / dpr;
      const gy = Math.round(y * dpr) / dpr;
      el.style.transform = `translate3d(${gx}px, ${gy}px, 0) scale(${1 / r})`;
      paint.draw(px, px / 2 + (x - gx) * r, px / 2 - (y - gy) * r, b.size * r, look);
    };

    const start = () => {
      const gl = el.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
      if (!gl) throw new Error("no WebGL");
      paint = new Painter(gl, coat);
    };
    const plain = () => {
      el.hidden = true;
      const img = still.current!;
      img.hidden = false;
      stage.draw = () => { img.style.transform = `translate(${brain.x + scrollX - 96}px, ${brain.y + scrollY - 96}px) rotate(${-brain.rot}rad) scale(${brain.size / 192})`; };
    };
    const lost = (e: Event) => { e.preventDefault(); paint = null; };
    const back = () => { try { start(); } catch { plain(); } };
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", back);
    coat.decode().then(() => { if (gone) return; start(); stage.draw = draw; }).catch(() => { if (!gone) plain(); }).finally(() => { if (!gone) brain.ready = true; });

    stage.snap = () => {
      const out = document.createElement("canvas");
      out.width = out.height = 460;
      const c = out.getContext("2d")!;
      c.fillStyle = air(world.get().hour);
      c.fillRect(0, 0, 460, 460);
      const back = document.createElement("canvas");
      if (stage.view?.(back)) { const q = Math.min(back.width, back.height) * 0.62; c.drawImage(back, 0, back.height * 0.2, q, q, 0, 0, 460, 460); }
      if (paint) {
        draw();
        const px = Math.min(side, Math.ceil(SIDE * brain.size * sharp) + 1);
        const cut = px * (1.35 / SIDE);
        c.drawImage(el, (px - cut) / 2, side - px + (px - cut) / 2, cut, cut, 0, 0, 460, 460);
      } else if (still.current) c.drawImage(still.current, 60, 60, 340, 340);
      const { toy, state } = drawn.get();
      const pic = document.querySelector<HTMLImageElement>(".mine img");
      if (toy && pic && state === "held") {
        c.save();
        c.translate(300, 268);
        c.rotate(0.14);
        c.drawImage(pic, 0, 0, 170, 170);
        for (const e of toy.eyes) for (const [r, col, dx] of [[e.r, "#fff", 0], [e.r * 0.5, "#111", -e.r * 0.3]] as const) { c.fillStyle = col; c.beginPath(); c.arc((e.x + dx) * 1.7, (e.y + dx) * 1.7, r * 1.7, 0, 7); c.fill(); }
        c.restore();
      }
      return out.toDataURL("image/webp", 0.9);
    };
    return () => {
      gone = true;
      stage.draw = stage.snap = null;
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", back);
    };
  }, []);

  return (
    <>
      <canvas ref={canvas} width={1} height={1} />
      <img ref={still} src={asset("/mark.png")} width={192} height={192} alt="" hidden />
    </>
  );
}
