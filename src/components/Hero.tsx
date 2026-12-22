"use client";
import { DOWNLOAD } from "@/data/links";
import { useT } from "@/lib/lang";
import { Wallpaper } from "@/land/Wallpaper";
import { Shout } from "@/type/Shout";

export function Hero() {
  const t = useT();
  return (
    <section id="top" className="hero">
      <Wallpaper where="top" />
      <div className="arena">
        <Shout as="h1" rows={t.hero.wide} tall={t.hero.tall} height={[0.3, 0.3]} />
        <span className="perch perch-hero" data-perch />
      </div>
      <p className="line what" data-build="stick">{t.hero.what}</p>
      <a className="get get-hero" href={DOWNLOAD} data-build="stick">{t.download}</a>
    </section>
  );
}
