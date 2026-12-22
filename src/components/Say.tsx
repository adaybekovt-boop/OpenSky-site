"use client";
import { useState } from "react";
import { send, Toy, type ToyName } from "./Sticker";
import facts from "@/data/facts.json";
import { isNight } from "@/lib/sky";
import { useStore } from "@/lib/store";
import { world } from "@/lib/world";

type Way = [text: string, en?: string];
// One thing at a time. Every phrase is a real one from the app's phrasebook.
const THINGS: { toy: ToyName; ways: Way[] }[] = [
  { toy: "speaker", ways: [["louder"], ["плохо слышно", "can barely hear it"], ["I can’t hear anything"], ["громче", "louder"], ["turn it up"]] },
  { toy: "moon", ways: [["go dark"], ["тёмная тема", "dark mode"]] },
  { toy: "die", ways: [["roll a die"], ["брось кубик", "throw a die"]] },
  { toy: "globe", ways: [["time in Tokyo"], ["сколько времени в Токио", "time in Tokyo"]] },
  { toy: "clock", ways: [["set a timer for 10 seconds"]] },
  { toy: "camera", ways: [["take a screenshot"], ["сделай скриншот", "take a screenshot"]] },
];
const LIGHT: Way[] = [["light mode"], ["turn on light mode"]];

export function Say() {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const night = useStore(world, (w) => isNight(w.hour));
  const thing = THINGS[i];
  const sky = thing.toy === "moon";
  const toy = sky && night ? "sun" : thing.toy;
  const ways = sky && night ? LIGHT : thing.ways;
  const [text, en] = ways[n % ways.length];
  const press = (el: HTMLElement) => { send(el, text.toLowerCase().replaceAll("’", "'")); setTimeout(() => setN((v) => v + 1), 900); };
  return (
    <section id="say" className="say">
      <div className="say-side">
        <h2 className="tell" data-build="stick">Press ⌥ Space and say it however you like.</h2>
        <p className="line line-s" data-build="stick">{facts.sentences.toLocaleString("en-US")} ways to ask. No AI model needed.</p>
      </div>
      <Toy key={toy} name={toy} aria={text} onPress={() => { const c = document.querySelector<HTMLElement>(".say-cap"); if (c) press(c); }} tilt={-5} className="say-toy" />
      <div className="say-row">
        <button type="button" className="cap say-cap" lang={en ? "ru" : undefined} data-build="stick" onClick={(e) => press(e.currentTarget)}>{text}{en && <small lang="en">{en}</small>}</button>
        <button type="button" className="next" aria-label="Another thing to say" data-build="stick" onClick={() => { setI((i + 1) % THINGS.length); setN(0); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </div>
      <span className="perch perch-say" data-perch />
    </section>
  );
}
