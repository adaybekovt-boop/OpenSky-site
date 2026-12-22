"use client";
import { useEffect, useRef } from "react";
import { agent, say, stop } from "@/agent/agent";
import { eraser, page } from "@/agent/eraser";
import { useLang, useT } from "@/lib/lang";
import { useStore } from "@/lib/store";
import { Cap, Toy } from "./Sticker";

export function Stop() {
  const box = useRef<HTMLParagraphElement>(null);
  const busy = useStore(agent, (s) => s.phase === "running");
  const t = useT();
  const now = useLang();
  // The other language is a sentence nobody has eaten from yet.
  useEffect(() => {
    page.letters = [...box.current!.querySelectorAll<HTMLElement>("i")].filter((l) => l.textContent!.trim());
    eraser.set({ left: -1, total: 0 });
  }, [now]);
  return (
    <section id="stop" className="stop" data-busy={busy || undefined}>
      <h2 className="sr">{t.stop.title}</h2>
      <div className="stop-left">
        <p className="tell eat" ref={box} data-build="stick">
          <span className="sr">{t.stop.text}</span>
          <span key={now} aria-hidden="true">{t.stop.text.split(" ").map((w, i) => <span key={i}><span className="word">{[...w].map((c, j) => <i key={j}>{c}</i>)}</span> </span>)}</span>
        </p>
        <Cap tilt={2} className="cap-big">{t.stop.cap}</Cap>
      </div>
      <Toy name="stop" className="big-stop" aria={t.stop.button} tilt={5} onPress={() => { if (!stop()) void say("stop"); }} />
      <span className="perch perch-stop" data-perch />
    </section>
  );
}
