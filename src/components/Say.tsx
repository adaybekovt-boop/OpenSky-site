"use client";
import { useState } from "react";
import { send, Toy, type ToyName } from "./Sticker";
import facts from "@/data/facts.json";
import { isNight } from "@/lib/sky";
import { useLang, useT } from "@/lib/lang";
import { useStore } from "@/lib/store";
import { world } from "@/lib/world";

// One thing at a time. Every phrase is a real one from the app's phrasebook, which knows both languages at once.
const THINGS = ["speaker", "moon", "die", "globe", "clock", "camera"] as const satisfies ToyName[];

export function Say() {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const night = useStore(world, (w) => isNight(w.hour));
  const t = useT();
  const now = useLang();
  const toy = THINGS[i] === "moon" && night ? "sun" : THINGS[i];
  const ways = t.say.things[toy];
  const [text, gloss] = ways[n % ways.length];
  const press = (el: HTMLElement) => { send(el, text.toLowerCase().replaceAll("’", "'")); setTimeout(() => setN((v) => v + 1), 900); };
  return (
    <section id="say" className="say">
      <div className="say-side">
        <h2 className="tell" data-build="stick">{t.say.tell}</h2>
        <p className="line line-s" data-build="stick">{t.say.ways(facts.sentences)}</p>
      </div>
      <Toy key={toy} name={toy} aria={text} onPress={() => { const c = document.querySelector<HTMLElement>(".say-cap"); if (c) press(c); }} tilt={-5} className="say-toy" />
      <div className="say-row">
        <button type="button" className="cap say-cap" lang={gloss ? (now === "en" ? "ru" : "en") : undefined} data-build="stick" onClick={(e) => press(e.currentTarget)}>{text}{gloss && <small lang={now}>{gloss}</small>}</button>
        <button type="button" className="next" aria-label={t.say.next} data-build="stick" onClick={() => { setI((i + 1) % THINGS.length); setN(0); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </div>
      <span className="perch perch-say" data-perch />
    </section>
  );
}
