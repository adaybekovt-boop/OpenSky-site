/** The sky at each hour, [L, C, H]. The table lives in DESIGN.md. */
export const SKY: [number, number, number][] = [
  [0.24, 0.07, 275], [0.23, 0.065, 270], [0.22, 0.06, 268], [0.23, 0.075, 282], [0.26, 0.1, 298], [0.31, 0.13, 335],
  [0.78, 0.13, 28], [0.85, 0.115, 62], [0.91, 0.1, 98], [0.89, 0.075, 190], [0.85, 0.095, 215], [0.82, 0.115, 228],
  [0.8, 0.125, 236], [0.81, 0.12, 232], [0.82, 0.115, 226], [0.83, 0.11, 220], [0.85, 0.1, 205], [0.87, 0.14, 92],
  [0.77, 0.165, 52], [0.74, 0.175, 22], [0.74, 0.15, 350], [0.31, 0.13, 305], [0.28, 0.115, 288], [0.26, 0.09, 278],
];
export const isNight = (h: number) => SKY[h][0] < 0.5;
export const css = (h: number) => `oklch(${SKY[h].join(" ")})`;

/** OKLCH → sRGB 0…1, for WebGL and the browser chrome. */
export function srgb(h: number): [number, number, number] {
  const [L, C, H] = SKY[h];
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return lin.map((v) => { const c = Math.min(1, Math.max(0, v)); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; }) as [number, number, number];
}
