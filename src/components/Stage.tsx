"use client";
// One clock for everything: scroll, animal, type, WebGL, in that order.
import "lenis/dist/lenis.css";
import dynamic from "next/dynamic";
import { ReactLenis, type LenisRef } from "lenis/react";
import { useEffect, useRef, useState } from "react";
import { agent, intro, reply, stop } from "@/agent/agent";
import { site, tickBuilder } from "@/build/builder";
import { isOut, tickOutside, watchOrigin } from "@/agent/outside";
import { mountLoose } from "@/build/loose";
import { brain } from "@/creature/brain";
import { stage } from "@/creature/stage";
import { asset } from "@/lib/asset";
import { css } from "@/lib/sky";
import { gsap, useGSAP } from "@/lib/gsap";
import { scroller } from "@/lib/scroll";
import { loudness, setHour, useBrightness, world } from "@/lib/world";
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
    (window as unknown as { __up: boolean }).__up = true;
    const loud = () => document.documentElement.style.setProperty("--loud", String(loudness() / 100));
    loud();
    const off = world.subscribe(loud);
    const t = setInterval(now, 20_000);
    const loose = mountLoose();
    watchOrigin();
    // The cursor is on the page or in the tab, never in both.
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const face = icon?.href;
    const tab = () => {
      if (!icon || !face || site.get().phase !== "live") return;
      icon.href = document.hidden ? face : `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${css(world.get().hour)}"/></svg>`)}`;
      if (!document.hidden && !isOut()) brain.dropIn();
    };
    document.addEventListener("visibilitychange", tab);
    const ready = site.subscribe(() => { if (site.get().phase === "live") tab(); });
    brain.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    void intro();
    return () => { clearInterval(t); off(); loose(); ready(); document.removeEventListener("visibilitychange", tab); };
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
    let odd = false;
    let seen = false;
    let drawn = 0;
    const settle = () => {
      if (isOut()) return;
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

    // Shake the browser window and everything stuck to the page swings.
    let wx = screenX;
    let wy = screenY;
    let sway = 0;
    let push = 0;
    const shake = (dt: number) => {
      const dx = screenX - wx;
      const dy = screenY - wy;
      wx = screenX;
      wy = screenY;
      if (brain.reduced || Math.abs(dx) + Math.abs(dy) > 600) return; // moved by a shortcut, not by hand
      if (dx || dy) { push += dx * 5 + dy * 2.5; brain.jolt(dx, dy); }
      if (!push && !sway) return;
      push += (-sway * 210 - push * 7) * dt;
      sway = Math.max(-34, Math.min(34, sway + push * dt));
      if (Math.abs(sway) < 0.04 && Math.abs(push) < 0.6) sway = push = 0;
      document.documentElement.style.setProperty("--sway", `${sway.toFixed(2)}deg`);
    };

    const frame = (time: number, ms: number) => {
      scroller.lenis = lenis.current?.lenis ?? null;
      scroller.lenis?.raf(time * 1000);
      if (document.hidden) return;
      const dt = Math.min(ms / 1000, 0.25);
      tickBuilder();
      shake(Math.min(dt, 0.03));
      if (tickOutside()) perch = null;
      if (brain.ready && (perch === null || Math.abs(scrollY - was) > 2)) { was = scrollY; settle(); }
      brain.tick(dt);
      tickHeads(Math.min(dt, 0.05));
      // Sitting still it only breathes, and half the frames are plenty for that.
      odd = !odd;
      const lively = brain.flying || brain.dragging || brain.mood === "busy" || brain.over || brain.time - brain.ptr.moved < 1.5 || Math.abs(scrollY - drawn) > 0;
      const near = brain.size > 4 && brain.y > -brain.size && brain.y < innerHeight + brain.size;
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
    // Scrolling is an answer too: it means carry on.
    const wheel = () => { const a = agent.get(); if (a.phase === "asking" && a.yes === "Go on") reply(true); };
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
    addEventListener("wheel", wheel, { passive: true });
    addEventListener("touchmove", wheel, { passive: true });
    return () => {
      removeEventListener("wheel", wheel);
      removeEventListener("touchmove", wheel);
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
      <div className="flood" aria-hidden="true" />
      <div className="marquee" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="flash" aria-hidden="true" />
      <div className="dimmer" style={{ opacity: ((100 - brightness) / 100) * 0.94 }} aria-hidden="true" />
    </>
  );
}
