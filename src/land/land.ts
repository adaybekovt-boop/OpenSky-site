// The wallpaper behind the first screen and the last one. It is drawn, not loaded: hills, some twenty thousand blades of
// grass, and clouds that can be pushed about.
import { noise, TILE } from "./noise";
import { BANK_F, BANK_V, BLADE_F, BLADE_V, FLOWER_F, FLOWER_V, GROUND_F, GROUND_V, SKY_F, SKY_V } from "./shaders";

type V3 = [number, number, number];
type Light = { zen: V3; hor: V3; sun: V3; amb: V3; lit: V3; deep: V3; night: number; alt: number };
const hex = (h: string) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V3;
const light = (zen: string, hor: string, sun: V3, amb: V3, night = 0, alt = 0.8, lit = "93d022", deep = "1c640d"): Light => ({ zen: hex(zen), hor: hex(hor), sun, amb, lit: hex(lit), deep: hex(deep), night, alt });
const NOON = light("0a50cf", "86c8ff", [0.62, 0.6, 0.54], [0.4, 0.42, 0.44]);
const NIGHT = light("070b2b", "26386f", [0.1, 0.13, 0.22], [0.11, 0.15, 0.27], 1, 0.7);
const DAY: [number, Light][] = [
  [0, NIGHT], [4.6, NIGHT], [5.7, light("28307c", "ff9d86", [0.5, 0.3, 0.26], [0.26, 0.24, 0.36], 0.25, 0.1)], [7, light("2f7ee0", "ffe2b0", [0.72, 0.56, 0.36], [0.32, 0.33, 0.38], 0, 0.3)],
  [9.5, NOON], [15.5, NOON], [17.6, light("2a6fd6", "ffd98f", [0.8, 0.56, 0.27], [0.32, 0.31, 0.36], 0, 0.3)], [19, light("3b3f9e", "ff8a5c", [0.72, 0.34, 0.2], [0.25, 0.22, 0.34], 0.05, 0.1)],
  [20.6, light("131a55", "8a4f8f", [0.2, 0.16, 0.24], [0.15, 0.16, 0.3], 0.7, 0.3)], [21.6, NIGHT], [24, NIGHT],
];
function lightAt(h: number): Light {
  const i = DAY.findIndex(([t]) => t > h);
  const [a, x] = DAY[i - 1];
  const [b, y] = DAY[i];
  const k = (h - a) / (b - a);
  const m = (p: number, q: number) => p + (q - p) * k;
  const v = (p: V3, q: V3) => p.map((n, j) => m(n, q[j])) as V3;
  return { zen: v(x.zen, y.zen), hor: v(x.hor, y.hor), sun: v(x.sun, y.sun), amb: v(x.amb, y.amb), lit: v(x.lit, y.lit), deep: v(x.deep, y.deep), night: m(x.night, y.night), alt: m(x.alt, y.alt) };
}

const bump = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
const step = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const hill = (x: number, z: number) => 15.5 * bump(x, z, 74, 86, 50, 46) + 5.2 * bump(x, z, -52, 74, 38, 30) + 4.4 * bump(x, z, 6, 150, 80, 34) + 0.42 * Math.sin(x * 0.11 + 0.6) * Math.sin(z * 0.09) * step(4, 30, z);

const EYE = 1.75;
const [FW, FH] = [256, 68]; // cells of cloud, all the way round
const WIND = 0.0042; // picture heights a second
type Puff = [x: number, y: number, rx: number, ry: number, much: number];
/** The heaps of cloud, in picture heights from the middle of each. One stands at either side, one is on its way. */
const HEAP: Puff[] = [[0, 0.62, 0.13, 0.16, 1], [0.05, 0.49, 0.2, 0.13, 1], [0.2, 0.43, 0.17, 0.075, 0.95], [-0.16, 0.46, 0.2, 0.12, 1], [0.02, 0.41, 0.3, 0.08, 1]];
const FLAT: Puff[] = [[0, 0.88, 0.15, 0.034, 0.74], [0.13, 0.905, 0.11, 0.032, 0.7]];

