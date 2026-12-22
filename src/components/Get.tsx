"use client";
import { useEffect, useState } from "react";
import { DOWNLOAD, RELEASES, SOURCE } from "@/data/links";
import { Shout } from "@/type/Shout";

export function Get() {
  const [mac, setMac] = useState(true);
  const [copied, setCopied] = useState(false);
  useEffect(() => setMac(/Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2), []);
  return (
    <section id="get" className="get-it">
      <div className="arena">
        <Shout rows={["TAKE IT", "HOME"]} height={[0.56, 0.4]} />
        <span className="perch perch-get" data-perch />
      </div>
      <div className="get-grid">
        <div>
          <a className="download" href={DOWNLOAD}>Download for Mac</a>
          <p className="figures">0.0.2 beta, 16 MB. macOS 14 or later on Apple Silicon.</p>
          {!mac && (
            <p className="plain">
              This device can’t run it.{" "}
              <button type="button" className="say" onClick={() => void navigator.clipboard?.writeText(DOWNLOAD).then(() => setCopied(true))}>{copied ? "link copied" : "copy the link for your Mac"}</button>
            </p>
          )}
          <p className="plain">The app still goes by its earlier name, SkyDrive, and its menus are in Russian. It understands both languages.</p>
        </div>
        <ol className="steps">
          <li>Open the file and drag SkyDrive to Applications.</li>
          <li>The first launch gets blocked, because Apple has not notarized the beta. On macOS 15 and later, go to System Settings, Privacy &amp; Security, and press Open Anyway. On macOS 14, Control-click the app and choose Open.</li>
          <li>Press ⌥ Space and type “volume 30”. That works with no permissions and no key.</li>
        </ol>
      </div>
      <footer>
        <a href={SOURCE}>Source code</a>
        <a href={RELEASES}>All releases</a>
      </footer>
    </section>
  );
}
