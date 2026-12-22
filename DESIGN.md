# DESIGN.md

## Position

A white page. A capsule drops in and types "Build a site for yourself". A fluffy cursor climbs out of its button and builds the site in front of you: it drags the wallpaper open like a selection, places the letters, draws the toys. Then it is your turn.

**One screen, one thing.** Each screen holds one plush object, one action and a lot of white. If a second object wants in, it gets its own screen or it goes.

## Three materials

| Material | Means |
|---|---|
| **Capsule** | something you can say. Pressing it is the same as typing it |
| **Plush** | the thing that gets acted on |
| **Letter stickers** | headlines, cut out with a paper edge |

Everything else is a plain line of text straight on the page, two sentences at most.

## The unusual parts

1. **It builds the page.** Nothing below the fold exists until the cursor gets there. Scroll faster than it can fly and things place themselves after a second, so nobody waits.
2. **Draw yourself a cursor.** The empty page is a drawing surface. Whatever you scribble is stuffed, gets eyes and becomes your pointer. The page then really has two cursors, and they look at each other. Undo gives the plain one back.
3. **It leaves the window.** "Open a window" opens a second browser window and the cursor flies into it. Both windows draw it at the same place on the screen.
4. **Shake the browser window** and everything stuck to the page swings.
5. **It is either on the page or in the tab.** Switch away and it sits in the tab icon. Come back and it drops in from above.
6. **The type makes room for it.** Headlines are set again every frame around the cursor's outline.

7. **The page is a jacket.** A zipper with a pom-pom hangs from the top edge. Pull it down and the page opens like a coat, with the same page in the other language underneath. Let go in the first third and it closes again. Press it, or say "по-русски", and the cursor pulls it for you.
8. **It races you.** "Race me": 21 tabs, two cursors, both closing them at once. It slows down when it is ahead and hurries when it is behind, so a quick hand wins by one or two.
9. **The wallpaper is alive.** See below.

2 to 5 are never explained on the page beyond the words on their buttons. 4 and 5 are not mentioned at all.

## Two languages

- Every word is in `src/data/copy.en.ts` or `src/data/copy.ru.ts`, and both have the same shape. Russian is written, not translated: polite "вы", short sentences.
- What a command would do on a Mac is the app's own Russian name for it, so nothing is claimed that the app does not say.
- The page starts in the language in the address (`?ru`, `?en`), then the one you chose last time, then your browser's.
- Typing in the other language works. Russian typed on the English page turns the page. A command typed on the wrong keyboard layout ("uhjvxt" for "громче") is read as what the keys meant.
- The zipper while open: a still copy of the visible page lies on top of the live one, and a wedge is cut out of it (`src/agent/zip.ts`). It is gone as soon as the zipper is.

## Color tokens

| Token | Value | Job | Origin |
|---|---|---|---|
| `--page` | `#fff`, at night `#11142a` | ground | a blank page |
| `--ink` | `oklch(0.15 0.012 280)` | type, pressed capsules, the fur | the mascot's fur |
| `--paper` | `#fff` | sticker edges, capsules, text by night | the mascot's eyes |
| `--stop` | `oklch(0.62 0.235 27)` | Stop. Nothing else, ever | the app's Stop button |
| `--tap` | `oklch(0.61 0.205 256)` | the one button in the capsule, the selection frame | the blue of a macOS selection |
| `--fg` | ink by day, paper by night | text straight on the page | derived |

The page is white and opens at noon, whatever the clock says. "Dark mode", "time in Tokyo" and the hour slider change the hour; from 21:00 to 5:59 the page goes dark. That is a cut, never a gradient. Only the wallpaper glides from one hour to the next.

## The wallpaper

The hills everybody knows from an old desktop: deep blue sky, heaps of cloud at both sides, one green slope. It is behind the first screen, behind the footer and in the second window, and there is no picture of it anywhere: hills, up to 44,000 blades of grass, daisies and clouds are formulas (`src/land`).

