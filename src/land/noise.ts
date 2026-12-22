/** One tile of noise, made once: soft hills in R, cauliflower in G, grain in B and A. */
export const TILE = 256;
export async function noise(): Promise<Uint8Array> {
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const out = new Uint8Array(TILE * TILE * 4);
  const soft = (cells: number) => {
    const g = Float32Array.from({ length: cells * cells }, rnd);
    return (x: number, y: number) => {
      const u = (x / TILE) * cells;
      const v = (y / TILE) * cells;
      const [i, j] = [Math.floor(u), Math.floor(v)];
      let [a, b] = [u - i, v - j];
      a = a * a * (3 - 2 * a);
      b = b * b * (3 - 2 * b);
      const at = (p: number, q: number) => g[(q % cells) * cells + (p % cells)];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const puffs = (cells: number) => {
    const p = Float32Array.from({ length: cells * cells * 2 }, rnd);
    return (x: number, y: number) => {
      const u = (x / TILE) * cells;
      const v = (y / TILE) * cells;
      const [i, j] = [Math.floor(u), Math.floor(v)];
      let d = 9;
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
        const k = (((j + b + cells) % cells) * cells + ((i + a + cells) % cells)) * 2;
        const dx = i + a + p[k] - u;
        const dy = j + b + p[k + 1] - v;
        d = Math.min(d, dx * dx + dy * dy);
      }
      return Math.max(0, 1 - d * 1.15);
    };
  };
  const hills = [soft(4), soft(8), soft(16), soft(32), soft(64)];
  const billow = [puffs(6), puffs(13), puffs(27), puffs(54)];
  const grain = soft(128);
  let t = performance.now();
  for (let y = 0; y < TILE; y++) {
    if (performance.now() - t > 6) { await new Promise((r) => setTimeout(r)); t = performance.now(); }
    for (let x = 0; x < TILE; x++) {
      const k = (y * TILE + x) * 4;
      out[k] = 255 * hills.reduce((v, f, i) => v + f(x, y) * 0.5161 * 0.5 ** i, 0);
      out[k + 1] = 255 * (billow[0](x, y) * 0.5 + billow[1](x, y) * 0.27 + billow[2](x, y) * 0.15 + billow[3](x, y) * 0.08);
      out[k + 2] = 255 * grain(x, y);
      out[k + 3] = 255 * rnd();
    }
  }
  return out;
}
