"use client";
// Takes a sentence, finds the command in the app's own phrasebook, and does to this page what the app does to a Mac.
// What a web page cannot do is a dry run, and says so.
import { brain } from "@/creature/brain";
import { Library, type Match } from "@/grammar/library";
import { evaluate, formatNumber } from "@/grammar/math";
import type { Binding } from "@/grammar/pattern";
import { asset } from "@/lib/asset";
import { cyrillic, duration, lang, other, relayout, t } from "@/lib/lang";
import { reveal, scrollTo } from "@/lib/scroll";
import { play } from "@/lib/sound";
import { createStore } from "@/lib/store";
import { isNight } from "@/lib/sky";
import { setHour, world } from "@/lib/world";
import { borrow, build, halt, resume, site, tear, wait } from "@/build/builder";
import { forget, tidy } from "@/build/loose";
import { hideDesk, showDesk } from "@/paper/desk";
import { bite } from "@/paper/holes";
import { dictate } from "@/type/headline";
import { erase } from "./eraser";
import { dragSlider } from "./hand";
import { showHud } from "./hud";
import { openWindow } from "./outside";
import { photo } from "./photo";
import { runRace } from "./race";
import { die, react } from "./toys";
import { tabCommands } from "./tabs";
import { zip } from "./zip";

export type Status = "Done" | "Not verified" | "Draft ready" | "Partly done" | "Dry run" | "Stopped" | "Cancelled" | "Not in the phrasebook" | "Failed";
/** `act`: something else worth doing with the result. */
export type Outcome = { status: Status; line: string; undo?: () => void; act?: { label: string; done: string; run: () => void } };
export type Entry = Outcome & { id: number; said: string; undone?: boolean };
type State = {
  phase: "idle" | "typing" | "running" | "asking" | "answered";
  said: string;
  ask: string;
  /** What the buttons under a question say. An empty `no` leaves only one. */
  yes: string;
  no: string;
  last: Entry | null;
  log: Entry[];
  ms: number | null;
  book: "none" | "loading" | "ready" | "failed";
  timer: { end: number; label: string } | null;
};
export const agent = createStore<State>({ phase: "typing", said: "", ask: "", yes: "Yes", no: "No", last: null, log: [], ms: null, book: "none", timer: null });

let book: Promise<Library> | null = null;
export function loadBook(): Promise<Library> {
  if (!book) {
    agent.set({ book: "loading" });
    book = fetch(asset("/library.json"))
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d) => Library.open(d))
      .then((l) => { agent.set({ book: "ready" }); return l; })
      .catch((e) => { book = null; agent.set({ book: "failed" }); throw e; });
  }
  return book;
}

let run = new AbortController();
let answer: ((yes: boolean) => void) | null = null;
let count = 0;
let timer = 0;

/** Shows what is about to happen and waits. No, Esc and silence all mean no. */
function ask(question: string, signal: AbortSignal, yes = t().yes, no = t().no): Promise<boolean> {
  agent.set({ phase: "asking", ask: question, yes, no });
  void play("question");
  return new Promise((done) => {
    const quiet = setTimeout(() => finish(false), 25_000);
    const finish = (yes: boolean) => {
      clearTimeout(quiet);
      signal.removeEventListener("abort", off);
      answer = null;
      agent.set({ phase: "running", ask: "" });
      done(yes);
    };
    const off = () => finish(false);
    signal.addEventListener("abort", off);
    answer = finish;
  });
}
export const reply = (yes: boolean) => answer?.(yes);

export function stop() {
  const { phase } = agent.get();
  if (phase === "running" && halt()) {
    brain.frozenUntil = performance.now() + 300;
    void ask(t().half, run.signal, t().goOn, "").then(resume);
    return true;
  }
  if (phase !== "running" && phase !== "asking") return false;
  brain.frozenUntil = performance.now() + 650;
  run.abort();
  return true;
}

export function undo(e?: Entry) {
  const target = e ?? agent.get().log.find((x) => x.undo && !x.undone);
  if (!target?.undo || target.undone) return false;
  target.undo();
  const swap = (x: Entry) => (x.id === target.id ? { ...x, undone: true } : x);
  const { log, last } = agent.get();
  agent.set({ log: log.map(swap), last: last && swap(last) });
  return true;
}

