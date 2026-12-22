"use client";
import { Fragment, useLayoutEffect, useEffect, useRef, type ElementType } from "react";
import { mountHead } from "./engine";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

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
};

/** A headline that makes room for the animal. */
export function Shout({ as: Tag = "h2", rows, tall, height = [0.5, 0.42], minSide = 0.24, className = "" }: Props) {
  const wide = useRef<HTMLSpanElement>(null);
  const high = useRef<HTMLSpanElement>(null);
  useIso(() => {
    const opt = { height: () => innerHeight * (innerWidth > innerHeight ? height[0] : height[1]), minSide };
    const offs = [wide.current && mountHead(wide.current, { ...opt, narrowest: 122 }), high.current && mountHead(high.current, { ...opt, narrowest: 64 })];
    return () => offs.forEach((f) => f && f());
  }, []);
  const set = (r: string[], ref: typeof wide, cls: string) => (
    <span className={`shout-set ${cls}`} ref={ref} aria-hidden="true">
      {r.map((row, i) => (
        <span data-row key={i}>
          {[...row].map((ch, j) => (
            <Fragment key={j}>{ch === " " ? <i data-ch=" "> </i> : <i data-ch={ch}>{ch}</i>}</Fragment>
          ))}
        </span>
      ))}
    </span>
  );
  return (
    <Tag className={`shout ${className}`}>
      <span className="sr">{sentence(rows)}</span>
      {set(rows, wide, tall ? "only-wide" : "")}
      {tall && set(tall, high, "only-tall")}
    </Tag>
  );
}

const sentence = (rows: string[]) => { const s = rows.join(" ").toLowerCase(); return s[0].toUpperCase() + s.slice(1); };
