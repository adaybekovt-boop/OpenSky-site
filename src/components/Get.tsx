"use client";
import { useEffect, useState } from "react";
import { DOWNLOAD, RELEASES, SOURCE } from "@/data/links";
import { site } from "@/build/builder";
import { useT } from "@/lib/lang";
import { useStore } from "@/lib/store";
import { world } from "@/lib/world";
import { Wallpaper } from "@/land/Wallpaper";
import { Shout } from "@/type/Shout";
import { Cap } from "./Sticker";

export function Get() {
  const [mac, setMac] = useState(true);
  const [copied, setCopied] = useState(false);
  const t = useT();
  useEffect(() => setMac(/Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2), []);
  return (
    <section id="get" className="get-it">
      <div className="arena">
        <Shout rows={t.get.wide} height={[0.3, 0.24]} />
        <span className="perch perch-get" data-perch />
      </div>
      <div className="get-row">
        <a className="get get-big" href={DOWNLOAD} data-build="stick">{t.download}</a>
        <p className="line line-s" data-build="stick">{t.get.beta}</p>
        {!mac && <button type="button" className="cap" data-build="stick" onClick={() => void navigator.clipboard?.writeText(DOWNLOAD).then(() => setCopied(true))}>{copied ? t.get.copied : t.get.copy}</button>}
      </div>
    </section>
  );
}

/** The last thing on the page is the wallpaper again. */
export function Foot() {
  // The other alphabet is a font of its own: it is fetched once the page stands, not while it is being built.
  const live = useStore(site, (s) => s.phase === "live");
  const t = useT();
  return (
    <footer>
      <Wallpaper where="end" />
      <Cap tilt={-1}>{t.get.again}</Cap>
      <Cap tilt={1}>{live ? t.zip.cap : t.zip.mark}</Cap>
      <Mute />
      <a href={SOURCE} data-build="stick">{t.get.source}</a>
      <a href={RELEASES} data-build="stick">{t.get.releases}</a>
    </footer>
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