// What only this page can do, in both languages. The phrasebook has everything else.
const OWN = Object.entries({
  window: /^((open |make )?(a |another |a new |new )?window|((открой|открыть|сделай) )?(ещ[её] )?(одно )?(новое )?окно)$/i,
  build: /^(build( me)? (a|the|this|your) (web ?)?site( for yourself| again)?|(собери|построй|сделай)( мне| себе)? (этот )?сайт( себе)?( заново| ещ[её] раз)?)$/i,
  cut: /^((cut|make|punch)( me)? a hole( in (the|this) page)?|(вырежи|прорежь|сделай)( мне)? (дыру|дырку)( в странице)?)$/i,
  tidy: /^((tidy|clean)( it| this)? up|приберись|прибери(сь)? здесь|уберись|наведи порядок)$/i,
  race: /^((let.?s )?race( me| again)?|(давай )?наперегонки|гонка|реванш)$/i,
  hello: /^(hi|hello|hey|привет|здравствуй(те)?)[!.]?$/i,
  ru: /^((switch |turn |go )?((the )?(site|page|language) )?((in|to|into) )?russian( please)?|speak russian|((переключи|переведи|сделай)( сайт| страницу| язык| вс[её])? )?(по-русски|на русском|на русский|русский)( язык)?)$/i,
  en: /^((switch |turn |go )?((the )?(site|page|language) )?((in|to|into) )?english( please)?|speak english|((переключи|переведи|сделай)( сайт| страницу| язык| вс[её])? )?(по-английски|на английском|на английский|английский)( язык)?)$/i,
  flip: /^((switch|change)( the)? language|(смени|поменяй|переключи) язык)$/i,
});
const own = (s: string) => OWN.find(([, re]) => re.test(s))?.[0];

/** The first command of every visit is not yours. */
export async function intro() {
  run.abort();
  const mine = (run = new AbortController());
  borrow(false); // whatever asked for this is over
  const BUILD = t().build;
  agent.set({ phase: "typing", said: "", last: null });
  if (!brain.reduced) {
    await wait(560);
    const t0 = performance.now();
    for (let i = 0; i < BUILD.length; await wait(24)) agent.set({ said: BUILD.slice(0, (i = Math.min(BUILD.length, 1 + Math.floor((performance.now() - t0) / 29)))) });
    await wait(220);
  }
  agent.set({ phase: "running", said: BUILD });
  for (let t = 0; !brain.ready && t < 4000; t += 50) await wait(50);
  await build(() => document.querySelector(".pill-end")?.getBoundingClientRect());
  if (run !== mine) return;
  const undo = async () => {
    run.abort();
    const again = (run = new AbortController());
    window.scrollTo({ top: 0, behavior: "instant" });
    forget();
    brain.mood = "puzzled";
    await tear();
    await ask(t().gone, again.signal, t().build, "");
    if (run === again) void intro();
  };
  // No answer to read: the page is the answer. "Undo" still takes it all down.
  finish({ status: "Done", line: "", undo: () => void undo() }, BUILD);
  agent.set({ last: null });
}

/** For things you do with your hands instead of saying them. */
export const report = (out: Outcome, said: string) => finish(out, said);

function finish(out: Outcome, said: string) {
  const entry: Entry = { ...out, id: ++count, said };
  const { phase } = agent.get();
  agent.set({ phase: phase === "asking" ? phase : "answered", last: entry, log: [entry, ...agent.get().log].slice(0, 60) });
}

/** Letter by letter, what you typed becomes what you meant. */
async function retype(was: string, meant: string) {
  if (brain.reduced) return;
  for (let i = 1; i <= meant.length; i++) { agent.set({ said: meant.slice(0, i) + was.slice(i) }); await wait(34); }
}

/** For when the page has already been turned, by whoever turned it. */
export function turned(): Outcome {
  const back = other();
  return done(t().turned, () => { borrow(true); void zip(back).finally(() => { borrow(false); void brain.goHome(); }); });
}

