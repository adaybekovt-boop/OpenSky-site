"use client";
import type { ReactNode } from "react";
import { say } from "@/agent/agent";

/** A phrase you can say. Pressing it is the same as typing it. */
export function Say({ children, text, className = "", lang }: { children: ReactNode; text?: string; className?: string; lang?: string }) {
  return (
    <button type="button" className={`say ${className}`} lang={lang} onClick={() => void say(text ?? String(children))}>
      {children}
    </button>
  );
}
