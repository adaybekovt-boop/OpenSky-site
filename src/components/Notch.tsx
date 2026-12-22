"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { agent, loadBook, reply, say, stop, undo } from "@/agent/agent";
import { brain } from "@/creature/brain";
import { useStore } from "@/lib/store";

const IDEAS = ["louder", "what time is it in Tokyo", "close duplicate tabs", "set a timer for 1 minute", "convert 5 miles to km", "delete selected", "email dima that the site is live", "message dima I’ll be late", "sleep"];

export function Notch() {
  const s = useStore(agent, (x) => x);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [mac, setMac] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const question = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const key = (e: KeyboardEvent) => {
      const typing = e.target instanceof Element && e.target.closest("input:not([type=range]),textarea");
      if ((e.altKey && e.code === "Space") || (e.key === "/" && !typing)) {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  useEffect(() => {
    if (s.phase === "asking") question.current?.focus({ preventScroll: true });
  }, [s.phase]);

  // An answer stays long enough to read, then the notch closes.
  useEffect(() => {
    setQuiet(false);
    if (s.phase !== "answered") return;
    const t = setTimeout(() => setQuiet(true), 9000);
    return () => clearTimeout(t);
  }, [s.phase, s.last?.id]);

  useEffect(() => {
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, []);

  const send = (t: string) => {
    setOpen(false);
    setText("");
    input.current?.blur();
    void say(t);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) send(text);
  };
  const last = s.last;
  const showAnswer = s.phase === "answered" && last && !quiet && !open;

  return (
    <div className="notch" ref={box} data-phase={s.phase}>
      {s.phase === "running" ? (
        <div className="notch-row">
          <p className="notch-said">{s.said}</p>
          <button type="button" className="stop-dot" onClick={stop} aria-label="Stop" />
        </div>
      ) : (
        <form className="notch-row" onSubmit={submit} role="search">
          <label className="sr" htmlFor="command">Command</label>
          <input
            id="command" ref={input} value={text} autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go" maxLength={200}
            placeholder="Tell it what to do"
            onChange={(e) => setText(e.target.value)}
            onFocus={() => {
              setOpen(true);
              void loadBook().catch(() => {});
              const r = input.current!.getBoundingClientRect();
              brain.lookAt({ x: r.left + r.width / 2, y: r.bottom });
            }}
            onBlur={() => brain.lookAt(null)}
            onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); input.current?.blur(); } }}
          />
          {text ? <button type="submit" className="go">Do it</button> : <kbd>{mac ? "⌥ Space" : "/"}</kbd>}
        </form>
      )}
      {open && s.phase !== "running" && s.phase !== "asking" && !text && (
        <ul className="ideas">
          {IDEAS.map((t) => (
            <li key={t}><button type="button" onClick={() => send(t)}>{t}</button></li>
          ))}
        </ul>
      )}
      {s.phase === "asking" && (
        <div className="ask" ref={question} tabIndex={-1} role="alertdialog" aria-label="Confirm" aria-describedby="question">
          <p id="question">{s.ask}</p>
          <button type="button" onClick={() => reply(true)}>Yes</button>
          <button type="button" onClick={() => reply(false)}>No</button>
        </div>
      )}
      <div role="status" aria-live="polite">
        {showAnswer && (
          <div className="answer">
            <p><b>{last.undone ? "Undone" : last.status}</b> {!last.undone && last.line}</p>
            {last.undo && !last.undone && <button type="button" onClick={() => undo(last)}>Undo</button>}
          </div>
        )}
      </div>
      {s.timer && <Countdown end={s.timer.end} label={s.timer.label} />}
    </div>
  );
}

function Countdown({ end, label }: { end: number; label: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.ceil((end - now) / 1000));
  return <p className="countdown"><span>{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}</span> {label}</p>;
}
