"use client";
import { activate, ALL, tabs } from "@/agent/tabs";
import { useStore } from "@/lib/store";
import { Shout } from "@/type/Shout";
import { Say } from "./Say";

export function Tabs() {
  const { open, active, leaving } = useStore(tabs, (s) => s);
  const now = open.find((t) => t.id === active);
  return (
    <section id="tabs" className="tabs">
      <div className="arena">
        <Shout rows={["KEEP CLICKING"]} tall={["KEEP", "CLICKING"]} height={[0.3, 0.26]} />
        <span className="perch perch-tabs" data-perch />
      </div>
      <div className="tabs-text">
        <p className="lead">It has a pointer of its own, so it never takes yours. Send it after these tabs and use them while it works.</p>
        <ul className="says">
          <li><Say>close duplicate tabs</Say></li>
          <li><Say>close all YouTube tabs</Say></li>
          <li><Say>close all tabs except this one</Say></li>
          {open.length < ALL.length && <li><Say>reopen closed tab</Say></li>}
        </ul>
      </div>
      <p className="tabs-now"><span className="count">{open.length}</span> {now ? now.title : "No tabs left"}</p>
      <div className="strip" role="group" aria-label="Browser tabs">
        {open.map((t) => (
          <button type="button" key={t.id} data-tab={t.id} data-leaving={t.id === leaving || undefined} aria-pressed={t.id === active} onClick={() => activate(t.id)}>
            <span>{t.title}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
