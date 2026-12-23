// A scribble in, a cushion pattern out: a smooth outline, where the eyes fit, and which corner points.
export type P = [number, number];
export type Shape = {
  /** Outline in a 100 × 100 box. */
  path: string;
  /** Came back to where it began, so it can be filled. If not, the line itself is stuffed. */
  closed: boolean;
  /** Side of that box on screen, and its centre. */
  side: number;
  x: number;
  y: number;
  /** Radius of the widest place, in the same units. */
  room: number;
  eyes: { x: number; y: number; r: number }[];
  /** The corner that points, like the tip of any cursor. */
  tip: P;
};
export const STROKE = 17;
const PAD = 13;

/** `near`: how much of the line's length may be missing for it to count as closed. */
export function shapeOf(raw: P[], near = 0.22): Shape | null {
  let len = 0;
  for (let i = 1; i < raw.length; i++) len += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
  if (len < 90) return null;
  const [a, z] = [raw[0], raw[raw.length - 1]];
  const closed = Math.hypot(a[0] - z[0], a[1] - z[1]) < len * near;

  // Evenly spaced points, so the smoothing treats slow and fast parts of the line alike.
  const n = Math.max(12, Math.min(64, Math.round(len / 14)));
  const pts: P[] = [];
  let acc = 0;
  let want = 0;
  for (let i = 1; i < raw.length; i++) {
    const d = Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    while (d && acc + d >= want && pts.length < n) {
      const k = (want - acc) / d;
      pts.push([raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * k, raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * k]);
      want += len / (closed ? n : n - 1);
    }
    acc += d;
  }
  if (!closed) pts.push(z);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = closed ? PAD : PAD + STROKE / 2;
  const unit = Math.max(r - l, b - t, 40) / (100 - 2 * pad);
  const q = pts.map(([x, y]): P => [50 + (x - (l + r) / 2) / unit, 50 + (y - (t + b) / 2) / unit]);
  const f = (v: number) => v.toFixed(1);
  const mid = (p: P, s: P) => `${f((p[0] + s[0]) / 2)} ${f((p[1] + s[1]) / 2)}`;
  let path = closed ? `M${mid(q[q.length - 1], q[0])}` : `M${f(q[0][0])} ${f(q[0][1])}`;
  for (let i = 0; i < q.length - (closed ? 0 : 1); i++) path += `Q${f(q[i][0])} ${f(q[i][1])} ${mid(q[i], q[(i + 1) % q.length])}`;
  if (closed) path += "Z";

  // The widest place, a little higher up if there is a choice.
  const cv = document.createElement("canvas");
  cv.width = cv.height = 100;
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  const p2 = new Path2D(path);
  c.lineCap = c.lineJoin = "round";
  c.lineWidth = closed ? 5 : STROKE;
  c.stroke(p2);
  if (closed) c.fill(p2);
  const px = c.getImageData(0, 0, 100, 100).data;
  const D = new Float32Array(1e4);
  for (let i = 0; i < 1e4; i++) D[i] = px[i * 4 + 3] > 127 ? 1e3 : 0;
  const pass = (from: number, to: number, s: number) => {
    for (let y = from; y !== to; y += s) for (let x = from; x !== to; x += s) {
      const at = (dx: number, dy: number) => { const X = x + dx * s, Y = y + dy * s; return X < 0 || Y < 0 || X > 99 || Y > 99 ? 0 : D[Y * 100 + X]; };
      D[y * 100 + x] = Math.min(D[y * 100 + x], at(-1, 0) + 1, at(0, -1) + 1, at(-1, -1) + 1.414, at(1, -1) + 1.414);
    }
  };
  pass(0, 100, 1);
  pass(99, -1, -1);
  let best = -1;
  let ex = 50;
  let ey = 50;
  let room = 0;
  for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) {
    const v = D[y * 100 + x];
    if (v && v - y * 0.05 > best) { best = v - y * 0.05; ex = x; ey = y; room = v; }
  }
  const e = Math.max(5.5, Math.min(11, room * 0.46));
  const eyes = [{ x: ex - e * 1.04, y: ey, r: e }, { x: ex + e * 1.04, y: ey - e * 0.16, r: e * 0.94 }];
  const tip = q.reduce((m, p) => (p[0] + p[1] < m[0] + m[1] ? p : m));
  return { path, closed, side: unit * 100, x: (l + r) / 2, y: (t + b) / 2, room, eyes, tip };
}
