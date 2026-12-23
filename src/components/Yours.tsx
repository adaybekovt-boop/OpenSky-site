"use client";
import { drawn } from "@/draw/store";
import { useT } from "@/lib/lang";
import { useStore } from "@/lib/store";
import { Doodle } from "./Sticker";

/** The second cursor of the headline is the visitor's own. */
export function Yours() {
  const used = useStore(drawn, (s) => !!s.toy || (s.line.length > 1 && !s.scissors));
  const armed = useStore(drawn, (s) => s.armed);
  const t = useT();
  return (
    <section id="yours" className="yours" data-armed={armed || undefined}>
      <div className="pad" />
      <h2 className="tell" data-build="stick">{t.yours.tell}</h2>
      <button type="button" className="cap cap-big arm" data-build="stick" aria-pressed={armed} onClick={() => drawn.set({ armed: !armed })}>{armed ? t.yours.finger : t.yours.draw}</button>
      <div className="draw-me" data-gone={used || undefined}>
        <Doodle className="draw-shape" box={[100, 100]} d="M17 12C30 20 62 30 88 40C80 47 66 50 57 55C52 65 50 78 43 90C34 66 24 38 17 12Z" />
      </div>
      <span className="perch perch-yours" data-perch />
    </section>
  );
}
