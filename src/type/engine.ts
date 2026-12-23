"use client";
// Every frame, each headline on screen is set again around the animal's silhouette.
import { brain } from "@/creature/brain";
import { loudness } from "@/lib/world";
import { advance, CAP, clampD, EDGE, rowWidth, solve } from "./fit";

type Letter = { el: HTMLElement; ch: string; x: number; d: number; s: number; shown: string; at: string; size: number; fresh: boolean };
type Row = { letters: Letter[]; chars: string[]; size: number; top: number; split: number };
export type Head = { root: HTMLElement; rows: Row[]; width: number; /** How much of it the rows fill: short words do not need all of it. */ room: number; caret: HTMLElement | null; fresh: boolean; sized?: boolean; pad: number; minSide: number };

const GAP = 0.15; // of cap height, between rows
const heads = new Set<Head>();
const WIDEST = 132;
/** A letter that stays when the words change goes on from where it is. */
const known = new WeakMap<HTMLElement, Letter>();
let wght = 100;

export function mountHead(root: HTMLElement, opt: { height: () => number; narrowest: number; minSide: number }): () => void {
  const rows = [...root.querySelectorAll<HTMLElement>("[data-row]")];
  const head: Head = {
    root, width: 0, room: 0, fresh: !known.has(root.querySelector("[data-ch]")!), pad: 0, minSide: opt.minSide, caret: root.querySelector("[data-caret]"),
    rows: rows.map((r) => {
      const letters = [...r.querySelectorAll<HTMLElement>("[data-ch]")].map((el) => {
        const l: Letter = known.get(el) ?? { el, ch: "", x: 0, d: 100, s: 1, shown: "", at: "", size: 0, fresh: true };
        l.ch = el.dataset.ch!;
        known.set(el, l);
        return l;
      });
      return { letters, chars: letters.map((l) => l.ch), size: 0, top: 0, split: -1 };
    }),
  };
  const size = () => {
    const width = root.clientWidth;
    if (!width || Math.abs(width - head.width) < 1) return;
    head.width = width;
    const height = (d: number) => head.rows.reduce((h, r) => h + (width / rowWidth(r.chars, 900, d)) * CAP * (1 + GAP), 0);
    let lo = opt.narrowest;
    let hi = WIDEST;
    const want = opt.height();
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) / 2;
      if (height(mid) > want) lo = mid;
      else hi = mid;
    }
    // As wide as the letters go and still too tall: then the rows stop short of the edge.
    const k = Math.min(1, want / height(hi));
    head.room = width * k;
    let y = 0;
    head.rows.forEach((r, i) => {
      r.size = head.room / rowWidth(r.chars, 900, hi);
      r.top = y;
      y += r.size * CAP * (i === head.rows.length - 1 ? 1 : 1 + GAP);
      for (const l of r.letters) if (l.size !== r.size) l.el.style.fontSize = `${(l.size = r.size)}px`;
    });
    root.style.height = `${y}px`;
    root.dataset.set = "true";
    head.pad = Math.min(26, width * 0.018);
    if (head.sized) head.fresh = true;
    head.sized = true;
  };
  size();
  const ro = new ResizeObserver(size);
  ro.observe(root);
  heads.add(head);
  return () => {
    ro.disconnect();
    heads.delete(head);
  };
}

/** The visible head inside an element, with each row's letters and where the row sits on screen. */
export function rowsOf(el: HTMLElement) {
  const h = [...heads].find((x) => el.contains(x.root) && x.root.clientWidth > 0);
  if (!h) return [];
  return h.rows.map((r) => ({
    letters: r.letters.filter((l) => l.ch !== " ").map((l) => l.el),
    box: () => { const b = h.root.getBoundingClientRect(); return { left: b.left, top: b.top + r.top, right: b.right, bottom: b.top + r.top + r.size * CAP }; },
  }));
}

export function tickHeads(dt: number) {
  const target = 100 + loudness() * 9;
  wght = brain.reduced ? target : wght + (target - wght) * (1 - Math.exp(-9 * dt));
  if (Math.abs(wght - target) < 0.5) wght = target;
  for (const h of heads) {
    if (!h.width) continue;
    const box = h.root.getBoundingClientRect();
    if (!box.width) continue;
    if (box.bottom < -80 || box.top > innerHeight + 80) { h.fresh = true; continue; }
    const k = h.fresh || brain.reduced ? 1 : 1 - Math.exp(-15 * dt);
    h.fresh = false;
    for (const r of h.rows) setRow(h, r, box, k);
  }
}