/** `typed`: by hand, so the keyboard may have been in the wrong language, and the page may be too. */
export async function say(text: string, typed = false) {
  text = text.trim();
  if (!text) return;
  let mineOnly = own(text);
  if (!mineOnly && typed && own(relayout(text))) mineOnly = own((text = relayout(text)));
  // Before anything asynchronous, or the browser takes it for an advert.
  if (mineOnly === "window" && site.get().phase === "live") return report(openWindow(), text);
  if (mineOnly === "build" || site.get().phase === "blank") {
    if (site.get().phase !== "blank") {
      run.abort();
      agent.set({ phase: "running", said: text });
      scrollTo(0);
      await wait(brain.reduced ? 0 : 700);
      forget();
      await tear();
    }
    return intro();
  }
  borrow(true);
  run.abort();
  const mine = (run = new AbortController());
  const signal = mine.signal;
  agent.set({ phase: "running", said: text, ask: "" });
  const slow = setTimeout(() => !signal.aborted && play("heard"), 180);
  let out: Outcome;
  try {
    const lib = await loadBook();
    const t0 = performance.now();
    let m = mineOnly ? null : lib.match(text);
    if (!mineOnly && !m && typed) {
      const meant = relayout(text);
      m = lib.match(meant);
      if (m) { await retype(text, meant); text = meant; }
    }
    agent.set({ ms: performance.now() - t0, said: text });
    if (typed && !["ru", "en", "flip"].includes(mineOnly ?? "") && cyrillic(text) && lang.get().now === "en") await zip("ru");
    if (signal.aborted) out = { status: "Stopped", line: t().unchanged };
    else if (mineOnly) {
      brain.mood = "busy";
      out = await mineCan[mineOnly](signal);
    } else if (m) {
      brain.mood = "busy";
      out = await perform(m, text, signal);
      if (signal.aborted && out.status !== "Partly done") out = { status: "Stopped", line: t().unchanged, undo: out.undo };
    } else {
      brain.mood = "puzzled";
      out = { status: "Not in the phrasebook", line: t().unknown };
    }
  } catch {
    out = { status: "Failed", line: t().noBook };
  }
  settle(mine, out, text, slow);
}

function settle(mine: AbortController, out: Outcome, text: string, slow: ReturnType<typeof setTimeout>) {
  clearTimeout(slow);
  if (run !== mine) return; // a newer command took over
  borrow(false);
  finish(out, text);
  if (out.status === "Done" || out.status === "Draft ready") void play("done");
  else if (out.status === "Failed" || out.status === "Not in the phrasebook") void play("error");
  const puzzled = brain.mood === "puzzled";
  setTimeout(() => { if (run === mine && brain.mood !== "asleep") brain.mood = "awake"; }, puzzled ? 1800 : 0);
  void brain.goHome();
}

async function turn(to: "ru" | "en"): Promise<Outcome> {
  await zip(to);
  return turned();
}
const mineCan: Record<string, (s: AbortSignal) => Promise<Outcome>> = {
  tidy,
  async cut() {
    hideDesk();
    if ([...document.querySelectorAll("[data-land]")].some((l) => { const r = l.getBoundingClientRect(); return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > innerHeight * 0.3; })) await reveal("say");
    await bite(...whiteSpot());
    return done("");
  },
  race: runRace,
  ru: () => turn("ru"),
  en: () => turn("en"),
  flip: () => turn(other()),
  async hello() { for (let i = 0; i < 2; i++) { brain.tap(); await wait(190); } return done(t().hello); },
};

const plan = (m: Match) => t().plan(m);
const name = (b?: Binding) => t().name(b);
const done = (line: string, undo?: () => void): Outcome => ({ status: "Done", line, undo });
const num = (b: Record<string, Binding>, k: string, or = 0) => (b[k] ? Number(b[k].value) : or);
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const hhmm = (tz?: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date());

async function volume(to: number, signal: AbortSignal): Promise<Outcome> {
  const { volume: was, muted } = world.get();
  to = clamp(to);
  world.set({ muted: false });
  react("speaker");
  await showHud("sound");
  await dragSlider("sound", to, (v) => world.set({ volume: v }), signal);
  if (signal.aborted) { world.set({ volume: was, muted }); return done(""); }
  const back = () => world.set({ volume: was, muted });
  if (to === was && !muted) return done(to >= 100 ? t().loudest : t().already(to));
  return done(t().volume(to), back);
}

async function sky(hour: number, line: string, signal: AbortSignal, place = "set", tz = ""): Promise<Outcome> {
  const was = world.get();
  const back = () => setHour(was.hour, was.place, was.tz);
  await showHud("hour");
  await dragSlider("hour", hour, (h) => setHour(h, "set"), signal);
  if (signal.aborted) back();
  else setHour(hour, place, tz);
  return done(line, back);
}

function dim(to: number): Outcome {
  const was = world.get().brightness;
  world.set({ brightness: clamp(to) });
  return done(t().brightness(clamp(to)), () => world.set({ brightness: was }));
}

function open(url: string): Outcome {
  const host = new URL(url).host.replace(/^www\./, "");
  window.open(url, "_blank", "noopener,noreferrer");
  return { status: "Not verified", line: t().asked(host) };
}

