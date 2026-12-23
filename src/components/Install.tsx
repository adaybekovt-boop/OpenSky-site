"use client";
import { useRef, useState, type PointerEvent } from "react";
import { react } from "@/agent/toys";
import { asset } from "@/lib/asset";
import { useT } from "@/lib/lang";
import { play } from "@/lib/sound";
import { Toy } from "./Sticker";

/** The three things you do after the download, done here first. */
export function Install() {
  const [step, setStep] = useState(0);
  const t = useT();
  const says = [t.get.drag, t.get.allow, t.get.press];
  const next = () => setStep((step + 1) % 3);
  const focus = () => document.getElementById("command")?.focus();
  return (
    <section id="install" className="install" data-step={step}>
      <h2 className="sr">{t.get.install}</h2>
      <div className="install-side">
        <ol aria-live="polite">{says.map((s, i) => <li key={i} hidden={i !== step}><p className="tell" data-build="stick">{s}</p></li>)}</ol>
        <button type="button" className="next" aria-label={t.get.next} data-build="stick" onClick={next}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </div>
      <div className="bench">
        {step === 0 && <Drag done={next} />}
        {step === 1 && (
          <div className="win" data-build="stick">
            <p>{t.get.blocked}</p>
            <button type="button" className="anyway" onClick={next}>{t.get.anyway}</button>
          </div>
        )}
        {step === 2 && (
          <div className="keys">
            <Toy name="option" onPress={focus} aria={t.get.option} tilt={-4} />
            <Toy name="space" onPress={focus} aria={t.get.space} tilt={2} />
          </div>
        )}
      </div>
      <span className="perch perch-install" data-perch />
    </section>
  );
}

function Drag({ done }: { done: () => void }) {
  const icon = useRef<HTMLButtonElement>(null);
  const t = useT();
  const held = useRef<{ x: number; y: number; far: boolean } | null>(null);
  const inside = useRef(false);
  const folder = () => icon.current!.parentElement!.querySelector<HTMLElement>(".folder")!.getBoundingClientRect();
  const put = (dx: number, dy: number) => { icon.current!.style.translate = `${dx}px ${dy}px`; };
  const enter = () => {
    if (inside.current) return;
    inside.current = true;
    const el = icon.current!;
    const [a, b] = [el.getBoundingClientRect(), folder()];
    const [dx, dy] = (el.style.translate || "0 0").split(" ").map(parseFloat);
    const to = `${(dx || 0) + b.left + b.width / 2 - a.left - a.width / 2}px ${(dy || 0) + b.top + b.height * 0.6 - a.top - a.height / 2}px`;
    void el.animate([{}, { translate: to, scale: "0.9", offset: 0.6 }, { translate: to, scale: "0", opacity: 0.4 }], { duration: held.current?.far ? 260 : 620, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" }).finished.then(() => {
      react("folder");
      void play("sticker");
      setTimeout(done, 520);
    }, () => {});
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => { if (e.button) return; held.current = { x: e.clientX, y: e.clientY, far: false }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    const h = held.current;
    if (!h || inside.current) return;
    if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > 6) h.far = true;
    if (h.far) { icon.current!.dataset.held = ""; put(e.clientX - h.x, e.clientY - h.y); }
  };
  const up = () => {
    const h = held.current;
    const el = icon.current!;
    delete el.dataset.held;
    if (!h?.far) return;
    const [a, b] = [el.getBoundingClientRect(), folder()];
    const [x, y] = [a.left + a.width / 2, a.top + a.height / 2];
    if (x > b.left && x < b.right && y > b.top && y < b.bottom) { enter(); held.current = null; return; }
    el.animate([{ translate: el.style.translate }, { translate: "0 0" }], { duration: 260, easing: "cubic-bezier(.2,1.3,.4,1)" });
    put(0, 0);
    setTimeout(() => { held.current = null; }, 0);
  };
  return (
    <div className="drag">
      <button type="button" ref={icon} className="app-icon" data-build="stick" aria-label={t.get.icon} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={() => { if (!held.current?.far) enter(); }}>
        <img src={asset("/mark.png")} width={192} height={192} alt="" draggable={false} />
      </button>
      <Toy name="folder" className="folder" tilt={2} />
    </div>
  );
}
