import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { asset } from "@/lib/asset";
import { css, isNight, SKY } from "@/lib/sky";
import "./globals.css";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const title = "OpenSky. Your Mac has two cursors";
const description = "A Mac app with a cursor of its own. Say or type what you want done and it does it, while yours stays where you left it.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title,
  description,
  icons: { icon: asset("/mark.png"), apple: asset("/mark.png") },
  openGraph: { title, description, type: "website", images: [{ url: asset("/og.png"), width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#5cbdf8" };

// The sky has to be right before the first paint, so this runs ahead of the page.
const firstLight = `(function(){var s=${JSON.stringify(SKY.map((_, h) => css(h)))},n=${JSON.stringify(SKY.map((_, h) => isNight(h)))},h=new Date().getHours(),r=document.documentElement;r.style.setProperty("--sky",s[h]);r.dataset.night=n[h];try{var q=(location.search.match(/^\\?(ru|en)\\b/)||[])[1]||localStorage.getItem("lang")}catch(e){}q=q||(/^ru/i.test(navigator.language)?"ru":"en");if(q==="ru"){r.lang="ru";var l=document.createElement("link");l.rel="preload";l.as="font";l.type="font/woff2";l.crossOrigin="";l.href=${JSON.stringify(asset("/fonts/flex-cyrillic.woff2"))};document.head.appendChild(l)}r.classList.add("js");if(!/\\/window\\/?$/.test(location.pathname))r.dataset.blank="";setTimeout(function(){if(!window.__up){r.classList.remove("js");delete r.dataset.blank;r.lang="en"}},8000)})()`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preload" href={asset("/fonts/flex-latin.woff2")} as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href={asset("/fur.webp")} as="image" />
        <style dangerouslySetInnerHTML={{ __html: `@font-face{font-family:Flex;src:url(${asset("/fonts/flex-latin.woff2")}) format("woff2");font-weight:100 1000;font-stretch:25% 151%;font-display:swap;unicode-range:U+0000-03FF,U+2000-22FF}@font-face{font-family:Flex;src:url(${asset("/fonts/flex-cyrillic.woff2")}) format("woff2");font-weight:100 1000;font-stretch:25% 151%;font-display:swap;unicode-range:U+0400-052F}` }} />
        <script dangerouslySetInnerHTML={{ __html: firstLight }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
