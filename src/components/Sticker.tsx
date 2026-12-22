"use client";
import type { CSSProperties } from "react";
import { say } from "@/agent/agent";
import { die } from "@/agent/toys";
import { brain } from "@/creature/brain";
import toys from "@/data/toys.json";
import { asset } from "@/lib/asset";
import { useStore } from "@/lib/store";

const tilted = (deg: number, more?: CSSProperties) => ({ "--tilt": `${deg}deg`, ...more }) as CSSProperties;

/** Sends a phrase to the capsule: a copy of what you pressed flies up into it. */
export function send(el: HTMLElement, text: string) {
  const from = (el.querySelector(".cap") ?? el).getBoundingClientRect();
  const to = document.querySelector(".pill")?.getBoundingClientRect();
  if (to && !brain.reduced) {
    const g = document.createElement("span");
    g.className = "cap flying";
    g.textContent = text;
    document.body.append(g);
    const w = g.offsetWidth;
    const h = g.offsetHeight;
    g.animate(
      [{ transform: `translate(${from.left + from.width / 2 - w / 2}px, ${from.top + from.height / 2 - h / 2}px)` }, { transform: `translate(${to.left + 44}px, ${to.top + to.height / 2 - h / 2}px)`, opacity: 1, offset: 0.9 }, { transform: `translate(${to.left + 44}px, ${to.top + to.height / 2 - h / 2}px)`, opacity: 0 }],
      { duration: 300, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" },
    ).finished.finally(() => g.remove());
  }
  void say(text);
}

/** A phrase you can say. Pressing it is the same as typing it. */
export function Cap({ children, text, tilt = 0, className = "", lang, gloss, built = true }: { children: string; text?: string; tilt?: number; className?: string; lang?: string; gloss?: string; built?: boolean }) {
  return (
    <button type="button" className={`cap ${className}`} lang={lang} style={tilted(tilt)} data-build={built ? "stick" : undefined} data-loose onClick={(e) => send(e.currentTarget, text ?? children)}>
      {children}
      {gloss && <small lang="en">{gloss}</small>}
    </button>
  );
}

export type ToyName = keyof typeof toys | "die";
const file = (n: string) => asset(`/toys/${n}.webp`);

function Pic({ name, className, eager }: { name: keyof typeof toys; className?: string; eager?: boolean }) {
  const t = toys[name];
  return <img className={className} src={file(name)} width={t.w} height={t.h} alt="" loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} />;
}

function Die() {
  const face = useStore(die.store, (s) => s.face);
  // All six are on the page, so a throw never waits for a picture.
  return <>{[1, 2, 3, 4, 5, 6].map((n) => <img key={n} src={file(`die${n}`)} width={480} height={480} alt="" draggable={false} style={{ position: n === 1 ? "relative" : "absolute", inset: 0, visibility: n === face ? undefined : "hidden" }} />)}</>;
}

export function Plush({ name, eager }: { name: ToyName; eager?: boolean }) {
  return (
    <span className="plush">
      {name === "die" ? <Die /> : <Pic name={name} eager={eager} />}
      {name === "speaker" && <><Pic name="wave1" className="wave" eager={eager} /><Pic name="wave2" className="wave wave-far" eager={eager} /></>}
    </span>
  );
}

function Sketch({ name }: { name: ToyName }) {
  const t = toys[name === "die" ? "die5" : name];
  return <svg className="sketch" viewBox={`0 0 ${t.box[0]} ${t.box[1]}`} aria-hidden="true"><path d={t.d} vectorEffect="non-scaling-stroke" /></svg>;
}

/** A plush thing. With `text` it is a button that says it. */
export function Toy({ name, text, label, tilt = 0, className = "", eager, onPress, aria }: { name: ToyName; text?: string; label?: string; tilt?: number; className?: string; eager?: boolean; onPress?: () => void; aria?: string }) {
  const inside = <><Plush name={name} eager={eager} /><Sketch name={name} />{(label ?? text) && <span className="cap">{label ?? text}</span>}</>;
  const props = { className: `toy ${className}`, style: tilted(tilt), "data-build": "toy", "data-toy": name, "data-loose": true };
  if (!text && !onPress) return <div {...props}>{inside}</div>;
  return <button type="button" {...props} aria-label={aria} onClick={(e) => (onPress ? onPress() : send(e.currentTarget, text!))}>{inside}</button>;
}

/** A line drawn by hand, traced by the cursor's tip. */
export function Doodle({ d, box, className = "" }: { d: string; box: [number, number]; className?: string }) {
  return (
    <span className={`doodle ${className}`} data-build="doodle" aria-hidden="true">
      <svg className="sketch" viewBox={`0 0 ${box[0]} ${box[1]}`}><path d={d} vectorEffect="non-scaling-stroke" /></svg>
    </span>
  );
}
