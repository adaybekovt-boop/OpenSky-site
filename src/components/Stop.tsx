"use client";
import { useEffect, useRef } from "react";
import { agent, say, stop } from "@/agent/agent";
import { page } from "@/agent/eraser";
import { useStore } from "@/lib/store";
import { Cap, Toy } from "./Sticker";

const TEXT = "It asks before it deletes anything. And you can stop it halfway.";

export function Stop() {
  const box = useRef<HTMLParagraphElement>(null);
  const busy = useStore(agent, (s) => s.phase === "running");
  useEffect(() => { page.letters = [...box.current!.querySelectorAll<HTMLElement>("i")].filter((l) => l.textContent!.trim()); }, []);
  return (
    <section id="stop" className="stop" data-busy={busy || undefined}>
      <h2 className="sr">How to stop it</h2>
      <div className="stop-left">
        <p className="tell eat" ref={box} data-build="stick">
          <span className="sr">{TEXT}</span>
          <span aria-hidden="true">{TEXT.split(" ").map((w, i) => <span key={i}><span className="word">{[...w].map((c, j) => <i key={j}>{c}</i>)}</span> </span>)}</span>
        </p>
        <Cap tilt={2} className="cap-big">delete selected</Cap>
      </div>
      <Toy name="stop" className="big-stop" aria="Stop" tilt={5} onPress={() => { if (!stop()) void say("stop"); }} />
      <span className="perch perch-stop" data-perch />
    </section>
  );
}
