"use client";
import { DOWNLOAD } from "@/data/links";
import { drawn } from "@/draw/store";
import { useStore } from "@/lib/store";
import { Shout } from "@/type/Shout";
import { Doodle } from "./Sticker";

export function Hero() {
  const used = useStore(drawn, (s) => !!s.toy || s.line.length > 1);
  return (
    <section id="top" className="hero">
      <div className="pad">
        <div className="draw-me" data-gone={used || undefined}>
          <Doodle className="draw-shape" box={[100, 100]} d="M17 12C30 20 62 30 88 40C80 47 66 50 57 55C52 65 50 78 43 90C34 66 24 38 17 12Z" />
          <p className="line" data-build="stick">Draw yourself a cursor</p>
        </div>
      </div>
      <div className="arena">
        <Shout as="h1" rows={["YOUR MAC HAS", "TWO CURSORS"]} tall={["YOUR MAC", "HAS TWO", "CURSORS"]} height={[0.3, 0.32]} />
        <span className="perch perch-hero" data-perch />
      </div>
      <a className="get get-hero" href={DOWNLOAD} data-build="stick">Download for Mac</a>
    </section>
  );
}
