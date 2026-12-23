"use client";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { desk } from "@/paper/desk";
import { holes, whole } from "@/paper/holes";

/** What is missing from the page. The canvases are filled with the wallpaper by land/mount.ts. */
export function Holes() {
  const list = useStore(holes, (h) => h.list);
  const { on, x, y } = useStore(desk, (d) => d);
  // They are holes in one layout. In another they would be somewhere else.
  useEffect(() => {
    let w = innerWidth;
    const fit = () => { if (innerWidth !== w) { w = innerWidth; whole(); } };
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);
  return (
    <div className="holes" aria-hidden="true">
      {list.map((h) => (
        <div className="hole" key={h.id} style={{ left: h.x, top: h.y, width: h.side, height: h.side }}>
          <canvas data-hole style={{ clipPath: `path("${h.d}")` }} />
          <svg viewBox={`0 0 ${h.side} ${h.side}`}>
            <clipPath id={`hole-${h.id}`}><path d={h.d} /></clipPath>
            {/* Where two of them meet there is no paper left to have an edge. */}
            <mask id={`rim-${h.id}`} maskUnits="userSpaceOnUse" x={-20} y={-20} width={h.side + 40} height={h.side + 40}>
              <rect x={-20} y={-20} width={h.side + 40} height={h.side + 40} fill="#fff" />
              {list.map((o) => o !== h && !o.shut && <path key={o.id} d={o.d} transform={`translate(${o.x - h.x} ${o.y - h.y})`} />)}
            </mask>
            <g mask={`url(#rim-${h.id})`}>
              <g clipPath={`url(#hole-${h.id})`}><path className="hole-shade" d={h.d} /></g>
              <path className="hole-edge" d={h.d} />
            </g>
          </svg>
          {h.shut && <i style={{ clipPath: `path("${h.d}")` }} />}
        </div>
      ))}
      <canvas data-hole="desk" className="hole-desk" style={{ clipPath: `circle(${on ? "150vmax" : "0px"} at ${x}px ${y}px)`, visibility: on ? "visible" : "hidden" }} />
    </div>
  );
}
