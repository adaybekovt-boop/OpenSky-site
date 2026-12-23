"use client";
import { Fragment, useLayoutEffect, useEffect, useRef, type CSSProperties, type ElementType } from "react";
import { useLang } from "@/lib/lang";
import { mountHead } from "./engine";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

const TILT = [-1.6, 1.1, -0.5, 1.9, -1.2, 0.6, -2.1];

type Props = {
  as?: ElementType;
  rows: string[];
  /** Rows for portrait screens. */
  tall?: string[];
  /** Most of the viewport height it may take, landscape and portrait. */
  height?: [number, number];
  /** Smallest share of the line the letters will move into beside the animal. */
  minSide?: number;
  className?: string;
  /** Somebody wrote these rows: `open` while they are at it. */
  own?: { open: boolean; edit: () => void };
};

/** A headline of letter stickers that make room for the animal. */
export function Shout({ as: Tag = "h2", rows, tall, height = [0.5, 0.42], minSide = 0.24, className = "", own }: Props) {
  const wide = useRef<HTMLSpanElement>(null);
  const high = useRef<HTMLSpanElement>(null);
  const now = useLang();
  // The builder has been here already: a new letter puts itself down.
  const fresh = !!own && typeof document !== "undefined" && !!wide.current?.closest("[data-placed]");
  useIso(() => {
    const opt = { height: () => innerHeight * (innerWidth > innerHeight ? height[0] : height[1]), minSide };
    const offs = [wide.current && mountHead(wide.current, { ...opt, narrowest: 122 }), high.current && mountHead(high.current, { ...opt, narrowest: 64 })];
    return () => offs.forEach((f) => f && f());
  }, [now, rows.join("|"), tall?.join("|")]);
  const set = (r: string[], ref: typeof wide, cls: string) => (
    <span key={cls + now} className={`shout-set ${cls}`} ref={ref} aria-hidden="true">
      {r.map((row, i) => (
        <span data-row key={i}>
          {[...row].map((ch, j) => (
            <Fragment key={j}>{ch === " " ? <i data-ch=" "> </i> : <i data-ch={ch}><b data-c={ch} data-on={fresh ? "" : undefined} style={{ "--tilt": `${TILT[(i * 5 + j) % TILT.length]}deg` } as CSSProperties}>{ch}</b></i>}</Fragment>
          ))}
        </span>
      ))}
      {own && <u key={r.join("|")} data-caret="" data-open={own.open || undefined} />}
    </span>
  );
  return (
    <Tag className={`shout ${className}`} data-build="letters" onClick={own?.edit}>
      <span className="sr">{sentence(rows)}</span>
      {set(rows, wide, tall ? "only-wide" : "")}
      {tall && set(tall, high, "only-tall")}
    </Tag>
  );
}

const sentence = (rows: string[]) => { const s = rows.join(" ").toLowerCase(); return s[0].toUpperCase() + s.slice(1); };
