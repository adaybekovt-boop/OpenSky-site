"use client";
import { useEffect, useState } from "react";
import { DOWNLOAD, RELEASES, SOURCE } from "@/data/links";
import { asset } from "@/lib/asset";
import { useStore } from "@/lib/store";
import { world } from "@/lib/world";
import { Shout } from "@/type/Shout";
import { Cap, Plush, Toy } from "./Sticker";

export function Get() {
  const [mac, setMac] = useState(true);
  const [copied, setCopied] = useState(false);
  useEffect(() => setMac(/Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2), []);
  const focus = () => document.getElementById("command")?.focus();
  return (
    <section id="get" className="get-it">
      <div className="arena">
        <Shout rows={["GET THE", "OTHER ONE"]} height={[0.44, 0.34]} />
        <span className="perch perch-get" data-perch />
      </div>
      <div className="get-row">
        <a className="get get-big" href={DOWNLOAD} data-build="stick">Download for Mac</a>
        <p className="line line-s" data-build="stick">0.0.2 beta, 16 MB. macOS 14 or later, Apple Silicon. It understands English, but its menus are in Russian and it still calls itself SkyDrive.</p>
        {!mac && <button type="button" className="cap" data-build="stick" onClick={() => void navigator.clipboard?.writeText(DOWNLOAD).then(() => setCopied(true))}>{copied ? "link copied" : "copy the link for your Mac"}</button>}
      </div>
      <ol className="steps">
        <li>
          <div className="win win-drag" data-build="stick" aria-hidden="true">
            <img className="app-icon" src={asset("/mark.png")} width={192} height={192} alt="" draggable={false} />
            <Plush name="folder" />
          </div>
          <p className="line line-s" data-build="stick">Drag it to Applications.</p>
        </li>
        <li>
          <div className="win win-gate" data-build="stick" aria-hidden="true">
            <p>“SkyDrive” was blocked to protect your Mac.</p>
            <span className="fake">Open Anyway</span>
          </div>
          <p className="line line-s" data-build="stick">macOS stops it once, because Apple hasn’t checked the beta. Allow it in System Settings, Privacy &amp; Security.</p>
        </li>
        <li>
          <div className="keys">
            <Toy name="option" onPress={focus} aria="Option" tilt={-4} />
            <Toy name="space" onPress={focus} aria="Space, opens the command field" tilt={2} />
          </div>
          <p className="line line-s" data-build="stick">Press ⌥ Space and type “volume 30”.</p>
        </li>
      </ol>
      <footer>
        <Cap tilt={-1}>build this site again</Cap>
        <Mute />
        <a href={SOURCE} data-build="stick">Source code</a>
        <a href={RELEASES} data-build="stick">All releases</a>
      </footer>
    </section>
  );
}

function Mute() {
  const muted = useStore(world, (w) => w.muted || w.volume === 0);
  return (
    <button type="button" className="mute" data-build="stick" aria-pressed={muted} onClick={() => world.set(muted ? { muted: false, volume: world.get().volume || 70 } : { muted: true })}>
      {muted ? "Sound is off" : "Sound is on"}
    </button>
  );
}
