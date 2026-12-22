/** Public files, wherever the site is mounted (GitHub Pages serves a project site from a subfolder). */
export const asset = (p: string) => (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + p;