function startTimer(sec: number, label: string): Outcome {
  clearTimeout(timer);
  agent.set({ timer: { end: Date.now() + sec * 1000, label } });
  timer = window.setTimeout(() => {
    react("clock", "ring");
    agent.set({ timer: null, phase: "answered", last: { id: ++count, said: label || t().timer(duration(sec)), status: "Done", line: t().timeUp } });
    void play("done");
    brain.mood = "awake";
    brain.squash = 1;
  }, sec * 1000);
  react("clock");
  return done(t().counting(duration(sec) + (label ? `, ${label}` : "")), () => { clearTimeout(timer); agent.set({ timer: null }); });
}

function scroll(to: number, line: string): Outcome {
  const y = window.scrollY;
  scrollTo(to);
  return done(line, () => scrollTo(y));
}
/** Somewhere on the screen with nothing on it. */
function whiteSpot(): [number, number] {
  let best: [number, number] = [innerWidth / 2, innerHeight / 2];
  let most = -1;
  const { x: cx, y: cy, size } = brain.rest;
  const own = { left: cx - size / 2, right: cx + size / 2, top: cy - size / 2, bottom: cy + size / 2, width: size };
  const taken = [...document.querySelectorAll("main [data-placed],[data-land],.pill,.zip,.bar .get")].map((el) => el.getBoundingClientRect() as { left: number; right: number; top: number; bottom: number; width: number }).concat(own).filter((r) => r.width && r.bottom > 0 && r.top < innerHeight);
  for (let j = 3; j < 9; j++) for (let i = 2; i < 11; i++) {
    const [x, y] = [(innerWidth * i) / 12, (innerHeight * j) / 10];
    const far = Math.min((innerWidth - x) * 1.2, x * 1.2, innerHeight - y, ...taken.map((r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))));
    if (far > most) { most = far; best = [x, y]; }
  }
  return best;
}
const bottom = () => document.documentElement.scrollHeight - innerHeight;

