// The mascot's outline, taken from the app's promo renderer (Promo/source/film.mm, `edge`).
// Unit space: the animal is about 0.92 units across, y points up.
type P = [number, number];
const A: P = [-0.44, -0.298], B: P = [-0.289, -0.437], C: P = [0.371, -0.19], D: P = [0.38, -0.041], E: P = [0.082, 0.093], J: P = [-0.048, 0.372], K: P = [-0.195, 0.361];
const SEG: [P, P, P, P][] = [
  [A, [-0.48, -0.413], [-0.406, -0.483], B],
  [B, [-0.055, -0.347], [0.13, -0.276], C],
  [C, [0.47, -0.156], [0.476, -0.067], D],
  [D, [0.268, -0.009], [0.15, 0.019], E],
  [E, [0.019, 0.16], [-0.012, 0.279], J],
  [J, [-0.087, 0.47], [-0.164, 0.47], K],
  [K, [-0.272, 0.149], [-0.375, -0.11], A],
];

export function edge(t: number): P {
  t = (t - Math.floor(t)) * 7;
  const [a, b, c, d] = SEG[Math.min(6, Math.floor(t))];
  const u = t - Math.floor(t);
  const v = 1 - u;
  const f = (i: 0 | 1) => a[i] * v * v * v + 3 * b[i] * u * v * v + 3 * c[i] * u * u * v + d[i] * u * u * u;
  return [f(0), -f(1)];
}

export const MID: P = [-0.107, 0.109];
export const DEPTH = 0.189;
/** The pointer's hot spot, fur included. */
export const TIP: P = [-0.462, 0.45];
export const FUR = 0.082;

/** Outline points at even spacing, pushed out by the fur. */
export const OUTLINE: P[] = (() => {
  const raw = Array.from({ length: 560 }, (_, i) => edge(i / 560));
  const len: number[] = [0];
  for (let i = 1; i <= raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i % 560][0] - raw[i - 1][0], raw[i % 560][1] - raw[i - 1][1]));
  const total = len[raw.length];
  const N = 88;
  const pts: P[] = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const want = (i / N) * total;
    while (len[j + 1] < want) j++;
    pts.push(raw[j]);
  }
  return pts.map((p, i) => {
    const a = pts[(i + N - 1) % N];
    const b = pts[(i + 1) % N];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    return [p[0] - (ty / l) * FUR * 0.6, p[1] + (tx / l) * FUR * 0.6] as P;
  });
})();

export function insideOutline(x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i];
    const [xj, yj] = OUTLINE[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
