"use client";
import type { CSSProperties } from "react";
import { activate, tabs, type Tab } from "@/agent/tabs";
import { useStore } from "@/lib/store";
import { Cap, Plush } from "./Sticker";

const G = {
  play: "M8 5.500 19 12 8 18.500Z",
  mail: "M4 7h16v11H4ZM4 7l8 6 8-6",
  page: "M7 4h10v16H7ZM10 9h4M10 13h4",
  code: "M8 8 4 12l4 4M16 8l4 4-4 4",
  pin: "M12 21C6 14 6 12 6 10a6 6 0 0 1 12 0c0 2 0 4-6 11ZM12 9.500v.01",
  cart: "M4 5h3l2 10h9l2-7H8M10 19v.01M17 19v.01",
  globe: "M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M4 12h16M12 4q-6 8 0 16M12 4q6 8 0 16",
  note: "M9 17V6l9-2v11M9 17a2.500 2.500 0 1 1-2.500-2.500M18 15a2.500 2.500 0 1 1-2.500-2.500",
};
type Look = [glyph: keyof typeof G, ground: string, light?: boolean];
const LOOK: Record<string, Look> = {
  youtube: ["play", "#f0281e", true], gmail: ["mail", "#fffdf8"], dev: ["code", "#1d1c22", true], docs: ["page", "#1f7bff", true],
  wikipedia: ["page", "#fffdf8"], stackoverflow: ["code", "#ff7a1a"], shop: ["cart", "#7a5cff", true], maps: ["pin", "#2fc25b"],
  github: ["code", "#1d1c22", true], reddit: ["globe", "#ff7a1a"], gov: ["page", "#c7ccd8"], translate: ["globe", "#1f7bff", true], calendar: ["page", "#fffdf8"], music: ["note", "#ff6fae"],
};
const WEB = ["#ffc814", "#ff6fae", "#fffdf8", "#12b8a6", "#ffb21f"];
const look = (t: Tab): Look => LOOK[t.site] ?? ["globe", WEB[[...t.title].reduce((s, c) => s + c.charCodeAt(0), 0) % WEB.length]];
// Low-discrepancy scatter: a heap that covers the desk evenly without looking arranged.
const spot = (id: number): CSSProperties => ({ left: `${((id * 0.7548777 + 0.13) % 1) * 100}%`, top: `${((id * 0.5698403 + 0.31) % 1) * 100}%`, "--tilt": `${((id * 47) % 37) - 18}deg` }) as CSSProperties;

export function Tabs() {
  const { open, active } = useStore(tabs, (s) => s);
  return (
    <section id="tabs" className="tabs">
      <div className="desk">
        <div className="tabs-side">
          <h2 className="line" data-build="stick">It never grabs your pointer. Keep clicking.</h2>
          {open.length ? <Cap key="close" className="cap-big" tilt={-2}>close all tabs</Cap> : <Cap key="open" className="cap-big" tilt={2}>reopen closed tab</Cap>}
          <span className="perch perch-tabs" data-perch />
        </div>
        <div className="pile" role="group" aria-label={`${open.length} browser tabs`} data-build="pile">
          <span className="under" aria-hidden="true"><Plush name="duck" /></span>
          <div className="pile-in">
            {open.map((t) => {
              const [g, ground, light] = look(t);
              return (
                <button type="button" key={t.id} className="tab" data-tab={t.id} data-drop data-loose aria-pressed={t.id === active} onClick={() => activate(t.id)} style={{ ...spot(t.id), background: ground, color: light ? "#fffdf8" : undefined }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={G[g]} fill={g === "play" ? "currentColor" : "none"} /></svg>
                  <span>{t.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
