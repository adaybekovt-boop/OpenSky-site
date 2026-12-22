"use client";
import { useRef } from "react";
import { agent, report, say, turned } from "@/agent/agent";
import { pull, zipping } from "@/agent/zip";
import { site } from "@/build/builder";
import { brain } from "@/creature/brain";
import { letters, other, useLang, useT } from "@/lib/lang";
import { Plush } from "./Sticker";

/** A zipper with a pom-pom on it. The other language is under the page. */
export function Zip() {
  const t = useT();
  const now = useLang();
  const drag = useRef<{ x: number; y: number; hand: ReturnType<typeof pull> | null } | null>(null);
  const pulled = useRef(false);
  const free = () => !zipping() && site.get().phase === "live" && !["running", "asking"].includes(agent.get().phase);
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.hand) return;
    pulled.current = true;
    setTimeout(() => { pulled.current = false; }, 60);
    void d.hand.drop().then((far) => { if (far) report(turned(), t.zip.cap); });
  };
  return (
    <>
      <button
        type="button" className="zip" data-build="stick" lang={now === "en" ? "ru" : "en"} aria-label={t.zip.label}
        onPointerEnter={() => void letters(other())}
        onPointerDown={(e) => { if (!e.button && free() && !brain.reduced) { void letters(other()); drag.current = { x: e.clientX, y: e.clientY, hand: null }; e.currentTarget.setPointerCapture(e.pointerId); } }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          if (!d.hand) {
            if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
            d.hand = pull(other(), d);
          }
          d.hand.move({ x: e.clientX, y: e.clientY });
        }}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={() => { if (!pulled.current && !zipping()) void say(t.zip.cap); }}
      >
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <path className="zip-teeth" d="M20 0V16" />
          <path className="zip-body" d="M11 6Q20 1 29 6L26 27Q20 31 14 27Z" />
          <path className="zip-loop" d="M16 14H24V33Q20 38 16 33Z" />
        </svg>
        <span className="pom"><Plush name="pom" eager /><b>{t.zip.mark}</b></span>
      </button>
      <svg className="seam" aria-hidden="true">
        <path className="seam-shut tape" /><path className="seam-shut teeth" />
        <path className="seam-open shade" /><path className="seam-open tape" /><path className="seam-open teeth" />
      </svg>
    </>
  );
}
