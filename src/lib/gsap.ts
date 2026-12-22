"use client";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
  gsap.ticker.lagSmoothing(0);
}
export { gsap, useGSAP };
