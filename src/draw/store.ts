"use client";
import { createStore } from "@/lib/store";
import type { P, Shape } from "./shape";

export type Toy = Shape & { id: number; color: string; src: string };
/** `flat`: cut out, not stuffed yet. `plush`: lying where you drew it. `held`: it is your pointer now. */
export const drawn = createStore<{ line: P[]; toy: Toy | null; state: "flat" | "plush" | "held" }>({ line: [], toy: null, state: "flat" });
