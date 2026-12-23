# OpenSky site

The website for [OpenSky](https://github.com/adaybekovt-boop/OpenSky), a Mac app with a cursor of its own. The command bar on the page runs the app's real phrasebook in the browser.

## Run it

```bash
npm install
npm run dev
```

`npm run build` writes a static site to `out/`.

## Publish it

**Cloudflare Workers.** Leave the build command empty, deploy command `npx wrangler deploy`. `wrangler.jsonc` builds the site and points at `out/`. Set the build variable `NEXT_PUBLIC_SITE_URL` to the site's address so link previews find their image.

**GitHub Pages.** Settings, Pages, Source: GitHub Actions. After that every push to `main` publishes through `.github/workflows/pages.yml`.

## Keep it in step with the app

With the app's repository checked out next to this one:

```bash
npm run library   # repacks Commands/*.json and recounts the numbers quoted on the page
npm test          # checks the browser matcher against the phrases in the app's Swift tests
```

New plush toys: add a shape to `scripts/plush/toys.js`, then `node scripts/plush/render.mjs name` (needs Playwright and ffmpeg).

The download link is in `src/data/links.ts`. The size, version and system requirements are in `src/data/copy.en.ts` and `copy.ru.ts`, under `beta`.

## Where things are

| Path | What |
|---|---|
| `src/grammar` | the app's matcher, ported from Swift |
| `src/agent` | what each command does to the page |
| `src/build` | how the cursor puts the page together, and stickers you can drag |
| `src/draw`, `src/plush` | drawing your own cursor and stuffing it |
| `src/creature` | the cursor: where it is (`brain.ts`) and how it is painted (`paint.ts`) |
| `src/land` | the wallpaper: hills, grass and clouds, drawn live |
| `src/paper` | holes in the page and the bare desktop |
| `src/type` | headlines that make room for the animal, and the one you can rewrite |
| `src/data/copy.en.ts`, `src/data/copy.ru.ts` | every word on the page |
| `src/data/say.en.ts` | what each command does on a Mac, in English. Russian uses the app's own names |
| `DESIGN.md`, `PRODUCT.md` | decisions behind the design |

Roboto Flex is under the SIL Open Font License, see `public/fonts/LICENSE.txt`.
