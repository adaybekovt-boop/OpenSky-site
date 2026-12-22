"use client";
import { useEffect, useState } from "react";
import { hud, keepHud } from "@/agent/hud";
import { DOWNLOAD } from "@/data/links";
import { useT } from "@/lib/lang";
import { useStore } from "@/lib/store";
import { setHour, world } from "@/lib/world";
import { Pill } from "./Pill";
import { Plush } from "./Sticker";
import { Zip } from "./Zip";

export function Bar() {
  const t = useT();
  return (
    <>
      <Pill />
      <Hud />
      <Zip />
      <header className="bar">
        <a className="name" href="#top" data-build="stick">OpenSky</a>
        <a className="get" href={DOWNLOAD} data-build="stick">{t.download}</a>
      </header>
    </>
  );
}

function Hud() {
  const { kind, at } = useStore(hud, (h) => h);
  const t = useT();
  const { volume, muted, hour, place, tz } = useStore(world, (w) => w);
  useEffect(() => {
    if (!kind) return;
    const gone = setTimeout(() => hud.set({ kind: "" }), 3200);
    return () => clearTimeout(gone);
  }, [kind, at, volume, hour]);
  const [time, setTime] = useState("");
  useEffect(() => {
    const hh = String(hour).padStart(2, "0");
    setTime(place && place !== "set" ? new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz || undefined }) : `${hh}:00`);
  }, [hour, place, tz, at]);
  if (!kind) return null;
  const night = hour < 6 || hour > 20;
  return (
    <div className="hud" onPointerDown={keepHud}>
      <Plush name={kind === "sound" ? "speaker" : night ? "moon" : "sun"} eager />
      {kind === "sound"
        ? <input id="sound" type="range" min={0} max={100} value={volume} aria-label={t.hud.volume} onChange={(e) => { keepHud(); world.set({ volume: Number(e.target.value), muted: false }); }} />
        : <input id="hour" type="range" min={0} max={23} value={hour} aria-label={t.hud.hour} aria-valuetext={time} onChange={(e) => { keepHud(); setHour(Number(e.target.value), "set"); }} />}
      <span className="hud-n">{kind === "sound" ? (muted ? t.hud.muted : volume) : time}</span>
    </div>
  );
}
