# DESIGN.md

## Position

A desktop with a live animal on it. The page is one flat field of whatever colour the sky is at the visitor's hour. On it lies enormous black type, and on the type sits a cursor made of fur that takes up real space: letters squeeze to make room for it and spread back when it leaves. You tell it things, it goes and does them to the page.

One rule holds the rest together: **every change on the page is the result of a command.** Type gets heavier because somebody said "louder". The sky goes dark because somebody asked what time it is in Tokyo.

## Why this is not an Anthropic cliché

- **Not Cream & Terracotta.** The app's own README art is cream, and it was tempting. Ground here is the sky's colour at the visitor's hour, 24 hand-picked flats; there is no serif and no second warm accent.
- **Not Cyber-Dark.** Night exists because it is night where you are, or because you typed "dark mode". Day is the default half of the time. Red exists on exactly one control.
- **Not Broadsheet.** No hairline grid, no kickers, no mono, no columns of small type.

## Color tokens

| Token | Value | Job | Origin |
|---|---|---|---|
| `--sky` | one of 24, table below | ground | the sky at the current hour |
| `--ink` | `oklch(0.15 0.012 280)` | text by day, the notch, the fur | the mascot's fur |
| `--white` | `oklch(0.985 0.004 90)` | text by night, eyeballs, the active tab | the mascot's eyes |
| `--stop` | `oklch(0.62 0.235 27)` | Stop. Nothing else, ever | the app's Stop button |
| `--fg` | ink by day, white by night | current text colour | derived |
| `--shade` | sky mixed 14 % toward `--fg` | tab bodies, tracks, wells | derived |

Sky lightness stays ≥ 0.74 (ink on top) or ≤ 0.31 (white on top). Nothing in between, so text always clears 4.5:1. Changing hour is a cut between flats, never a gradient.

| h | L C H | h | L C H | h | L C H | h | L C H |
|---|---|---|---|---|---|---|---|
| 0 | .24 .070 275 | 6 | .78 .13 28 | 12 | .80 .125 236 | 18 | .77 .165 52 |
| 1 | .23 .065 270 | 7 | .85 .115 62 | 13 | .81 .12 232 | 19 | .74 .175 22 |
| 2 | .22 .060 268 | 8 | .91 .10 98 | 14 | .82 .115 226 | 20 | .74 .15 350 |
| 3 | .23 .075 282 | 9 | .89 .075 190 | 15 | .83 .11 220 | 21 | .31 .13 305 |
| 4 | .26 .100 298 | 10 | .85 .095 215 | 16 | .85 .10 205 | 22 | .28 .115 288 |
| 5 | .31 .130 335 | 11 | .82 .115 228 | 17 | .87 .14 92 | 23 | .26 .090 278 |

## Type

One family: **Roboto Flex** (variable, Latin + Cyrillic), used as a voice. Weight is loudness. Width is how much room there is.

| Role | Axes | Size | Used for |
|---|---|---|---|
| Shout | `wght` 100 to 1000 = site volume 0 to 100; `wdth` 25 to 151 solved per letter so a row exactly fills the room it has | fills its box | section headlines |
| Said | `wght` 640 `wdth` 100, or stepped in the loudness list | 20 px up | anything a person says to the app |
| Plain | `wght` 430 `wdth` 100 | 18 to 24 px fluid | explanations |
| Figures | `wght` 500 `wdth` 75, tabular | 15 px up | times, counts |

Why it belongs to this product: the phrasebook is in two scripts and most of it is about volume. A family with a weight range this wide, in both scripts, is the only thing that can shout "ГРОМЧЕ" and whisper "a bit louder" as the same voice.

## Radius

| Token | Value | Used on |
|---|---|---|
| `--r-0` | 0 | everything on the page |
| `--r-notch` | 20px, bottom corners only | the notch |
| round | 50% | Stop, and eyeballs |

## Density

Tight. Headlines touch each other. Unit is 8 px. Empty space is only ever where the animal is about to be.

## Motion

