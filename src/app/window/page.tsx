"use client";
// The other window. It has no cursor of its own: it shows whatever part of the first window's cursor is over it.
import { useEffect } from "react";
import { originOf, type Link } from "@/agent/outside";
import { brain } from "@/creature/brain";
import Creature from "@/creature/Creature";
import { stage } from "@/creature/stage";
import { mountLand } from "@/land/mount";
import { Wallpaper } from "@/land/Wallpaper";
import { setHour, world } from "@/lib/world";

export default function Outside() {
  useEffect(() => {
    const origin = originOf(window);
    Object.assign(window, { __up: true, __origin: origin });
    const link = (): Link | undefined => { try { return (opener as { __sky?: Link } | null)?.__sky; } catch { return undefined; } };
    const off = () => { const a = link()?.origin(); const b = origin(); return a ? [b.x - a.x, b.y - a.y] : [0, 0]; };
    const land = mountLand();
    let id = 0;
    let last = 0;
    const tick = (t: number) => {
      id = requestAnimationFrame(tick);
      const l = link();
      if (!l) { if (opener) window.close(); return; }
      const [dx, dy] = off();
      const mine = brain as unknown as Record<string, unknown>;
      for (const [k, v] of Object.entries(l.brain)) if (typeof v !== "object" && typeof v !== "function") mine[k] = v;
      brain.ready = true;
      brain.x -= dx;
      brain.y -= dy;
      Object.assign(brain.ptr, l.brain.ptr, { x: l.brain.ptr.x - dx, y: l.brain.ptr.y - dy });
      const w = l.world.get();
      if (w.hour !== world.get().hour) setHour(w.hour, w.place, w.tz);
      stage.ms = t - last;
      last = t;
      stage.draw?.(t);
      stage.land?.(Math.min(0.25, stage.ms / 1000));
    };
    id = requestAnimationFrame(tick);
    const move = (e: PointerEvent) => { const [dx, dy] = off(); link()?.brain.pointer(e.clientX + dx, e.clientY + dy); };
    const down = (e: PointerEvent) => { move(e); const [dx, dy] = off(); link()?.brain.press(e.clientX + dx, e.clientY + dy); };
    const up = () => link()?.brain.release();
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", down);
    addEventListener("pointerup", up);
    return () => { land(); cancelAnimationFrame(id); removeEventListener("pointermove", move); removeEventListener("pointerdown", down); removeEventListener("pointerup", up); };
  }, []);
  return <><Wallpaper where="full" /><main className="stage stage-far"><Creature /></main></>;
}
