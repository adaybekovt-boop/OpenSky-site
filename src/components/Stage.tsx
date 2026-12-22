"use client";
// One clock for everything: scroll, animal, type, WebGL, in that order.
import "lenis/dist/lenis.css";
import dynamic from "next/dynamic";
import { ReactLenis, type LenisRef } from "lenis/react";
import { useEffect, useRef, useState } from "react";
import { reply, stop, agent } from "@/agent/agent";
import { brain } from "@/creature/brain";
import { stage } from "@/creature/stage";
import { asset } from "@/lib/asset";
import { gsap, useGSAP } from "@/lib/gsap";
import { scroller } from "@/lib/scroll";
import { setHour, useBrightness, world } from "@/lib/world";
import { tickHeads } from "@/type/engine";

const Creature = dynamic(() => import("@/creature/Creature"), { ssr: false });
const CONTROL = "a,button,input,label,select,textarea";

export function Stage() {
  const lenis = useRef<LenisRef>(null);
  const still = useRef<HTMLImageElement>(null);
  const [gl, setGl] = useState<boolean | null>(null);
  const brightness = useBrightness();

  useEffect(() => {
    let ok = false;
    try { ok = !!document.createElement("canvas").getContext("webgl2"); } catch {}
    setGl(ok);
    if (!ok) brain.ready = true;
    const now = () => { if (!world.get().place) setHour(new Date().getHours()); };
    now();
    const t = setInterval(now, 20_000);
    return () => clearInterval(t);
  }, []);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add({ calm: "(prefers-reduced-motion: reduce)", free: "(prefers-reduced-motion: no-preference)" }, (c) => {
      brain.reduced = !!c.conditions?.calm;
      if (lenis.current?.lenis) lenis.current.lenis.options.smoothWheel = !brain.reduced;
    });

    const perches = [...document.querySelectorAll<HTMLElement>("[data-perch]")];
    let perch: HTMLElement | null = null;
    let was = 0;
    let arrived = false;
    let odd = false;
    let seen = false;
    let drawn = 0;
    const settle = () => {
      let best: HTMLElement | null = null;
      let score = Infinity;
      for (const p of perches) {
        const r = p.getBoundingClientRect();
        if (!r.width) continue;
        const d = Math.abs(r.top + r.height / 2 - innerHeight * 0.52) - (p === perch ? innerHeight * 0.08 : 0);
        if (d < score) { score = d; best = p; }
      }
      if (!best || best === perch) return;
      const el = (perch = best);
      brain.setHome(() => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width, rot: Number(el.dataset.turn ?? 0) };
      });
    };

    const frame = (time: number, ms: number) => {
      scroller.lenis = lenis.current?.lenis ?? null;
      scroller.lenis?.raf(time * 1000);
      if (document.hidden) return;
      const dt = Math.min(ms / 1000, 0.05);
      if (brain.ready && !arrived) {
        arrived = true;
        settle();
        const r = perch?.getBoundingClientRect();
        if (r) Object.assign(brain, { x: innerWidth + r.width, y: r.top - r.height * 0.2, size: r.width, rot: 0 });
        void brain.goHome();
        perch = null;
      }
      if (arrived && (perch === null || Math.abs(scrollY - was) > 2)) { was = scrollY; settle(); }
      brain.tick(dt);
      tickHeads(dt);
      // Sitting still it only breathes, and half the frames are plenty for that.
      odd = !odd;
      const lively = brain.flying || brain.dragging || brain.mood === "busy" || brain.over || brain.time - brain.ptr.moved < 1.5 || Math.abs(scrollY - drawn) > 0;
      const near = brain.y > -brain.size && brain.y < innerHeight + brain.size;
      if (near ? lively || odd : seen) stage.draw?.(time * 1000);
      seen = near;
      drawn = scrollY;
      if (still.current) still.current.style.transform = `translate(${brain.x - 96}px, ${brain.y - 96}px) rotate(${-brain.rot}rad) scale(${brain.size / 192})`;
      const root = document.documentElement;
      const hand = brain.dragging ? "held" : brain.over && brain.mood !== "busy" ? "over" : "";
      if ((root.dataset.hand ?? "") !== hand) root.dataset.hand = hand;
    };
    gsap.ticker.add(frame);

    let px = 0;
    let py = 0;
    let pt = 0;
    const move = (e: PointerEvent) => {
      const dt = Math.max(4, e.timeStamp - pt) / 1000;
      if (pt && dt < 0.2) {
        brain.ptr.vx += ((e.clientX - px) / dt - brain.ptr.vx) * 0.5;
        brain.ptr.vy += ((e.clientY - py) / dt - brain.ptr.vy) * 0.5;
      }
      px = e.clientX;
      py = e.clientY;
      pt = e.timeStamp;
      brain.pointer(px, py);
    };
    const free = (t: EventTarget | null) => !(t instanceof Element && t.closest(CONTROL));
    const down = (e: PointerEvent) => {
      if (e.button || !free(e.target)) return;
      move(e);
      if (brain.press(e.clientX, e.clientY)) { e.preventDefault(); scroller.lenis?.stop(); }
    };
    const up = () => { if (brain.dragging) { brain.release(); scroller.lenis?.start(); } };
    const touch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t && free(e.target) && brain.hit(t.clientX, t.clientY)) e.preventDefault();
    };
    let esc = 0;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const { phase } = agent.get();
      if (phase === "asking") { reply(false); return; }
      if (e.timeStamp - esc < 600) stop();
      esc = e.timeStamp;
    };
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", down, true);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    addEventListener("touchstart", touch, { passive: false, capture: true });
    addEventListener("keydown", key);
    return () => {
      mm.revert();
      gsap.ticker.remove(frame);
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", down, true);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      removeEventListener("touchstart", touch, true);
      removeEventListener("keydown", key);
    };
  });

  return (
    <>
      <ReactLenis root ref={lenis} options={{ autoRaf: false, syncTouch: true, anchors: true, lerp: 0.14 }} />
      <div className="stage" aria-hidden="true">
        {gl && <Creature />}
        {gl === false && <img ref={still} src={asset("/mark.png")} width={192} height={192} alt="" />}
      </div>
      <div className="dimmer" style={{ opacity: ((100 - brightness) / 100) * 0.94 }} aria-hidden="true" />
    </>
  );
}
