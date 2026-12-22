import type { Match } from "@/grammar/library";
import type { Binding } from "@/grammar/pattern";
import { SAY } from "./say.en";

type Way = [text: string, gloss?: string];
export type Things = "speaker" | "moon" | "sun" | "die" | "globe" | "clock" | "camera";

const latin = (b?: Binding) => (!b ? "" : b.extras.en ? b.extras.en.replace(/(^|[\s-])\S/g, (c) => c.toUpperCase()) : /[а-яё]/i.test(b.display) && !/[а-яё]/i.test(b.raw) ? b.raw : b.display);
const some = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

export const en = {
  locale: "en-GB",
  title: "OpenSky. Your Mac has two cursors",
  /** What a binding is called in this language, and what a command would do on a Mac. */
  name: latin,
  plan(m: Match): string {
    const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k) => latin(m.bindings[k]));
    return fill(SAY[m.command.id].replace(/\[([^\]]*\{(\w+)\}[^\]]*)\]/g, (_, all, k) => (m.bindings[k] ? all : ""))).replace(/ +/g, " ");
  },
  number: (v: string) => v,
  span: (h: number, m: number, s: number) => [h && `${h} h`, m && `${m} min`, s && `${s} s`].filter(Boolean).join(" "),

  hero: { wide: ["YOUR MAC HAS", "TWO CURSORS"], tall: ["YOUR MAC", "HAS TWO", "CURSORS"], what: "OpenSky is a Mac app. Say what you want and the fluffy one does it. The other one stays yours." },
  download: "Download for Mac",
  say: {
    tell: "Press ⌥ Space and say it however you like.",
    ways: (n: number) => `${n.toLocaleString("en-US")} ways to ask. No AI model needed.`,
    next: "Another thing to say",
    things: {
      speaker: [["louder"], ["плохо слышно", "can barely hear it"], ["I can’t hear anything"], ["громче", "louder"], ["turn it up"]],
      moon: [["go dark"], ["тёмная тема", "dark mode"]],
      sun: [["light mode"], ["turn on light mode"]],
      die: [["roll a die"], ["брось кубик", "throw a die"]],
      globe: [["time in Tokyo"], ["сколько времени в Токио", "time in Tokyo"]],
      clock: [["set a timer for 10 seconds"]],
      camera: [["take a screenshot"], ["сделай скриншот", "take a screenshot"]],
    } as Record<Things, Way[]>,
  },
  tabs: { tell: "It does the chore. You keep working.", close: "close all tabs", reopen: "reopen closed tab", race: "race me", again: "race again", group: (n: number) => `${n} browser tabs`, you: "you", it: "it" },
  yours: { tell: "The other cursor stays yours. Draw it.", draw: "draw", finger: "now use your finger", said: "a cursor for you", done: "That one is yours." },
  out: { tell: "It works in your other apps too.", cap: "open a window" },
  stop: { title: "How to stop it", text: "It asks before it deletes anything. And you can stop it halfway.", cap: "delete selected", button: "Stop" },
  home: { line: "Your voice, keys and passwords", wide: ["STAY HOME"], tall: ["STAY", "HOME"], cloud: "your AI model, if you add one", local: "Only on this Mac", sent: ["your command", "recent messages", "app names", "the window, if you ask about it"] },
  get: {
    wide: ["GET THE", "OTHER ONE"],
    beta: "0.0.2 beta, 16 MB. macOS 14 or later, Apple Silicon. It understands English, but its menus are in Russian and it still calls itself SkyDrive.",
    copy: "copy the link for your Mac", copied: "link copied",
    drag: "Drag it to Applications.",
    blocked: "“SkyDrive” was blocked to protect your Mac.", anyway: "Open Anyway",
    allow: "macOS stops it once, because Apple hasn’t checked the beta. Allow it in System Settings, Privacy & Security.",
    press: "Press ⌥ Space and type “volume 30”.",
    option: "Option", space: "Space, opens the command field",
    again: "build this site again", mute: "Sound is on", muted: "Sound is off", source: "Source code", releases: "All releases",
  },
  zip: { mark: "RU", label: "Перейти на русский", cap: "по-русски" },
  shot: { alt: "The cursor, smiling", bin: "Throw the photo away" },
  hud: { volume: "Volume", hour: "Hour", muted: "Muted" },

  pill: {
    field: "Command", hint: "Tell it what to do", tries: (s: string) => `Try “${s}”`, go: "Do it", goGhost: (s: string) => `Try: ${s}`, stop: "Stop", confirm: "Confirm",
    ideas: ["louder", "dark mode", "race me", "take a screenshot", "close duplicate tabs"],
    undo: "Undo", undone: "Undone", tidy: "tidy up",
  },
  status: { Done: "Done", "Not verified": "Not verified", "Draft ready": "Draft ready", "Partly done": "Partly done", "Dry run": "Dry run", Stopped: "Stopped", Cancelled: "Cancelled", "Not in the phrasebook": "Not in the phrasebook", Failed: "Failed" },

  yes: "Yes", no: "No", goOn: "Go on",
  build: "Build a site for yourself",
  half: "Stopped. The site is half built.",
  gone: "Undone. That was the whole site.",
  sure: (plan: string) => `This ${plan}. Go ahead?`,
  dry: (plan: string) => `On a Mac this ${plan}. Nothing ran here.`,
  nothing: "Nothing was done.", unchanged: "Nothing was changed.",
  unknown: "On a Mac this goes to your own model, if you connected one.",
  noBook: "The phrasebook did not load. Send it again to retry.",
  turned: "In English now.",
  hello: "Hello. What shall I do?",
  volume: (n: number) => `Volume ${n}.`, loudest: "Already at 100. This is as loud as the type goes.", already: (n: number) => `Volume was already ${n}.`, silent: "Muted.",
  dark: "Dark. It’s 23:00 on this page now.", light: "Light. It’s noon on this page now.", isDark: "Dark.", isLight: "Light.",
  brightness: (n: number) => `Brightness ${n}.`,
  asked: (host: string) => `Asked your browser for ${host}. This page can’t see if it opened.`,
  timer: (d: string) => `${d} timer`, timeUp: "Time’s up.", counting: (what: string) => `${what}. Counting.`, timerOff: "Timer cancelled.", noTimer: "There is no timer.", left: (d: string) => `${d} left.`,
  city: (at: string, c: string) => `It’s ${at} in ${c}. The sky here moved to match.`, clock: (at: string) => `It’s ${at}.`,
  noSum: "That does not add up to anything.", equals: (a: string, from: string, b: string, to: string) => `${a} ${from} is ${b} ${to}.`,
  heads: "Heads.", tails: "Tails.",
  down: "Scrolled down.", up: "Scrolled up.", top: "At the top.", bottom: "At the bottom.",
  idle: "Nothing was running.", noUndo: "Nothing to undo.", noRepeat: "There is nothing to repeat yet.",
  help: "237 things on a Mac. On this page: volume, day and night, timers, dice, sums, photos, tabs, and eating text.",
  asleep: "Asleep. Move the pointer to wake it.",
  eatSure: "This deletes the text in the Stop section, starting from the end. Go ahead?", eatNo: "Nothing was deleted.", eatGone: "That text is already gone.",
  eatPart: (n: number, of: number) => `Ate ${n} of ${of} letters before you stopped it.`, eatAll: (n: number) => `All ${n} letters gone.`,
  mail: (to: string, text: string) => `To ${to}: “${text}”. Not sent.`,
  charge: (n: number, on: boolean) => `${n}%${on ? ", charging" : ""}.`,
  photo: (plan: string) => `On a Mac this ${plan}. Here you get a photo of the cursor.`,
  window: { there: "It’s in the other window. Close that and it comes back.", blocked: "Your browser blocked the window. Allow pop-ups here and press it again.", failed: "The window didn’t load. Press it again.", out: "It’s outside. Drag that window around." },
  tidyNone: "Everything is where it belongs. Drag something first.", tidyPart: (n: number, of: number) => `Put back ${n} of ${of} before you stopped it.`, tidyAll: (n: number) => `Put ${n === 1 ? "it" : `${n} things`} back.`,
  tab: {
    none: (what: string) => `No ${what} to close.`, part: (n: number, of: number) => `Closed ${n} of ${of} before you stopped it.`, closed: (n: number, left: number) => `Closed ${some(n, "tab", "tabs")}. ${left} left.`,
    duplicates: "duplicates", of: (site: string) => `${site} tabs`, with: (w: string) => `tabs with “${w}” in the title`, others: "other tabs", all: "tabs",
    fresh: "Nothing has been closed yet.", back: (n: number, open: number) => `${n} back. ${open} open.`, now: (n: number) => `${n} tabs now.`, empty: "There are no tabs.", on: (t: string) => `On “${t}”.`, list: (n: number, yt: number) => `${n} open, ${yt} of them YouTube.`,
  },
  race: { won: (a: number, b: number) => `You won, ${a} to ${b}. It wants a rematch.`, lost: (a: number, b: number) => `It won, ${b} to ${a}. Try again when your hand has rested.`, stopped: (a: number, b: number) => `You ${a}, it ${b}. Called off.` },
};
export type Copy = typeof en;
