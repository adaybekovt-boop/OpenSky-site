// node scripts/plush/render.mjs [names…]  →  public/toys/*.webp and src/data/toys.json. Needs Playwright and ffmpeg.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const out = process.env.PLUSH_OUT ?? join(root, "public/toys");
const index = process.env.PLUSH_OUT ? join(out, "toys.json") : join(root, "src/data/toys.json");
const SIZE = { stop: 1200, house: 900, cloud: 720, folder: 520, space: 760, option: 420, duck: 560, window: 900, speaker: 800, wave1: 800, wave2: 800, pom: 200 };
// The big ones are mostly noise: past this nobody sees the difference, only waits for it.
const QUALITY = { stop: 58, house: 68, window: 62, speaker: 72, cloud: 72, space: 72 };
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.error(e.message));
const font = readFileSync(join(root, "public/fonts/flex-latin.woff2")).toString("base64");
await p.setContent(`<style>@font-face{font-family:Flex;src:url(data:font/woff2;base64,${font});font-weight:100 1000;font-stretch:25% 151%}</style>`);
await p.evaluate(() => Promise.all(["1000 condensed 30px Flex", "900 30px Flex", "640 30px Flex"].map((f) => document.fonts.load(f))));
await p.addScriptTag({ path: join(root, "src/plush/fur.js") });
await p.addScriptTag({ path: join(here, "toys.js") });
const names = process.argv.length > 2 ? process.argv.slice(2) : await p.evaluate(() => Object.keys(TOYS));
const list = {};
for (const n of names) {
  const size = SIZE[n] ?? 480;
  const t0 = Date.now();
  const r = await p.evaluate(async ([n, size, ss]) => { const r = await plush(TOYS[n], size, ss); const u = new Uint8Array(r.png); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { ...r, png: btoa(s), w: TOYS[n].w ?? 100, h: TOYS[n].h ?? 100 }; }, [n, size, size > 800 ? 2 : 4]);
  const tmp = join(tmpdir(), `plush-${process.pid}-${n}.png`);
  writeFileSync(tmp, Buffer.from(r.png, "base64"));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", tmp, "-c:v", "libwebp", "-quality", String(QUALITY[n] ?? 76), "-compression_level", "6", join(out, `${n}.webp`)]);
  rmSync(tmp);
  list[n] = { w: r.pw, h: r.ph, box: [r.w, r.h], d: r.outline };
  console.log(n, `${Date.now() - t0} ms`);
}
await b.close();
const old = existsSync(index) ? JSON.parse(readFileSync(index, "utf8")) : {};
writeFileSync(index, JSON.stringify({ ...old, ...list }));
