"use client";
import { useEffect, useRef } from "react";
import { agent, say, stop, undo } from "@/agent/agent";
import { eraser, page } from "@/agent/eraser";
import { useStore } from "@/lib/store";

const TEXT =
  "It asks before it sends, deletes, restarts or closes a window. You see what it is about to do and to whom, and it waits for a yes. A no, an Esc or plain silence all count as no. Once it is moving you can stop it with the button, with Esc twice, or from the menu bar. This paragraph is here to be deleted.";

export function Stop() {
  const box = useRef<HTMLParagraphElement>(null);
  const { left, total } = useStore(eraser, (s) => s);
  const phase = useStore(agent, (s) => s.phase);
  const busy = phase === "running";
  useEffect(() => {
    page.letters = [...box.current!.querySelectorAll<HTMLElement>("i")].filter((l) => l.textContent!.trim());
  }, []);
  const gone = left >= 0 && left < total;
  return (
    <section id="stop" className="stop">
      <h2 className="sr">How to stop it</h2>
      <div className="stop-text">
        <p className="eat" ref={box}>
          <span className="sr">{TEXT}</span>
          <span aria-hidden="true">
            {TEXT.split(" ").map((w, i) => (
              <span key={i}><span className="word">{[...w].map((c, j) => <i key={j}>{c}</i>)}</span> </span>
            ))}
          </span>
        </p>
        <p className="stop-row">
          <button type="button" className="say" onClick={() => void say("delete selected")} disabled={left === 0}>delete selected</button>
          {gone && !busy && (
            <>
              <span className="figures">{total - left} of {total} letters gone</span>
              <button type="button" className="say" onClick={() => { const e = agent.get().log.find((x) => x.undo && !x.undone && /letters/.test(x.line)); if (e) undo(e); }}>undo</button>
            </>
          )}
        </p>
      </div>
      <button type="button" className="big-stop" data-live={busy || undefined} onClick={() => { if (!stop()) void say("stop"); }}>
        <span>STOP</span>
      </button>
      <span className="perch perch-stop" data-perch />
    </section>
  );
}
