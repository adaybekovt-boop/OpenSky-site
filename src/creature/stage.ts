/** Set by the canvas once it is up. `ms` is how long the last frame took. */
export const stage: {
  draw: ((t: number) => void) | null; snap: (() => string) | null; ms: number;
  /** The wallpaper: a frame of it, and a copy of what it shows. `push` is how hard the window is being shaken. */
  land: ((dt: number) => void) | null; view: ((to: HTMLCanvasElement) => boolean) | null; push: number;
} = { draw: null, snap: null, ms: 0, land: null, view: null, push: 0 };
