"use client";
// The parts of the page a command can change: volume, hour, brightness.
import { css, isNight, srgb } from "./sky";
import { createStore, useStore } from "./store";

export const world = createStore({ volume: 70, muted: false, hour: 12, place: "", tz: "", brightness: 100 });
export const loudness = () => (world.get().muted ? 0 : world.get().volume);

/** `place` is a city, "set" when someone picked the hour, or empty when it is simply the time. */
export function setHour(hour: number, place = "", tz = "") {
  world.set({ hour, place, tz });
  const r = document.documentElement;
  r.style.setProperty("--sky", css(hour));
  r.dataset.night = String(isNight(hour));
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", rgb(hour));
}

const rgb = (h: number) => `rgb(${srgb(h).map((v) => Math.round(v * 255)).join(",")})`;
export const useBrightness = () => useStore(world, (w) => w.brightness);
