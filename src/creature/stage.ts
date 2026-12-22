/** Set by the canvas once it is up. */
export const stage: { draw: ((t: number) => void) | null; snap: (() => string) | null } = { draw: null, snap: null };
