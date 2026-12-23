"use client";
import { createStore } from "@/lib/store";
import type { P, Shape } from "./shape";

export type Toy = Shape & { id: number; color: string; src: string };
/** `flat`: cut out, not stuffed yet. `plush`: lying where you drew it. `held`: it is your pointer now. */
// `scissors`: the line is a cut, not a drawing. `armed`: on a touch screen, the next finger on the sky draws instead of scrolling.
export const drawn = createStore<{ line: P[]; toy: Toy | null; state: "flat" | "plush" | "held"; armed: boolean; scissors: boolean }>({ line: [], toy: null, state: "flat", armed: false, scissors: false });
