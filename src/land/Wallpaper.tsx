/** A window onto the wallpaper. The drawing itself comes in later (mount.ts); until then, and without WebGL, it is flat colour. */
export const Wallpaper = ({ where }: { where: "top" | "end" | "full" }) => <div className={`land land-${where}`} data-land={where} aria-hidden="true" />;
