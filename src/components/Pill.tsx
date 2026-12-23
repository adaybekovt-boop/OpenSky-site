"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { agent, loadBook, reply, say, stop, undo } from "@/agent/agent";
import { mess } from "@/build/loose";
import { site } from "@/build/builder";
import { brain } from "@/creature/brain";
import { desk } from "@/paper/desk";
import { holes } from "@/paper/holes";
import { useT } from "@/lib/lang";
import { useStore } from "@/lib/store";

/** Types suggestions into the empty field, one after another, until you use it. */
function useGhost(on: boolean, IDEAS: string[]) {
  const [s, set] = useState({ i: 0, n: IDEAS[0].length });
  useEffect(() => {
    if (!on || brain.reduced) return;
    let i = s.i;
    let n = 0;
    let t = setTimeout(function step() {
      n++;
      const word = IDEAS[i];
      if (n <= word.length) set({ i, n });
      const hold = n >= word.length;
      if (hold) { i = (i + 1) % IDEAS.length; n = 0; }
      t = setTimeout(step, hold ? 2400 : 38);
    }, 600);
    return () => clearTimeout(t);
  }, [on, IDEAS]);
  return { shown: IDEAS[s.i].slice(0, s.n), whole: IDEAS[s.i] };
}

export function Pill() {
  const s = useStore(agent, (x) => x);
  const loose = useStore(mess, (m) => m.count);
  const torn = useStore(holes, (h) => h.list.length);
  const bare = useStore(desk, (d) => d.on);
  const messy = loose + torn + (bare ? 1 : 0);
  const [did, setDid] = useState(0);
  const live = useStore(site, (x) => x.phase === "live");
  const [text, setText] = useState("");
  const t = useT();
  const [open, setOpen] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [mac, setMac] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const question = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const field = s.phase === "idle" || s.phase === "answered" || s.phase === "asking";
  const ghost = useGhost(field && !text && !open && live, t.pill.ideas);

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

  useEffect(() => { if (s.phase === "asking") question.current?.focus({ preventScroll: true }); }, [s.phase]);

  // An answer stays long enough to read, then the capsule closes.
  useEffect(() => {
    setQuiet(false);
    if (s.phase !== "answered") return;
    const t = setTimeout(() => setQuiet(true), 5000);
    return () => clearTimeout(t);
  }, [s.phase, s.last?.id]);

  // Your own scrolling says you have read it.
  useEffect(() => {
    let far = 0;
    const roll = (e: WheelEvent | TouchEvent) => { far += e instanceof WheelEvent ? Math.abs(e.deltaY) : 12; if (far > 160) { far = 0; setQuiet(true); } };
    addEventListener("wheel", roll, { passive: true });
    addEventListener("touchmove", roll, { passive: true });
    return () => { removeEventListener("wheel", roll); removeEventListener("touchmove", roll); };
  }, []);

  useEffect(() => {
    const away = (e: PointerEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, []);

  const send = (said: string, typed = false) => {
    setOpen(false);
    setText("");
    input.current?.blur();
    void say(said, typed);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); send(text.trim() || ghost.whole, !!text.trim()); };
  const last = s.last;
  const answer = s.phase === "answered" && last && !quiet && !open;

  return (
    <div className="pill" ref={boxRef} data-phase={s.phase}>
      {field ? (
        <form className="pill-row" onSubmit={submit} role="search">
          <label className="sr" htmlFor="command">{t.pill.field}</label>
          <input
            id="command" ref={input} value={text} autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go" maxLength={200}
            placeholder={open ? t.pill.hint : t.pill.tries(ghost.shown)}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => { setOpen(true); void loadBook().catch(() => {}); const r = input.current!.getBoundingClientRect(); brain.lookAt({ x: r.left + r.width / 2, y: r.bottom }); }}
            onBlur={() => brain.lookAt(null)}
            onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); input.current?.blur(); } }}
          />
          {!text && <kbd>{mac ? "⌥ Space" : "/"}</kbd>}
          <button type="submit" className="pill-end" aria-label={text ? t.pill.go : t.pill.goGhost(ghost.whole)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11.500 12 5.500l6 6" /></svg>
          </button>
        </form>
      ) : (
        <div className="pill-row">
          {s.phase === "running" && <span className="spin" aria-hidden="true" />}
          <p className="pill-said">{s.said}{s.phase === "typing" && <span className="caret" />}</p>
          {s.phase === "running"
            ? <button type="button" className="pill-end pill-stop" onClick={stop} aria-label={t.pill.stop} />
            : <span className="pill-end" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 19V6M6 11.500 12 5.500l6 6" /></svg></span>}
        </div>
      )}
      {open && field && s.phase !== "asking" && !text && (
        <ul className="ideas">{t.pill.ideas.map((s) => <li key={s}><button type="button" onClick={() => send(s)}>{s}</button></li>)}</ul>
      )}
      {s.phase === "asking" && (
        <div className="ask" ref={question} tabIndex={-1} role="alertdialog" aria-label={t.pill.confirm} aria-describedby="question">
          <p id="question">{s.ask}</p>
          {s.no && <button type="button" onClick={() => reply(false)}>{s.no}</button>}
          <button type="button" className="yes" onClick={() => reply(true)}>{s.yes}</button>
        </div>
      )}
      <div role="status" aria-live="polite">
        {answer && (
          <div className="answer">
            <p><b>{last.undone ? t.pill.undone : t.status[last.status]}</b> {!last.undone && last.line}</p>
            {last.act && !last.undone && <button type="button" onClick={() => { last.act!.run(); setDid(last.id); }}>{did === last.id ? last.act.done : last.act.label}</button>}
            {last.undo && !last.undone && <button type="button" onClick={() => undo(last)}>{t.pill.undo}</button>}
          </div>
        )}
      </div>
      {s.timer && <Countdown end={s.timer.end} label={s.timer.label} />}
      {messy > 0 && field && live && s.phase !== "asking" && <button type="button" className="cap tidy" onClick={() => send(t.pill.tidy)}>{t.pill.tidy}</button>}
    </div>
  );
}

function Countdown({ end, label }: { end: number; label: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.ceil((end - now) / 1000));
  return <p className="countdown"><span>{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}</span> {label}</p>;
}
