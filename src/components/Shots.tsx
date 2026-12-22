"use client";
import type { CSSProperties } from "react";
import { bin, shots } from "@/agent/photo";
import { useStore } from "@/lib/store";

/** Photos the cursor posed for. They lie on the page until you throw them away. */
export function Shots() {
  const list = useStore(shots, (s) => s.list);
  return list.map((s) => (
    <figure key={s.id} className="shot" data-loose style={{ left: s.x, top: s.y, "--tilt": `${s.tilt}deg` } as CSSProperties}>
      <img src={s.src} width={460} height={460} alt="The cursor, smiling" draggable={false} />
      <button type="button" aria-label="Throw the photo away" onClick={() => bin(s.id)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
      </button>
    </figure>
  ));
}
