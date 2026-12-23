"use client";
import { useRef } from "react";
import { DOWNLOAD } from "@/data/links";
import { useT } from "@/lib/lang";
import { useStore } from "@/lib/store";
import { Wallpaper } from "@/land/Wallpaper";
import { begin, end, headline, MOST, rowsFor, write } from "@/type/headline";
import { Shout } from "@/type/Shout";

/** The headline is a field: press it and write your own. */
export function Hero() {
  const t = useT();
  const { text, open } = useStore(headline, (h) => h);
  const field = useRef<HTMLInputElement>(null);
  const mine = text.trim();
  return (
    <section id="top" className="hero">
      <Wallpaper where="top" />
      <div className="arena">
        <Shout as="h1" rows={mine ? rowsFor(mine, false) : t.hero.wide} tall={mine ? rowsFor(mine, true) : t.hero.tall} height={[0.25, 0.195]} own={{ open, edit: () => field.current?.focus({ preventScroll: true }) }} />
        <input
          ref={field} className="rewrite" aria-label={t.write.field} value={text} maxLength={MOST * 2} autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="done"
          onFocus={begin} onChange={(e) => write(e.target.value)} onBlur={() => end(true)}
          onKeyDown={(e) => { if (e.key === "Escape") { end(false); field.current?.blur(); } else if (e.key === "Enter") field.current?.blur(); }}
        />
        <span className="perch perch-hero" data-perch />
      </div>
      <p className="line what" data-build="stick">{t.hero.what}</p>
      <a className="get get-hero" href={DOWNLOAD} data-build="stick">{t.download}</a>
    </section>
  );
}
