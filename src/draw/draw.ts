"use client";
// Draw on the wallpaper, or on the screen set aside for it: the fluffy cursor stuffs your drawing, gives it eyes, and it becomes your own pointer.
import { agent, report } from "@/agent/agent";
import { borrow, site, wait } from "@/build/builder";
import { brain } from "@/creature/brain";
import { t } from "@/lib/lang";
import { play } from "@/lib/sound";
import { desk } from "@/paper/desk";
import { through } from "@/paper/holes";
import { shapeOf, STROKE, type P } from "./shape";
import { drawn } from "./store";

type Plush = (toy: object, out: number, ss: number) => Promise<{ png: ArrayBuffer }>;
const COLORS = ["#ff6fae", "#ffc814", "#7a5cff", "#ff7a1a", "#2fc25b", "#f0281e"];
let made = 0;
let sewing = false;

/** Fetched as soon as a line is started, so it is there when the line ends. */
let fur: Promise<Plush> | null = null;
// @ts-expect-error a plain script: it leaves `plush` on window
export const warm = () => (fur ??= import("@/plush/fur.js").then(() => (window as unknown as { plush: Plush }).plush));

const TAKEN = "a,button,input,label,p,h1,h2,[data-loose],[data-tab],.pill,.hud,.zip,.shot";
/** What a line that starts here would be. White is paper and gets cut; on the wallpaper and on the screen set aside for it, it is
 * a drawing. A finger scrolls, so it draws only after "draw" was pressed, and on paper it only taps. */
export function tool(e: PointerEvent): "pencil" | "scissors" | null {
  const el = e.target as Element;
  if (e.button || sewing || !el.closest || site.get().phase !== "live" || agent.get().phase === "running" || agent.get().phase === "asking") return null;
  if (el.closest(TAKEN) || brain.hit(e.clientX, e.clientY) || desk.get().on || through(e.clientX, e.clientY)) return null;
  const touch = e.pointerType === "touch";
  if (el.closest(".yours")) return touch && !(drawn.get().armed && el.closest(".pad")) ? null : "pencil";
  const land = [...document.querySelectorAll("[data-land]")].some((l) => { const r = l.getBoundingClientRect(); return e.clientY > r.top && e.clientY < r.bottom; });
  return land ? (touch ? null : "pencil") : "scissors";
}

export async function sew(line: P[]) {
  const s = shapeOf(line);
  drawn.set({ line: [] });
  if (!s) return;
  sewing = true;
  const before = drawn.get().toy;
  const color = COLORS[made++ % COLORS.length];
  borrow(true);
  brain.mood = "busy";
  drawn.set({ toy: { ...s, id: made, color, src: before?.src ?? "" }, state: "flat" });
  let src = "";
  try {
    const plush = await warm();
    await wait(30); // let the flat one show before the sewing holds up the page
    const round = Math.max(6, Math.min(22, s.room));
    const r = await plush({
      seed: made * 7, grid: 4, fur: 6, width: 0.34, strands: 30000, yaw: 0.12,
      layers: [{ color, path: s.path, stroke: s.closed ? 5 : STROKE, fill: s.closed, round, puff: round * 0.8 }],
    }, 440, 2);
    src = URL.createObjectURL(new Blob([r.png], { type: "image/png" }));
  } catch { /* no WebGL: it stays flat felt */ }
  await brain.pointAt(() => ({ x: s.x, y: s.y }), 110);
  brain.tap();
  void play("sticker");
  drawn.set({ toy: { ...drawn.get().toy!, src }, state: "plush" });
  await wait(brain.reduced ? 0 : 620);
  drawn.set({ state: "held", armed: false });
  brain.mood = "awake";
  borrow(false);
  void brain.goHome();
  sewing = false;
  if (before?.src) URL.revokeObjectURL(before.src);
  report({ status: "Done", line: t().yours.done, undo: () => { drawn.set({ toy: null }); if (src) URL.revokeObjectURL(src); } }, t().yours.said);
}
