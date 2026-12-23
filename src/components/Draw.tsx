"use client";
import { useEffect, useRef } from "react";
import { sew, tool, warm } from "@/draw/draw";
import { STROKE, type P } from "@/draw/shape";
import { drawn, type Toy } from "@/draw/store";
import { brain } from "@/creature/brain";
import { bite, snip } from "@/paper/holes";
import { tooth } from "@/lib/sound";
import { useStore } from "@/lib/store";

const SIZE = 84; // as a pointer
const CLICK = "a,button,input,label,[data-loose]";

/** The line you are drawing, or cutting. */
export function Draw() {
  const { line, toy, state, scissors } = useStore(drawn, (s) => s);
  useEffect(() => {
    let pts: P[] | null = null;
    let kind: ReturnType<typeof tool> = null;
    let long = 0;
    const down = (e: PointerEvent) => {
      if (e.defaultPrevented) return;
      // A press that only leaves the capsule is not meant for the paper.
      const away = document.activeElement instanceof HTMLInputElement;
      kind = tool(e);
      if (!kind || (away && kind === "scissors")) return;
      pts = [[e.clientX, e.clientY]];
      long = 0;
      if (kind === "pencil") void warm().catch(() => {});
      if (e.pointerType !== "touch") getSelection()?.removeAllRanges();
    };
    const still = (e: Event) => { if (pts) e.preventDefault(); };
    const move = (e: PointerEvent) => {
      if (!pts || (kind === "scissors" && e.pointerType === "touch")) return;
      for (const p of e.getCoalescedEvents?.() ?? [e]) {
        const l = pts[pts.length - 1];
        const d = Math.hypot(p.clientX - l[0], p.clientY - l[1]);
        if (d <= 3) continue;
        pts.push([p.clientX, p.clientY]);
        if (kind === "scissors" && (long += d) > 26) { long = 0; tooth(1.5); }
      }
      if (pts.length > 1) drawn.set({ line: [...pts], scissors: kind === "scissors" });
    };
    const up = (e: PointerEvent) => {
      const p = pts;
      pts = null;
      if (!p) return;
      if (kind === "pencil") void sew(p);
      else if (Math.hypot(e.clientX - p[0][0], e.clientY - p[0][1]) < 6 && p.length < 3) void bite(e.clientX, e.clientY);
      else snip(p);
    };
    const off = () => { pts = null; drawn.set({ line: [] }); };
    addEventListener("pointerdown", down);
    addEventListener("mousedown", still);
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerup", up);
    addEventListener("pointercancel", off);
    return () => {
      removeEventListener("pointerdown", down);
      removeEventListener("mousedown", still);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", off);
    };
  }, []);
  useEffect(() => { document.documentElement.toggleAttribute("data-drawing", line.length > 1); }, [line.length > 1]);
  useEffect(() => { document.documentElement.toggleAttribute("data-mine", !!toy && state === "held"); }, [toy, state]);

  return (
    <>
      {line.length > 1 && <svg className={scissors ? "ink ink-cut" : "ink"} aria-hidden="true"><path d={`M${line.map((p) => p.join(" ")).join("L")}`} /></svg>}
      {toy && <Mine key={toy.id} toy={toy} state={state} />}
    </>
  );
}

/** Your cursor. It lies where you drew it, then jumps into your hand. */
function Mine({ toy, state }: { toy: Toy; state: "flat" | "plush" | "held" }) {
  const box = useRef<HTMLDivElement>(null);
  const now = useRef(state);
  now.current = state;
  useEffect(() => {
    const el = box.current!;
    const pupils = [...el.querySelectorAll<HTMLElement>("i")];
    const at = { x: toy.x, y: toy.y, s: toy.side, k: 0, tilt: 0, vx: 0 };
    let tap: P | null = null;
    let inside = true;
    let clicky = false;
    let frame = 0;
    const hand = (e: PointerEvent) => { inside = true; clicky = !!(e.target as Element).closest?.(CLICK); };
    const press = (e: PointerEvent) => {
      if (e.pointerType === "touch") tap = [e.clientX, e.clientY];
      if (now.current === "held") el.querySelector(".mine-in")?.animate([{ scale: "1 1" }, { scale: "1.2 0.76" }, { scale: "0.94 1.08" }, { scale: "1 1" }], { duration: 260 });
    };
    const leave = () => { inside = false; };
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const held = now.current === "held";
      if (held) {
        const s = Math.min(SIZE, toy.side);
        const p: P = tap ?? [brain.ptr.x, brain.ptr.y];
        const tx = p[0] + (0.5 - toy.tip[0] / 100) * s;
        const ty = p[1] + (0.5 - toy.tip[1] / 100) * s;
        // It flies over at first; once it has caught up it is simply where your hand is.
        at.k = brain.reduced ? 1 : Math.min(1, at.k + 0.045);
        const g = tap ? 0.18 : at.k < 1 ? 0.1 + at.k * 0.5 : 1;
        at.vx += (tx - at.x - at.vx) * 0.2;
        at.x += (tx - at.x) * g;
        at.y += (ty - at.y) * g;
        at.s += (s * (clicky ? 1.14 : 1) - at.s) * 0.22;
      }
      at.tilt += (Math.max(-16, Math.min(16, at.vx * 0.5)) - at.tilt) * 0.2;
      el.style.transform = `translate(${(at.x - toy.side / 2).toFixed(1)}px, ${(at.y - toy.side / 2).toFixed(1)}px) scale(${(at.s / toy.side).toFixed(4)}) rotate(${at.tilt.toFixed(2)}deg)`;
      el.style.opacity = held && !inside && !tap ? "0" : "1";
      // The two of them keep an eye on each other.
      const dx = brain.x - at.x;
      const dy = brain.y - at.y;
      const d = Math.hypot(dx, dy) || 1;
      const m = Math.min(1, d / 60) * 34;
      for (const p of pupils) p.style.translate = `${((dx / d) * m).toFixed(1)}% ${((dy / d) * m).toFixed(1)}%`;
    };
    tick();
    addEventListener("pointermove", hand, { passive: true });
    addEventListener("pointerdown", press, true);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", hand);
      removeEventListener("pointerdown", press, true);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [toy]);
  const real = state !== "flat" && toy.src;
  return (
    <div className="mine" ref={box} style={{ width: toy.side, height: toy.side }} aria-hidden="true">
      <div className="mine-in" data-state={state}>
        {real
          ? <img src={toy.src} alt="" draggable={false} />
          : <svg viewBox="0 0 100 100"><path d={toy.path} fill={toy.closed ? toy.color : "none"} stroke={toy.color} strokeWidth={toy.closed ? 5 : STROKE} strokeLinejoin="round" strokeLinecap="round" /></svg>}
        {state !== "flat" && toy.eyes.map((e, i) => (
          <span className="eye" key={i} style={{ left: `${e.x - e.r}%`, top: `${e.y - e.r}%`, width: `${e.r * 2}%`, animationDelay: `${120 + i * 90}ms` }}><i /></span>
        ))}
      </div>
    </div>
  );
}
