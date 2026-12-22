// Port of CursorFlight (CursorMotion.swift): a gentle arc, soft take-off, a hint of overshoot.
export class Flight {
  readonly duration: number;
  private z: number;
  constructor(readonly distance: number, timeScale = 1) {
    const base = Math.min(0.4, 0.14 + distance / 3800);
    const l = Math.log(Math.min(0.03, Math.max(0.004, 8 / Math.max(distance, 1))));
    this.z = -l / Math.sqrt(Math.PI * Math.PI + l * l);
    this.duration = base * timeScale;
  }
  progress(t: number): number {
    if (this.duration <= 0) return 1;
    const u = Math.max(0, t) / this.duration;
    const tau = u <= 1 ? Math.pow(u, 1.25) : 1 + 1.25 * (u - 1);
    const om = 8 / this.z;
    const wd = om * Math.sqrt(1 - this.z * this.z);
    return 1 - Math.exp(-this.z * om * tau) * (Math.cos(wd * tau) + ((this.z * om) / wd) * Math.sin(wd * tau));
  }
  static point(p: number, ax: number, ay: number, bx: number, by: number): [number, number] {
    const dx = bx - ax;
    const dy = by - ay;
    const d = Math.hypot(dx, dy);
    const bend = Math.min(90, d * 0.16);
    const cx = (ax + bx) / 2 - (d ? dy / d : 0) * bend;
    const cy = (ay + by) / 2 + (d ? dx / d : 0) * bend;
    const q = 1 - p;
    return [q * q * ax + 2 * q * p * cx + p * p * bx, q * q * ay + 2 * q * p * cy + p * p * by];
  }
}
