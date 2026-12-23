"use client";
import { useRef, useState } from "react";
import { flick } from "@/agent/tabs";
import { brain } from "@/creature/brain";
import { useT } from "@/lib/lang";
import { Toy } from "./Sticker";

/** What stays on the Mac and what a model gets. There is no cloud until you ask for one, and you can throw it out again. */
export function Home() {
  const [local, setLocal] = useState(true);
  const scene = useRef<HTMLDivElement>(null);
  const t = useT();
  const turn = () => {
    const cloud = scene.current!.querySelector<HTMLElement>(".cloud[data-placed]");
    if (!local && cloud && !brain.reduced) flick(cloud, 1);
    setLocal(!local);
  };
  return (
    <section id="home" className="home" data-local={local}>
      <div className="home-side">
        <h2 className="tell" data-build="stick">{t.home.tell}</h2>
        <button type="button" role="switch" aria-checked={local} className="switch" data-build="stick" onClick={turn}>
          <span className="track"><span className="knob" /></span>{t.home.local}
        </button>
      </div>
      <div className="scene" ref={scene}>
        <span className="perch perch-home" data-perch />
        {!local && <svg className="wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="w" pathLength={1} d="M46 50C50 32 62 48 71 32" /></svg>}
        <Toy name="house" className="house" tilt={-2} />
        {!local && <Toy name="cloud" label={t.home.cloud} className="cloud" tilt={2} />}
        {!local && t.home.sent.map((s, i) => <span className="packet" key={s} style={{ animationDelay: `${i * 1.3 + 0.9}s` }}>{s}</span>)}
      </div>
    </section>
  );
}
