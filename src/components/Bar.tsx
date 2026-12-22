"use client";
import { useEffect, useState } from "react";
import { DOWNLOAD } from "@/data/links";
import { useStore } from "@/lib/store";
import { setHour, world } from "@/lib/world";
import { Notch } from "./Notch";

export function Bar() {
  return (
    <>
    <Notch />
    <header className="bar">
      <a className="name" href="#top">OpenSky</a>
      <div className="dials">
        <Sound />
        <Hour />
      </div>
      <a className="get" href={DOWNLOAD}>Download</a>
    </header>
    </>
  );
}

function Sound() {
  const { volume, muted } = useStore(world, (w) => w);
  return (
    <label className="dial">
      <span>{muted ? "Muted" : `Sound ${volume}`}</span>
      <input id="sound" type="range" min={0} max={100} value={volume} onChange={(e) => world.set({ volume: Number(e.target.value), muted: false })} />
    </label>
  );
}

function Hour() {
  const { hour, place, tz } = useStore(world, (w) => w);
  const [, tick] = useState(0);
  const [live, setLive] = useState(false);
  useEffect(() => {
    setLive(true);
    const t = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, []);
  const hh = String(hour).padStart(2, "0");
  const time = !live || place === "set" ? `${hh}:00` : new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz || undefined });
  return (
    <div className="dial dial-hour">
      <span>
        <label htmlFor="hour">{place && place !== "set" ? `${place} ${time}` : time}</label>
        {place && <button type="button" className="reset" onClick={() => setHour(new Date().getHours())} aria-label="Back to the current time">Now</button>}
      </span>
      <input id="hour" type="range" min={0} max={23} value={hour} aria-label="Hour of the sky" aria-valuetext={`${hh}:00`} onChange={(e) => setHour(Number(e.target.value), "set")} />
    </div>
  );
}