export class Land {
  private gl!: WebGL2RenderingContext;
  private prog: Record<string, { p: WebGLProgram; at: Record<string, WebGLUniformLocation> }> = {};
  private tex: WebGLTexture[] = [];
  private flowers: Float32Array = new Float32Array(120 * 4);
  private planted = 0;
  private buffer!: WebGLBuffer;
  private shape: { data: Uint8Array; side: number } | null = null;
  private field = new Float32Array(FW * FH);
  private want = new Float32Array(FW * FH);
  private vx = new Float32Array(FW * FH);
  private vy = new Float32Array(FW * FH);
  private bytes = new Uint8Array(FW * FH);
  private spare = new Float32Array(FW * FH);
  private touch = new Float32Array(32);
  private last = [0, 0]; // each of the two keeps four footprints
  private time = 40;
  private drift = 0;
  private hour = 12;
  private aspect = 0;
  private loop = 4;
  private level = 0.4;
  private f = 1;
  private pitch = 0;
  private eyeX = 0;
  private look = 0;
  gust = 0.3;
  /** 1 is a drawing dot per CSS pixel. Slow machines get fewer. */
  scale = 1;
  page: V3 = [1, 1, 1];
  /** Which side fades into the page, and over how much of the height. */
  bank = { solid: 0, fluff: 0.13, top: false };
  /** Only this part of the picture is needed (0…1, from the top left). Null is all of it. */
  only: [number, number, number, number] | null = null;
  /** Drawn by the processor, not by a card. */
  soft = false;
  private fence: WebGLSync | null = null;
  private since = 0;

  private constructor(private canvas: HTMLCanvasElement, private outline: () => Uint8Array) {}

  static async make(canvas: HTMLCanvasElement, outline: () => Uint8Array): Promise<Land> {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" });
    if (!gl) throw new Error("no webgl2");
    const land = new Land(canvas, outline);
    land.gl = gl;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    land.soft = /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
    const parts = [["sky", SKY_V, SKY_F], ["ground", GROUND_V, GROUND_F], ["blade", BLADE_V, BLADE_F], ["flower", FLOWER_V, FLOWER_F], ["bank", BANK_V, BANK_F]].map(([name, v, f]) => [name, land.program(v, f)] as const);
    const grain = await noise();
    // Asking about a shader before it is ready would hold up the page.
    const later = gl.getExtension("KHR_parallel_shader_compile");
    while (later && !gl.isContextLost() && parts.some(([, p]) => !gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 16));
    for (const [name, p] of parts) land.prog[name] = land.link(p);
    land.fill(grain);
    return land;
  }

