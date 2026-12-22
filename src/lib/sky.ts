/** The page is white. Only the wallpaper knows what time it is, and at night the page goes dark with it. */
export const isNight = (h: number) => h < 6 || h > 20;
/** The hour it opens at: noon, like the wallpaper everybody remembers. */
export const NOON = 12;
export const page = (h: number) => (isNight(h) ? "#11142a" : "#ffffff");
/** The top of the sky, for the browser's own chrome and the empty tab. */
export const air = (h: number) => (isNight(h) ? "#0a0f33" : "#0a50cf");
/** hex → sRGB 0…1, for WebGL. */
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
/** The light that falls on the plush cursor from around it. */
export const tint = (h: number) => rgb(isNight(h) ? "#26386f" : "#86c8ff");
