# DESIGN.md

## Position

A white page. A capsule drops in and types "Build a site for yourself". A fluffy cursor climbs out of its button and builds the site in front of you: it drags the sky open like a selection, places the letters, draws the toys. Then it is your turn.

**One screen, one thing.** Each screen holds one plush object, one action and a lot of sky. If a second object wants in, it gets its own screen or it goes.

## Three materials

| Material | Means |
|---|---|
| **Capsule** | something you can say. Pressing it is the same as typing it |
| **Plush** | the thing that gets acted on |
| **Letter stickers** | headlines, cut out with a paper edge |

Everything else is a plain line of text straight on the sky, two sentences at most.

## The unusual parts

1. **It builds the page.** Nothing below the fold exists until the cursor gets there. Scroll faster than it can fly and things place themselves after a second, so nobody waits.
2. **Draw yourself a cursor.** The empty sky is a drawing surface. Whatever you scribble is stuffed, gets eyes and becomes your pointer. The page then really has two cursors, and they look at each other. Undo gives the plain one back.
3. **It leaves the window.** "Open a window" opens a second browser window and the cursor flies into it. Both windows draw it at the same place on the screen.
4. **Shake the browser window** and everything stuck to the page swings.
5. **It is either on the page or in the tab.** Switch away and it sits in the tab icon. Come back and it drops in from above.
6. **The type makes room for it.** Headlines are set again every frame around the cursor's outline.

7. **The page is a jacket.** A zipper with a pom-pom hangs from the top edge. Pull it down and the page opens like a coat, with the same page in the other language underneath. Let go in the first third and it closes again. Press it, or say "по-русски", and the cursor pulls it for you.
8. **It races you.** "Race me": 21 tabs, two cursors, both closing them at once. It slows down when it is ahead and hurries when it is behind, so a quick hand wins by one or two.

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
| `--sky` | one of 24, table below | ground | the sky at the current hour |
| `--ink` | `oklch(0.15 0.012 280)` | type, pressed capsules, the fur | the mascot's fur |
| `--paper` | `oklch(0.99 0.004 90)` | sticker edges, capsules, text by night | the mascot's eyes |
| `--stop` | `oklch(0.62 0.235 27)` | Stop. Nothing else, ever | the app's Stop button |
| `--tap` | `oklch(0.61 0.205 256)` | the one button in the capsule, the selection frame | the blue of a macOS selection |
| `--fg` | ink by day, paper by night | text straight on the sky | derived |

Sky lightness stays ≥ 0.74 (ink on top) or ≤ 0.31 (paper on top). Nothing in between, so text always clears 4.5:1. Changing hour is a cut between flats, never a gradient.

| h | L C H | h | L C H | h | L C H | h | L C H |
|---|---|---|---|---|---|---|---|
| 0 | .24 .070 275 | 6 | .78 .13 28 | 12 | .80 .125 236 | 18 | .77 .165 52 |
| 1 | .23 .065 270 | 7 | .85 .115 62 | 13 | .81 .12 232 | 19 | .74 .175 22 |
| 2 | .22 .060 268 | 8 | .91 .10 98 | 14 | .82 .115 226 | 20 | .74 .15 350 |
| 3 | .23 .075 282 | 9 | .89 .075 190 | 15 | .83 .11 220 | 21 | .31 .13 305 |
| 4 | .26 .100 298 | 10 | .85 .095 215 | 16 | .85 .10 205 | 22 | .28 .115 288 |
| 5 | .31 .130 335 | 11 | .82 .115 228 | 17 | .87 .14 92 | 23 | .26 .090 278 |

## Type

One family: **Roboto Flex** (variable, Latin and Cyrillic).

| Role | Axes | Used for |
|---|---|---|
| Shout | `wght` 100 to 1000 follows the site's volume, `wdth` solved per letter so a row fills the room it has | headlines |
| Said | `wght` 640 to 780 | capsules |
| Line | `wght` 680 `wdth` 94 | text on the sky |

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
| Yours | The other cursor stays yours. Draw it. | an outline and sky |
| Out | It works in your other apps too. | a plush window with the cursor in it. Desktop only |
| Stop | It asks before it deletes anything. And you can stop it halfway. | the sentence it eats, a very large button |
| Home | Your voice, keys and passwords stay home | a house, a cloud, a wire you can cut |
| Get | Get the other one | the button and three steps |

## What it may cost

No 3D library, no animation library, no scroll library. The browser scrolls; the page only decorates.

- The cursor is one flat square with a picture of its coat (`public/fur.webp`, 39 KB). The shader in `src/creature/paint.ts` bends the hair, turns the body and paints the eyes. The canvas is only as big as the cursor and lies on the page, so scrolling moves it for free.
- Slow frames cost it pixels, never speed.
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
- [x] reduced motion: the language changes at once
- [x] touch: press "draw" first, so a finger on the sky scrolls until you ask it not to
- [x] 390 px without sideways scroll, `:focus-visible`, `prefers-reduced-motion`