function setRow(h: Head, r: Row, box: DOMRect, k: number) {
  const W = h.room;
  const n = r.letters.length;
  const top = box.top + r.top;
  const span = brain.span(top - 4, top + r.size * CAP + 4);
  let left = W;
  let right = 0;
  let split = n;
  if (span) {
    const lo = span[0] - box.left - h.pad;
    const hi = span[1] - box.left + h.pad;
    if (hi > 0 && lo < W) {
      left = Math.max(0, Math.min(W, lo));
      right = Math.max(0, Math.min(W, W - hi));
      const need = Math.max(W * h.minSide, r.size * 0.4);
      if (left < need && right < need) { left = W; right = 0; } // nowhere to go: let it lie on top
      else if (right < need) right = 0;
      else if (left < need) left = 0;
      if (left && right) {
        // Which letters go to which side: match the share of room, and do not dither between two answers.
        const share = left / (left + right);
        const total = rowWidth(r.chars, wght, 100);
        let acc = 0;
        let best = Infinity;
        for (let i = 0; i <= n; i++) {
          const e = Math.abs(acc / total - share) - (r.chars[i] === " " || r.chars[i - 1] === " " ? 0.17 : 0) - (i === r.split ? 0.015 : 0);
          if (e < best && i > 0 && i < n) { best = e; split = i; }
          if (i < n) acc += advance(r.chars[i], wght, 100);
        }
      } else split = left ? n : 0;
    }
  }
  r.split = split;
  place(r, 0, split, 0, left, right || left < W ? 1 : 0, k);
  place(r, split, n, W - right, right, -1, k);
  if (h.caret && r === h.rows[h.rows.length - 1]) {
    const l = r.letters[n - 1];
    h.caret.style.transform = `translate(${(l.x + advance(l.ch, wght, l.d) * l.s * r.size).toFixed(1)}px, ${r.top.toFixed(1)}px)`;
    h.caret.style.height = `${(r.size * CAP).toFixed(1)}px`;
  }
}

/** Sets letters [a, b) into a box. `side` says where the animal is: 1 on the right, -1 on the left, 0 nowhere. */
function place(r: Row, a: number, b: number, x0: number, width: number, side: number, k: number) {
  while (a < b && r.chars[a] === " ") a++;
  while (b > a && r.chars[b - 1] === " ") b--;
  if (a >= b) return;
  const chars = r.chars.slice(a, b);
  const n = chars.length;
  // The closer to the fur, the more a letter gives way.
  const press = side ? chars.map((_, i) => 1 - 0.34 * Math.exp(-(side > 0 ? n - 1 - i : i) / 1.1)) : undefined;
  const em = width / r.size;
  const d = solve(chars, wght, em, press);
  const real = rowWidth(chars, wght, d, press);
  const squeeze = real > em ? em / real : 1;
  const extra = real < em && n > 1 ? ((em - real) * r.size) / (n - 1) : 0;
  let x = x0;
  for (let i = 0; i < n; i++) {
    const l = r.letters[a + i];
    const di = clampD(press ? d * press[i] : d);
    const e = l.fresh ? 1 : k;
    l.fresh = false;
    l.x += (x - l.x) * e;
    l.d += (di - l.d) * e;
    l.s += (squeeze - l.s) * e;
    x += advance(chars[i], wght, di) * r.size * squeeze + extra;
    const step = Math.round(l.d / 4) * 4;
    const heavy = Math.round(wght / 20) * 20;
    const look = `${heavy}|${step}`;
    if (look !== l.shown) {
      l.shown = look;
      l.el.style.fontVariationSettings = `"wght" ${heavy}, "wdth" ${step}, "opsz" 144`;
    }
    const at = `translate3d(${(l.x + (EDGE / 2) * r.size).toFixed(1)}px, ${(r.top - r.size * 0.131).toFixed(1)}px, 0) scaleX(${(l.s * advance(chars[i], wght, l.d) / advance(chars[i], heavy, clampD(step))).toFixed(3)})`;
    if (at !== l.at) l.el.style.transform = l.at = at;
  }
}
