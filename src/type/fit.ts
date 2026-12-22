import table from "@/data/advances.json";

const W = table.wght;
const D = table.wdth;
export const CAP = table.cap;
export const DMIN = D[0];
export const DMAX = D[D.length - 1];
const ADV = table.adv as unknown as Record<string, number[][]>;

function locate(axis: number[], v: number): [number, number] {
  let i = 0;
  while (i < axis.length - 2 && v > axis[i + 1]) i++;
  return [i, Math.min(1, Math.max(0, (v - axis[i]) / (axis[i + 1] - axis[i])))];
}

/** Room each letter needs for its white edge. */
export const EDGE = 0.05;

/** Advance width of a letter sticker in em at a weight and width. */
export function advance(ch: string, wght: number, wdth: number): number {
  const g = ADV[ch] ?? ADV.O;
  const [i, a] = locate(W, wght);
  const [j, b] = locate(D, wdth);
  const lo = g[i][j] + (g[i][j + 1] - g[i][j]) * b;
  const hi = g[i + 1][j] + (g[i + 1][j + 1] - g[i + 1][j]) * b;
  return lo + (hi - lo) * a + EDGE;
}

const clampD = (d: number) => Math.min(DMAX, Math.max(DMIN, d));

export function rowWidth(chars: string[], wght: number, d: number, press?: number[]): number {
  let s = 0;
  for (let i = 0; i < chars.length; i++) s += advance(chars[i], wght, clampD(press ? d * press[i] : d));
  return s;
}

/** Width-axis value at which a run of letters is exactly `em` wide. */
export function solve(chars: string[], wght: number, em: number, press?: number[]): number {
  let lo = DMIN;
  let hi = DMAX * 1.5;
  for (let k = 0; k < 13; k++) {
    const mid = (lo + hi) / 2;
    if (rowWidth(chars, wght, mid, press) < em) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export { clampD };
