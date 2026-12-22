"use client";
import { agent } from "@/agent/agent";
import facts from "@/data/facts.json";
import { useStore } from "@/lib/store";
import { Say } from "./Say";

const n = (v: number) => v.toLocaleString("en-US");
// Real matches for vol.up, from a mumble to a shout. `en` glosses the Russian.
const LINES: { t: string; en?: string }[] = [
  { t: "it’s too quiet" },
  { t: "плохо слышно", en: "I can barely hear it" },
  { t: "a bit louder" },
  { t: "I can’t hear anything" },
  { t: "ничего не слышно", en: "can’t hear a thing" },
  { t: "turn it up" },
  { t: "громче", en: "louder" },
  { t: "LOUDER" },
];

export function Louder() {
  const ms = useStore(agent, (s) => s.ms);
  return (
    <section id="louder" className="louder">
      <div className="louder-text">
        <h2 className="lead">It knows {facts.louder} ways to say “louder”, in Russian and in English. These are eight of them.</h2>
        <p className="plain">
          The phrasebook holds {n(facts.commands)} commands and {n(facts.patterns)} phrase patterns. It runs on the Mac with no model behind it, and the first action starts a median 0.66 ms after the text is ready, over 100 runs.
          {ms !== null && <> The same phrasebook is loaded in this tab. Your last sentence took it {ms < 0.1 ? "under 0.1" : ms.toFixed(ms < 10 ? 1 : 0)} ms.</>}
        </p>
      </div>
      <div className="stairs">
      <ol>
        {LINES.map((l, i) => (
          <li key={l.t} className={`rung rung-${i + 1}`}>
            <Say text={l.t.toLowerCase().replaceAll("’", "'")} lang={l.en ? "ru" : undefined}>{l.t}</Say>
            {l.en && <span className="gloss">{l.en}</span>}
          </li>
        ))}
      </ol>
      <span className="perch perch-louder" data-perch />
      </div>
    </section>
  );
}
