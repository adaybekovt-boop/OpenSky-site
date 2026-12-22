"use client";
import type { CSSProperties } from "react";
import { bin, shots } from "@/agent/photo";
import { useT } from "@/lib/lang";
import { useStore } from "@/lib/store";

/** Photos the cursor posed for. They lie on the page until you throw them away. */
export function Shots() {
  const list = useStore(shots, (s) => s.list);
  const t = useT();
  return list.map((s) => (
    <figure key={s.id} className="shot" data-loose style={{ left: s.x, top: s.y, "--tilt": `${s.tilt}deg` } as CSSProperties}>
      <img src={s.src} width={460} height={460} alt={t.shot.alt} draggable={false} />
      <button type="button" aria-label={t.shot.bin} onClick={() => bin(s.id)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
      </button>
    </figure>
  ));
}
