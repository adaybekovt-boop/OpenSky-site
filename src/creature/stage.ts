/** Set by the canvas once it is up. `ms` is how long the last frame took. */
export const stage: { draw: ((t: number) => void) | null; snap: (() => string) | null; ms: number } = { draw: null, snap: null, ms: 0 };