async function perform(m: Match, text: string, s: AbortSignal): Promise<Outcome> {
  const id = m.command.id;
  const b = m.bindings;
  const w = world.get();
  if (m.command.risk === "confirm") {
    if (!(await ask(t().sure(plan(m)), s))) return { status: s.aborted ? "Stopped" : "Cancelled", line: t().nothing };
    return { status: "Dry run", line: t().dry(plan(m)) };
  }
  // On the bare desktop there are no tabs and no text.
  if (/^(br|fs|keys)\./.test(id)) hideDesk();
  switch (id) {
    case "vol.set": return volume(num(b, "n"), s);
    case "vol.set_fraction": return volume(num(b, "level", 50), s);
    case "vol.up": return volume(w.volume + 10, s);
    case "vol.up_by": return volume(w.volume + num(b, "n", 10), s);
    case "vol.down": return volume(w.volume - 10, s);
    case "vol.down_by": return volume(w.volume - num(b, "n", 10), s);
    case "vol.max": return volume(100, s);
    case "vol.min": return volume(0, s);
    case "vol.mute": void showHud("sound"); world.set({ muted: true }); return done(t().silent, () => world.set({ muted: w.muted }));
    case "vol.unmute": world.set({ muted: false }); return done(t().volume(w.volume), () => world.set({ muted: w.muted }));
    case "vol.get": return done(w.muted ? t().silent : t().volume(w.volume));

    case "appearance.dark": return sky(23, t().dark, s);
    case "appearance.light": return sky(12, t().light, s);
    case "appearance.toggle": return isNight(w.hour) ? sky(12, t().light, s) : sky(23, t().dark, s);
    case "appearance.get": return done(isNight(w.hour) ? t().isDark : t().isLight);

    case "bright.set": return dim(num(b, "n"));
    case "bright.up": return dim(w.brightness + 15);
    case "bright.down": return dim(w.brightness - 15);
    case "bright.max": return dim(100);
    case "bright.min": return dim(5);
    case "bright.get": return done(t().brightness(w.brightness));

    case "time.city": {
      const tz = b.city.extras.tz;
      const at = hhmm(tz);
      react("globe", "spin");
      return sky(Number(at.slice(0, 2)) % 24, t().city(at, name(b.city)), s, name(b.city), tz);
    }
    case "info.time": return done(t().clock(hhmm()));
    case "info.date": return done(new Date().toLocaleDateString(t().locale, { day: "numeric", month: "long", year: "numeric" }) + ".");
    case "info.weekday": return done(new Date().toLocaleDateString(t().locale, { weekday: "long" }) + ".");
    case "calc.eval": {
      const v = evaluate(b.e.value, false);
      return v === null ? { status: "Failed", line: t().noSum } : done(t().number(formatNumber(v)));
    }
    case "convert.unit": {
      const lib = await loadBook();
      const u = (k: string) => lib.data.tables.units.find((x) => x.id === b[k].value)!;
      const v = (num(b, "v") * u("from").factor + (u("from").offset ?? 0) - (u("to").offset ?? 0)) / u("to").factor;
      return done(t().equals(b.v.value, name(b.from), t().number(formatNumber(Number(v.toPrecision(6)))), name(b.to)));
    }
    case "random.coin": return done(Math.random() < 0.5 ? t().heads : t().tails);
    case "random.dice": return done(`${await die.roll()}.`);
    case "screenshot.full": case "screenshot.window": case "screenshot.area": case "screenshot.clipboard": return photo(plan(m), s);
    case "random.number": {
      const [lo, hi] = [num(b, "a"), num(b, "b")].sort((x, y) => x - y);
      return done(`${lo + Math.floor(Math.random() * (hi - lo + 1))}.`);
    }
    case "timer.start": return startTimer(num(b, "d"), "");
    case "timer.start_labeled": return startTimer(num(b, "d"), b.text?.value ?? "");
    case "timer.cancel": { const had = agent.get().timer; clearTimeout(timer); agent.set({ timer: null }); return done(had ? t().timerOff : t().noTimer); }
    case "timer.status": { const on = agent.get().timer; return done(on ? t().left(duration(Math.max(1, Math.round((on.end - Date.now()) / 1000)))) : t().noTimer); }

    case "keys.type": return (await dictate(b.text?.value ?? "", s)) ?? { status: "Dry run", line: t().dry(plan(m)) };
    case "app.show_desktop": case "app.hide_others": return showDesk();

    case "keys.scroll_down": return scroll(Math.min(bottom(), scrollY + innerHeight * 0.85), t().down);
    case "keys.scroll_up": return scroll(Math.max(0, scrollY - innerHeight * 0.85), t().up);
    case "keys.scroll_top": return scroll(0, t().top);
    case "keys.scroll_bottom": return scroll(bottom(), t().bottom);
    case "keys.undo": return undo() ? done(`${t().pill.undone}.`) : done(t().noUndo);

    case "keys.switch_input": return turn(other());

    case "agent.stop": return done(t().idle);
    case "agent.repeat": {
      const last = agent.get().log[0];
      const again = last && (await loadBook()).match(last.said);
      return again && again.command.id !== "agent.repeat" ? perform(again, last.said, s) : done(t().noRepeat);
    }
    case "agent.help": return done(t().help);

    case "power.sleep":
      world.set({ brightness: 6 });
      brain.mood = "asleep";
      addEventListener("pointermove", () => { world.set({ brightness: w.brightness }); brain.mood = "awake"; }, { once: true });
      addEventListener("keydown", () => { world.set({ brightness: w.brightness }); brain.mood = "awake"; }, { once: true });
      return done(t().asleep);

    case "br.tabs.close_duplicates": return tabCommands.duplicates(s);
    case "br.tabs.close_site": return tabCommands.site(b.site.value, name(b.site), s);
    case "br.tabs.close_word": return tabCommands.word(b.text.value, s);
    case "br.tabs.close_others": return tabCommands.others(s);
    case "br.tabs.close_all": return tabCommands.all(s);
    case "br.tab.close": return tabCommands.current(s);
    case "br.tab.restore": return tabCommands.reopen();
    case "br.tab.new": case "keys.new_tab": return tabCommands.open();
    case "br.tab.next": return tabCommands.step(1);
    case "br.tab.prev": return tabCommands.step(-1);
    case "br.tabs.list": return tabCommands.list();

    case "fs.trash_selected": {
      if (!(await ask(t().eatSure, s))) return { status: s.aborted ? "Stopped" : "Cancelled", line: t().eatNo };
      return erase(s);
    }
    case "mail.to": react("letter"); return { status: "Draft ready", line: t().mail(b.to.value, b.text?.value ?? "") };

    case "web.open_site": return open(b.site.extras.home);
    case "web.search_site": case "web.open_and_search":
      return open((b.site.extras.search || b.site.extras.home).replaceAll("{q}", encodeURIComponent(b.query.value)));
    case "web.google": case "web.search_any": return open(`https://www.google.com/search?q=${encodeURIComponent(b.query.value)}`);
    case "web.youtube_video": return open(`https://www.youtube.com/results?search_query=${encodeURIComponent(b.query.value)}`);
  }
  if (id === "info.battery" && "getBattery" in navigator) {
    const bat = await (navigator as unknown as { getBattery(): Promise<{ level: number; charging: boolean }> }).getBattery();
    return done(t().charge(Math.round(bat.level * 100), bat.charging));
  }
  return { status: "Dry run", line: t().dry(plan(m)) };
}