- The clouds are a slow liquid. Your pointer and the plush cursor push them apart, and they grow back.
- Grass bends under both of them, and wind runs through it. The wind is the volume: "louder" and it blows. Shaking the window makes a gust.
- Press the grass and a flower comes up. Press the sky and a cloud in the shape of the cursor appears, then drifts apart.
- At night there are stars and a moon.
- Where it meets the page there is a bank of cloud, so there is no edge. The line under the headline lies on that cloud, and the bank is as tall as the line needs.
- Text never lies on grass or sky, except the name in the corner (white on the darkest blue). Everything else there is a sticker with its own white.

## Type

One family: **Roboto Flex** (variable, Latin and Cyrillic).

| Role | Axes | Used for |
|---|---|---|
| Shout | `wght` 100 to 1000 follows the site's volume, `wdth` solved per letter so a row fills the room it has | headlines |
| Said | `wght` 640 to 780 | capsules |
| Line | `wght` 680 `wdth` 94 | text on the page |

## Motion

The cursor is the reason anything moves. Its flight curve is the app's own (`CursorMotion.swift`), and things land with the app's sticker curve (`StickerBoard.swift`, `cubic-bezier(.2,1.3,.4,1)` over 320 ms).

`prefers-reduced-motion`: the page is simply there, the cursor cuts between places, eyes still look.

## Plush

Toys are flat shapes in `scripts/plush/toys.js`, inflated and grown with fur by `src/plush/fur.js`. The same file runs in the browser for whatever a visitor draws.

## Screens

Each one opens with a single big sentence about what the app does for you. Read only those and you know the product.

| Screen | Sentence | On it |
|---|---|---|
| Top | OpenSky is a Mac app. Say what you want and the fluffy one does it. The other one stays yours. | headline and cursor |
| Say | Press ⌥ Space and say it however you like. | one toy, one capsule, an arrow for the next |
| Tabs | It does the chore. You keep working. | a heap of tabs you can keep clicking while it clears them, or race it for |
| Yours | The other cursor stays yours. Draw it. | an outline |
| Out | It works in your other apps too. | a plush window with the cursor in it. Desktop only |
| Stop | It asks before it deletes anything. And you can stop it halfway. | the sentence it eats, a very large button |
| Home | Your voice, keys and passwords stay home | a house, a cloud, a wire you can cut |
| Get | Get the other one | the button and three steps |

## What it may cost

No 3D library, no animation library, no scroll library. The browser scrolls; the page only decorates.

- The cursor is one flat square with a picture of its coat (`public/fur.webp`, 39 KB). The shader in `src/creature/paint.ts` bends the hair, turns the body and paints the eyes. The canvas is only as big as the cursor and lies on the page, so scrolling moves it for free.
- Slow frames cost it pixels, never speed.
- The wallpaper is one canvas that moves to whichever window onto it is on the screen, 10 KB of script fetched after the page. Its first frame is drawn while the page is still blank. It runs at half rate until something moves over it, and stops when it is out of sight. A slow card gets fewer pixels, then a still picture; a machine without a card starts with the still picture.
- Headline letters are set in coarse font steps and scaled the rest of the way, so a moving letter is rarely drawn again.
- The phrasebook is unpacked in 7 ms slices once the page stands.
- Budget: 220 KB of script over the wire.

## States

- [x] stopped while building, taken down, built again
- [x] command not in the phrasebook, or one a web page cannot perform: dry run, and it says so
- [x] asks first, declined, stopped halfway, undone
- [x] pop-up blocked
- [x] scripts fail: the page shows itself after 8 seconds
- [x] no WebGL: the app icon stands in, drawings become felt, the zipper opens by itself
- [x] no WebGL: the wallpaper is flat colour
- [x] reduced motion: the language changes at once, the wallpaper stands still
- [x] touch: press "draw" first, so a finger on the page scrolls until you ask it not to
- [x] 390 px without sideways scroll, `:focus-visible`, `prefers-reduced-motion`
