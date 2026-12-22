"use client";
import { useEffect, useState } from "react";
import { DOWNLOAD, RELEASES, SOURCE } from "@/data/links";
import { asset } from "@/lib/asset";
import { site } from "@/build/builder";
import { useT } from "@/lib/lang";
import { useStore } from "@/lib/store";
import { world } from "@/lib/world";
import { Wallpaper } from "@/land/Wallpaper";
import { Shout } from "@/type/Shout";
import { Cap, Plush, Toy } from "./Sticker";

export function Get() {
  const [mac, setMac] = useState(true);
  const [copied, setCopied] = useState(false);
  // The other alphabet is a font of its own: it is fetched once the page stands, not while it is being built.
  const live = useStore(site, (s) => s.phase === "live");
  const t = useT();
  useEffect(() => setMac(/Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2), []);
  const focus = () => document.getElementById("command")?.focus();
  return (
    <section id="get" className="get-it">
      <div className="arena">
        <Shout rows={t.get.wide} height={[0.44, 0.34]} />
        <span className="perch perch-get" data-perch />
      </div>
      <div className="get-row">
        <a className="get get-big" href={DOWNLOAD} data-build="stick">{t.download}</a>
        <p className="line line-s" data-build="stick">{t.get.beta}</p>
        {!mac && <button type="button" className="cap" data-build="stick" onClick={() => void navigator.clipboard?.writeText(DOWNLOAD).then(() => setCopied(true))}>{copied ? t.get.copied : t.get.copy}</button>}
      </div>
      <ol className="steps">
        <li>
          <div className="win win-drag" data-build="stick" aria-hidden="true">
            <img className="app-icon" src={asset("/mark.png")} width={192} height={192} alt="" draggable={false} />
            <Plush name="folder" />
          </div>
          <p className="line line-s" data-build="stick">{t.get.drag}</p>
        </li>
        <li>
          <div className="win win-gate" data-build="stick" aria-hidden="true">
            <p>{t.get.blocked}</p>
            <span className="fake">{t.get.anyway}</span>
          </div>
          <p className="line line-s" data-build="stick">{t.get.allow}</p>
        </li>
        <li>
          <div className="keys">
            <Toy name="option" onPress={focus} aria={t.get.option} tilt={-4} />
            <Toy name="space" onPress={focus} aria={t.get.space} tilt={2} />
          </div>
          <p className="line line-s" data-build="stick">{t.get.press}</p>
        </li>
      </ol>
      <footer>
        <Wallpaper where="end" />
        <Cap tilt={-1}>{t.get.again}</Cap>
        <Cap tilt={1}>{live ? t.zip.cap : t.zip.mark}</Cap>
        <Mute />
        <a href={SOURCE} data-build="stick">{t.get.source}</a>
        <a href={RELEASES} data-build="stick">{t.get.releases}</a>
      </footer>
    </section>
  );
}

function Mute() {
  const muted = useStore(world, (w) => w.muted || w.volume === 0);
  const t = useT();
  return (
    <button type="button" className="mute" data-build="stick" aria-pressed={muted} onClick={() => world.set(muted ? { muted: false, volume: world.get().volume || 70 } : { muted: true })}>
      {muted ? t.get.muted : t.get.mute}
    </button>
  );
}
