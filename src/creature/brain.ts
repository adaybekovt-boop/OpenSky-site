// Where the animal is, what it looks at, how it feels. No WebGL in here: the headline solver reads the same pose.
import { Flight } from "./flight";
import { insideOutline, OUTLINE, TIP } from "./outline";

export type Pose = { x: number; y: number; size: number; rot: number };
type Goal = () => Pose;

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

class Brain {
  // pose: centre in viewport px, size = px per unit
  x = -400;
  y = 300;
  size = 0;
  /** The size it is on its way to. */
  aim = 0;
  rot = 0;
  yaw = 0;
  pitch = 0;
  squash = 0;
  vx = 0;
  vy = 0;
  lift = 0;
  // face
  gx = 0;
  gy = 0;
  lid = 1; // 1 shut … 0 open
  smile = 0;
  // world
  time = 0;
  reduced = false;
  ready = false;
  /** Nobody has asked for it yet: it is nowhere. */
  born = false;
  ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, seen: false, moved: 0 };
  over = false;
  dragging = false;
  mood: "awake" | "busy" | "puzzled" | "asleep" = "awake";
  frozenUntil = 0;
  /** Flight time multiplier while it builds: below 1 is hurry. 0 means the usual pace. */
  haste = 0;
  /** In the other browser window: it trails after that window when you drag it. */
  outdoors = false;
  /** Smiling for the camera. */
  cheese = false;
  /** Glued to its goal, for drawing lines with the tip. */
  tight = false;
  /** Strokes since the last frame, consumed by the fur. */
  stroke = { on: false, x: 0, y: 0, vx: 0, vy: 0 };

  private home: Goal = () => ({ x: innerWidth * 0.8, y: innerHeight * 0.5, size: 300, rot: 0 });
  private goal: Goal | null = null;
  private flight: { f: Flight; t: number; from: Pose; done: () => void } | null = null;
  private grab = { dx: 0, dy: 0 };
  private look: { x: number; y: number } | null = null;
  private nextBlink = 2;
  private blink = 0;
  private wince = 0;
  private wink = 0;
  private lastX = 0;
  private lastY = 0;

  get flying() { return !!this.flight; }

  setHome(g: Goal) {
    this.home = g;
    if (!this.goal && !this.dragging && this.ready && this.born) void this.launch();
  }

  /** Puts the tip on a point and resolves on arrival. */
  pointAt(target: () => { x: number; y: number }, size = 92): Promise<void> {
    this.goal = () => {
      const p = target();
      return { x: p.x - TIP[0] * size, y: p.y + TIP[1] * size, size, rot: 0 };
    };
    return this.launch();
  }
  moveTo(g: Goal): Promise<void> {
    this.goal = g;
    return this.launch();
  }
  /** Where it lives on this part of the page. */
  get rest() { return this.home(); }

  /** Follows a moving goal without a new flight. */
  follow(g: Goal) { this.goal = g; }
  /** Moves the tip exactly along a path; `at` gives the point now. */
  trace(at: () => { x: number; y: number }, size: number) {
    this.flight?.done();
    this.flight = null;
    this.tight = true;
    this.goal = () => { const p = at(); return { x: p.x - TIP[0] * size, y: p.y + TIP[1] * size, size, rot: 0 }; };
  }
  goHome(): Promise<void> {
    if (!this.goal) return Promise.resolve();
    this.goal = null;
    this.tight = false;
    return this.launch();
  }
  tap() { this.squash = 1; }
  /** The browser window was shoved: it feels that. */
  jolt(dx: number, dy: number) { this.vx -= dx * 34; this.vy -= dy * 34; }
  /** Comes in from above, where the browser tab is. */
  dropIn() { if (this.goal || this.reduced) return; this.y = -this.size; void this.launch(); }
  lookAt(p: { x: number; y: number } | null) { this.look = p; }
  shutEyes() { this.blink = 1; }

  private launch(): Promise<void> {
    this.flight?.done();
    this.tight = false;
    const to = (this.goal ?? this.home)();
    if (this.reduced) {
      Object.assign(this, to);
      this.flight = null;
      return Promise.resolve();
    }
    const d = Math.hypot(to.x - this.x, to.y - this.y) + Math.abs(to.size - this.size) * 0.5;
    // Small and purposeful it flies at the app's normal speed; big and at leisure at its "slow" setting.
    const scale = this.haste || (to.size < 140 && this.size < 140 ? 1.15 : 1.9);
    return new Promise((done) => (this.flight = { f: new Flight(d, scale), t: 0, from: { x: this.x, y: this.y, size: this.size, rot: this.rot }, done }));
  }

  toLocal(px: number, py: number): [number, number] {
    const c = Math.cos(this.rot);
    const s = Math.sin(this.rot);
    const dx = (px - this.x) / this.size;
    const dy = -(py - this.y) / this.size;
    return [dx * c + dy * s, -dx * s + dy * c];
  }
  hit(px: number, py: number) { return this.ready && this.size > 4 && insideOutline(...this.toLocal(px, py)); }

  /** Horizontal span of the silhouette between two viewport heights, or null. */
  span(top: number, bottom: number): [number, number] | null {
    if (!this.ready || this.haste || this.size < 4) return null;
    const c = Math.cos(this.rot) * this.size;
    const s = Math.sin(this.rot) * this.size;
    let lo = Infinity;
    let hi = -Infinity;
    let px = 0;
    let py = 0;
    for (let i = 0; i <= OUTLINE.length; i++) {
      const o = OUTLINE[i % OUTLINE.length];
      const x = this.x + o[0] * c - o[1] * s;
      const y = this.y - (o[0] * s + o[1] * c);
      if (i) {
        const y0 = Math.min(y, py);
        const y1 = Math.max(y, py);
        if (y1 >= top && y0 <= bottom) {
          for (const yy of [Math.max(top, y0), Math.min(bottom, y1)]) {
            const k = y1 - y0 < 1e-3 ? 0 : (yy - py) / (y - py);
            const xx = px + (x - px) * Math.min(1, Math.max(0, k));
            lo = Math.min(lo, xx);
            hi = Math.max(hi, xx);
          }
        }
      }
      px = x;
      py = y;
    }
    return hi > lo ? [lo, hi] : null;
  }

  pointer(x: number, y: number) {
    this.ptr.seen = true;
    this.ptr.moved = this.time;
    this.ptr.x = x;
    this.ptr.y = y;
    if (this.mood === "asleep") { this.mood = "awake"; this.wince = 0.25; }
  }
  press(x: number, y: number): boolean {
    if (!this.hit(x, y) || this.mood === "busy") return false;
    const [lx, ly] = this.toLocal(x, y);
    if (Math.hypot(lx - 0.028, ly - 0.116) < 0.1 || Math.hypot(lx + 0.154, ly - 0.081) < 0.1) this.wince = 0.9;
    this.dragging = true;
    this.flight?.done();
    this.flight = null;
    this.grab = { dx: this.x - x, dy: this.y - y };
    return true;
  }
  release() {
    if (!this.dragging) return;
    this.dragging = false;
    void this.launch();
  }

  tick(real: number) {
    const dt = Math.min(real, 0.05);
    const now = performance.now();
    if (!this.born || now < this.frozenUntil) return;
    this.time += dt;
    const p = this.ptr;
    const rest = (this.goal ?? this.home)();
    this.aim = rest.size;

    if (this.dragging) {
      this.x = damp(this.x, p.x + this.grab.dx, 22, dt);
      this.y = damp(this.y, p.y + this.grab.dy, 22, dt);
    } else if (this.flight) {
      const fl = this.flight;
      fl.t += real; // a slow machine drops frames, not speed
      const k = fl.f.progress(fl.t);
      const [x, y] = Flight.point(k, fl.from.x, fl.from.y, rest.x, rest.y);
      this.x = x;
      this.y = y;
      const ks = Math.min(1, fl.t / fl.f.duration);
      const e = ks * ks * (3 - 2 * ks);
      this.size = fl.from.size + (rest.size - fl.from.size) * e;
      this.rot = fl.from.rot + (rest.rot - fl.from.rot) * e;
      if (fl.t >= fl.f.duration) {
        this.flight = null;
        fl.done();
      }
    } else {
      const k = this.goal ? (this.tight ? 1e3 : 40) : this.outdoors ? 7 : 1e3; // at home it is glued to the page, so scrolling never smears it
      this.x = damp(this.x, rest.x, k, dt);
      this.y = damp(this.y, rest.y, k, dt);
      this.size = damp(this.size, rest.size, this.tight ? 40 : 12, dt);
      this.rot = damp(this.rot, rest.rot, 8, dt);
    }

    const vx = (this.x - this.lastX) / dt;
    const vy = (this.y - this.lastY) / dt;
    this.lastX = this.x;
    this.lastY = this.y;
    // Scrolling the page under it is not a movement of its own.
    const own = this.dragging || this.flight || this.goal || this.outdoors ? 1 : 0;
    this.vx = damp(this.vx, vx * own, 14, dt);
    this.vy = damp(this.vy, vy * own, 14, dt);
    this.lift = damp(this.lift, this.dragging || this.flight ? 1 : 0, 8, dt);
    this.squash = damp(this.squash, 0, 11, dt);
    const cap = (v: number, m: number) => Math.max(-m, Math.min(m, v));
    this.yaw = damp(this.yaw, cap(this.vx / 2600, 0.6) + this.gx * 0.16, 10, dt);
    this.pitch = damp(this.pitch, cap(this.vy / 2600, 0.6) - this.gy * 0.12, 10, dt);
    if (this.dragging) this.rot = damp(this.rot, cap(this.vx / 4200, 0.5), 9, dt);

    // Eyes: a named target, else your pointer, else wherever it is going.
    const see = this.look ?? (p.seen ? p : null);
    let tx = 0.25;
    let ty = 0.3;
    if (see) {
      const dx = see.x - this.x;
      const dy = see.y - this.y;
      const d = Math.hypot(dx, dy) || 1;
      const m = Math.min(1, d / (this.size * 0.45 + 60));
      tx = (dx / d) * m;
      ty = (-dy / d) * m;
    }
    if (this.mood === "puzzled") { tx = Math.sin(this.time * 2.1) * 0.7; ty = 0.75; }
    this.gx = damp(this.gx, tx, 16, dt);
    this.gy = damp(this.gy, ty, 16, dt);

    this.over = !this.dragging && this.hit(p.x, p.y);
    const speed = Math.hypot(p.vx, p.vy);
    const stroking = this.over && speed > 60;
    this.smile = damp(this.smile, this.cheese || stroking || (this.over && this.smile > 0.3) ? 1 : 0, stroking || this.cheese ? 9 : 1.6, dt);
    if (this.mood === "awake" && p.seen && this.time - p.moved > 25 && !this.goal) this.mood = "asleep";

    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.blink = 1;
      this.nextBlink = 2.2 + ((this.time * 7.3) % 3.4);
    }
    this.blink = Math.max(0, this.blink - dt * 7);
    this.wince = Math.max(0, this.wince - dt);
    this.wink = damp(this.wink, this.wince > 0 ? 1 : 0, 26, dt);
    const drowse = this.mood === "asleep" ? 1 : this.mood === "puzzled" ? 0.22 : 0;
    this.lid = Math.max(damp(this.lid, drowse, this.mood === "asleep" ? 2.5 : 14, dt), 0);
    p.vx = damp(p.vx, 0, 9, dt);
    p.vy = damp(p.vy, 0, 9, dt);
  }

  get shut() { return Math.min(1, Math.max(this.lid, Math.sin(this.blink * Math.PI), this.wink)); }
}

export const brain = new Brain();