Something moves because someone asked it to. Permitted: the creature carrying out a command (its flight is the app's own curve, ported from `CursorMotion.swift`), letters making room for it, a value changing to its new value, letters leaving and coming back under Delete / Undo. Permitted without a command, because it is an animal: breathing, blinking, looking at your pointer, fur reacting to being stroked, picked up or thrown about.

Forbidden: reveals on scroll, hover lifts, marquees, parallax, anything touching the visitor's own pointer.

`prefers-reduced-motion`: the creature cuts between places instead of flying, letters snap, eyes still look.

## Signature

**The type makes room for the animal.** Each headline is re-set every frame around the creature's silhouette: per-letter width axis, solved so the row is always full. Pick it up and drag it through the headline and the letters scramble out of the way.

A competitor cannot take it without having a cursor that is a creature, because the obstacle *is* the product.

Kept quiet for it: one family, one ground colour, one accent on one control, no borders, no cards.

## Layout

```
  OpenSky        ▛ notch: type a command ▜       Sound  Sky  Get it
+--------------------------------------------------------------+
| YOUR MAC HAS      <- rows end where the fur begins      ▟███  |
| TWO CURSORS                                        ◉◉ ██████  |
| one is yours …                                       ████     |
+--------------------------------------------------------------+
| louder                               237 commands, 3,419      |
| LOUDER          type grows down the screen until it runs off  |
| ЛОУДЕР                                                        |
+--------------------------------------------------------------+
| ||||||||||||||||| 41 tabs, squeezed until unreadable |||||||| |
+--------------------------------------------------------------+
| the text it is about to delete              ( S T O P )       |
+--------------------------------------------------------------+
| in the Mac                          |  out of the Mac         |
+--------------------------------------------------------------+
| what it answered, and your own log of this visit              |
+--------------------------------------------------------------+
| GET IT  + three real steps                                    |
+--------------------------------------------------------------+
```

## Content model

```
BLOCK: Hero
JOB:   understand there is a second cursor and that it obeys
SHAPE: a headline with the thing sitting in it, and four commands that work
NOT:   screenshot + two CTAs

BLOCK: Louder
JOB:   see that it understands sloppy speech in two languages without a model
SHAPE: real phrases for one command, set at the loudness they ask for; each one runs
NOT:   "Natural language understanding" card

BLOCK: Tabs
JOB:   feel both cursors working at once
SHAPE: one strip of far too many tabs; you can click them while it closes them
NOT:   split-screen video

BLOCK: Stop
JOB:   believe you can stop it
SHAPE: it really deletes the text you are reading; the button is most of the screen
NOT:   a safety paragraph

BLOCK: Model
JOB:   know exactly what goes out and when
SHAPE: a wall that moves when you flip the app's own switch
NOT:   shield icon, "privacy-first"

BLOCK: Answers
JOB:   learn the five answers it can give
SHAPE: the five answers, each with what you just made it do filed under it
NOT:   metrics row

BLOCK: Get it
JOB:   install an un-notarized beta without giving up at Gatekeeper
SHAPE: button, then three steps in order
NOT:   pricing, final CTA banner
```

## Uniqueness tests

1. Swap logo, name, two colours. Still plausible for another company? No. The commands are this app's file, the obstacle in the type is this app's cursor, the delete demo is this app's confirm / stop / undo chain.
2. Would a generic "modern SaaS" prompt land here? No. It would not give up its layout to a hairy arrow.

## Domain artifact

`Commands/*.json`, running in the page through a port of the app's matcher.

## States

- [x] command not in the phrasebook
- [x] command a web page cannot perform: dry run with the real steps
- [x] asks first / declined / stopped halfway / undone
- [x] phrasebook still loading, phrasebook failed to load
- [x] log empty, log long
- [x] no WebGL: the app icon stands in
- [x] 390 px, no horizontal scroll
- [x] `:focus-visible`, `prefers-reduced-motion`
- [x] not on a Mac

## Chanel check

Removed before shipping: a trash can the letters flew into. The animal eats them.
