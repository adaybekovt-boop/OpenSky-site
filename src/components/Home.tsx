"use client";
import { useState } from "react";
import { useT } from "@/lib/lang";
import { Shout } from "@/type/Shout";
import { Toy } from "./Sticker";

/** What stays on the Mac and what a model gets, as a house, a cloud and a wire you can cut. */
export function Home() {
  const [local, setLocal] = useState(true);
  const t = useT();
  return (
    <section id="home" className="home" data-local={local}>
      <p className="line home-line" data-build="stick">{t.home.line}</p>
      <div className="arena">
        <Shout rows={t.home.wide} tall={t.home.tall} height={[0.24, 0.24]} />
      </div>
      <div className="scene">
        <span className="perch perch-home" data-perch />
        <svg className="wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {local
            ? <><path className="w" d="M36 46C41 38 45 48 47 62" /><path className="w" d="M71 34C67 38 64 46 63 58" /></>
            : <path className="w" d="M36 46C47 24 58 58 71 34" />}
        </svg>
        <Toy name="house" className="house" tilt={-2} />
        <Toy name="cloud" label={t.home.cloud} className="cloud" tilt={2} />
        {!local && t.home.sent.map((s, i) => <span className="packet" key={s} style={{ animationDelay: `${i * 1.3 - 4}s` }}>{s}</span>)}
        <button type="button" role="switch" aria-checked={local} className="switch" data-build="stick" onClick={() => setLocal(!local)}>
          <span className="track"><span className="knob" /></span>{t.home.local}
        </button>
      </div>
    </section>
  );
}