  private fill(grain: Uint8Array) {
    const gl = this.gl;
    const texture = (unit: number, repeat: number, min: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, repeat], [gl.TEXTURE_WRAP_T, repeat], [gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.tex.push(t);
    };
    texture(0, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, grain);
    gl.generateMipmap(gl.TEXTURE_2D);
    texture(1, gl.REPEAT, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const strip: number[] = [];
    for (let j = 0; j < 89; j++) { for (let i = 0; i < 121; i++) strip.push(j * 121 + i, (j + 1) * 121 + i); strip.push((j + 1) * 121 + 120, (j + 1) * 121); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(strip), gl.STATIC_DRAW);
    this.strip = strip.length;
    this.buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.flowers, gl.DYNAMIC_DRAW);
    let s = 11;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 44; i++) { const z = 5.2 + 15 * rnd() ** 1.6; this.plant((rnd() < 0.5 ? -1 : 1) * z * (0.25 + 0.75 * rnd()) * 0.9, z, rnd() < 0.62 ? 0 : 1, -9); }
  }
  private strip = 0;

  private program(v: string, f: string) {
    const gl = this.gl;
    const p = gl.createProgram();
    for (const [kind, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return p;
  }

  private link(p: WebGLProgram) {
    const gl = this.gl;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([...gl.getAttachedShaders(p)!].map((s) => gl.getShaderInfoLog(s)).join("\n") || "link");
    const at: Record<string, WebGLUniformLocation> = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i)!.name; at[n.replace("[0]", "")] = gl.getUniformLocation(p, n)!; }
    return { p, at };
  }

  resize(w: number, h: number) {
    const [pw, ph] = [Math.max(2, Math.round(w * this.scale)), Math.max(2, Math.round(h * this.scale))];
    if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
    if (this.aspect === w / h) return;
    this.aspect = w / h;
    const fov = this.aspect < 0.8 ? 1.0 : 0.82;
    this.f = 1 / Math.tan(fov / 2);
    this.pitch = 0.17;
    this.level = 0.5 - (Math.tan(this.pitch) * this.f) / 2;
    // Narrow windows get smaller clouds, wide ones a longer row of them.
    const k = Math.min(1, 0.5 + this.aspect * 0.32);
    this.loop = Math.max(3.8, this.aspect * 1.7);
    this.drift = 0;
    this.want.fill(0);
    const heap = (x: number, turn: number, size: number, of = HEAP) => of.forEach(([a, b, c, d, m]) => this.puff([x + a * turn * size, 0.38 + (b - 0.38) * (of === HEAP ? size : 1), c * size, d * (of === HEAP ? size : 1), m]));
    heap(-0.02, 1, k);
    heap(this.aspect + 0.03, -1, k);
    heap((this.aspect + this.loop) / 2, 1, k * 0.72);
    heap(this.aspect * 0.68, 1, k, FLAT);
    heap(this.aspect + 0.9, 1, k, FLAT);
    this.field.set(this.want);
  }

  private puff([x, y, rx, ry, much]: Puff) {
    const on = this.want;
    const L = this.loop;
    for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
      const far = Math.abs(((((i + 0.5) / FW) * L - x) % L + L * 1.5) % L - L / 2);
      const d = (far / rx) ** 2 + (((j + 0.5) / FH - y) / ry) ** 2;
      if (d < 1) on[j * FW + i] = Math.max(on[j * FW + i], much * (1 - d) ** 0.7);
    }
  }

  /** What is under a point of the picture (0…1, from the top left): a place in the grass, or null for sky. */
  ground(u: number, v: number): [number, number] | null {
    const dx = ((u * 2 - 1) * this.aspect) / this.f;
    const dy = (1 - v * 2) / this.f;
    const [s, c] = [Math.sin(this.pitch), Math.cos(this.pitch)];
    const [ry, rz] = [dy * c + s, c - dy * s];
    for (let t = 2, was = 2; t < 190; was = t, t *= 1.06) {
      if (EYE + ry * t > hill(this.eyeX + dx * t, rz * t)) continue;
      const k = (t + was) / 2;
      return [this.eyeX + dx * k, rz * k];
    }
    return null;
  }

  /** Something is passing at this point, at this speed (picture heights a second). */
  pass(u: number, v: number, dx: number, dy: number, big: number, who: 0 | 1) {
    const speed = Math.hypot(dx, dy);
    const at = this.ground(u, v);
    if (at) {
      const r = Math.max(0.35, big * at[1] * 1.1);
      const last = (who * 4 + this.last[who]) * 4;
      if (Math.hypot(this.touch[last] - at[0], this.touch[last + 1] - at[1]) > r * 0.55) this.last[who] = (this.last[who] + 1) % 4;
      this.touch.set([at[0], at[1], r, Math.min(1, 0.45 + speed)], (who * 4 + this.last[who]) * 4);
    }
    this.push(u, 1 - v, dx, -dy, big);
  }
  private push(u: number, y: number, dx: number, dy: number, big: number) {
    const r = Math.max(2.4, big * FH * 1.1);
    const [cx, cy] = [((u * this.aspect - this.drift) / this.loop) * FW, y * FH];
    const rx = (r / this.loop) * (FW / FH);
    for (let j = Math.max(0, Math.floor(cy - r * 2)); j < Math.min(FH, cy + r * 2); j++) for (let n = Math.floor(cx - rx * 2); n < cx + rx * 2; n++) {
      const i = ((n % FW) + FW) % FW;
      const k = Math.exp(-(((n + 0.5 - cx) / rx) ** 2) - ((j + 0.5 - cy) / r) ** 2) * 0.5;
      const o = j * FW + i;
      this.vx[o] += ((dx / this.loop) * FW - this.vx[o]) * k;
      this.vy[o] += (dy * FH - this.vy[o]) * k;
    }
  }

  plant(x: number, z: number, kind = 0, born = this.time) {
    this.flowers.set([x, z, born, kind], (this.planted % 120) * 4);
    this.planted++;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.flowers);
  }

  /** A press on the wallpaper: a flower where there is grass, a cloud where there is sky. */
  tap(u: number, v: number, grown: boolean) {
    const at = this.ground(u, v);
    if (at) { this.plant(at[0], Math.max(4.4, at[1]), this.planted % 3 === 2 ? 1 : 0, grown ? -9 : this.time); return; }
    const data = (this.shape ??= (() => { const d = this.outline(); return { data: d, side: Math.sqrt(d.length) }; })());
    const size = 0.5;
    for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
      const L = this.loop;
      const x = (((((i + 0.5) / FW) * L + this.drift - u * this.aspect) % L + L * 1.5) % L - L / 2) / size + 0.5;
      const y = ((j + 0.5) / FH - (1 - v)) / size + 0.5;
      if (x < 0 || y < 0 || x >= 1 || y >= 1) continue;
      const m = data.data[Math.floor(y * data.side) * data.side + Math.floor(x * data.side)] / 255;
      const o = j * FW + i;
      this.field[o] = Math.max(this.field[o], Math.min(1, Math.max(0, m - 0.3) * 3));
    }
  }

  private weather(dt: number) {
    const { field, want, vx, vy, spare, bytes } = this;
    const heal = 1 - Math.exp(-dt * 0.2);
    const calm = Math.exp(-dt * 1.5);
    for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
      const o = j * FW + i;
      const x = (i - vx[o] * dt + FW * 4) % FW;
      const y = Math.min(FH - 1.001, Math.max(0, j - vy[o] * dt));
      const [a, b] = [x | 0, y | 0];
      const [p, q] = [x - a, y - b];
      const k = b * FW;
      const e = (a + 1) % FW;
      const v = (field[k + a] * (1 - p) + field[k + e] * p) * (1 - q) + (field[k + FW + a] * (1 - p) + field[k + FW + e] * p) * q;
      spare[o] = v + (want[o] - v) * heal;
    }
    field.set(spare);
    for (let o = 0; o < field.length; o++) { vx[o] *= calm; vy[o] *= calm; bytes[o] = Math.min(255, field[o] * 255); }
  }

  /** How many ms the card took over the last frame, once it is through with it. -1 while it is still at it, 0 if nothing was asked. */
  done(): number {
    if (!this.fence) return 0;
    const s = this.gl.clientWaitSync(this.fence, 0, 0);
    if (s === this.gl.TIMEOUT_EXPIRED) return -1;
    this.gl.deleteSync(this.fence);
    this.fence = null;
    return performance.now() - this.since;
  }

  /** `look` is where the pointer is, -1…1, or null to keep looking the same way. */
  draw(dt: number, hour: number, look: number | null) {
    const gl = this.gl;
    this.since = performance.now();
    this.time += dt;
    this.drift = (this.drift + dt * WIND * (0.4 + this.gust * 1.8)) % (this.loop * 64);
    // The clock on the wall runs to the new hour, whichever way is shorter.
    const gap = ((hour - this.hour + 36) % 24) - 12;
    this.hour = (this.hour + (dt ? gap * Math.min(1, dt * 3.2) : gap) + 24) % 24;
    const l = lightAt(this.hour);
    if (look !== null) this.look = look;
    this.eyeX += (this.look * 0.5 - this.eyeX) * Math.min(1, dt * 2.5);
    for (let i = 0; i < 8; i++) this.touch[i * 4 + 3] *= Math.exp(-dt * 1.1);
    if (dt) this.weather(Math.min(dt, 0.05));
    else for (let o = 0; o < this.bytes.length; o++) this.bytes[o] = this.field[o] * 255;
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, FW, FH, 0, gl.RED, gl.UNSIGNED_BYTE, this.bytes);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (this.only) {
      const [l, t, r, b] = this.only;
      const [cw, ch] = [this.canvas.width, this.canvas.height];
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.floor(l * cw), Math.floor((1 - b) * ch), Math.ceil((r - l) * cw) + 1, Math.ceil((b - t) * ch) + 1);
    } else gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    const sun = [-0.5, 0.35 + l.alt * 0.55, -0.28];
    const n = Math.hypot(...sun);
    const use = (name: string) => {
      const { p, at } = this.prog[name];
      gl.useProgram(p);
      gl.uniform1i(at.uNoise ?? null, 0);
      gl.uniform1i(at.uField ?? null, 1);
      gl.uniform4f(at.uView ?? null, this.f / this.aspect, this.f, Math.sin(this.pitch), Math.cos(this.pitch));
      gl.uniform3f(at.uEye ?? null, this.eyeX, EYE, 0);
      gl.uniform3f(at.uSunDir ?? null, sun[0] / n, sun[1] / n, sun[2] / n);
      for (const [k, v] of [["uZen", l.zen], ["uHor", l.hor], ["uSun", l.sun], ["uAmb", l.amb], ["uLit", l.lit], ["uDeep", l.deep], ["uPage", this.page]] as const) gl.uniform3fv(at[k] ?? null, v);
      gl.uniform1f(at.uTime ?? null, this.time);
      gl.uniform1f(at.uNight ?? null, l.night);
      gl.uniform1f(at.uGust ?? null, this.gust);
      gl.uniform4fv(at.uTouch ?? null, this.touch);
      gl.uniform2f(at.uRatio ?? null, this.aspect, this.drift);
      gl.uniform3f(at.uBank ?? null, this.bank.solid + this.bank.fluff, this.bank.top ? 1 : -1, this.bank.solid);
      return at;
    };
    const blades = Math.round(Math.min(44000, 12000 + this.aspect * 20000) * Math.min(1, 0.35 + this.scale * 0.65));
    gl.disable(gl.BLEND);
    use("ground");
    gl.drawElements(gl.TRIANGLE_STRIP, this.strip, gl.UNSIGNED_SHORT, 0);
    gl.uniform1f(use("blade").uCount, blades);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 5, blades);
    const at = use("sky");
    gl.uniform1f(at.uLevel, this.level);
    gl.uniform1f(at.uLoop, this.loop);
    gl.uniform3f(at.uMoon, this.aspect < 0.8 ? 0.24 : 0.2, 0.76, 0.05);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use("flower");
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(120, this.planted));
    gl.disableVertexAttribArray(0);
    if (this.bank.fluff) { gl.disable(gl.DEPTH_TEST); use("bank"); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (this.fence) gl.deleteSync(this.fence);
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }
}
