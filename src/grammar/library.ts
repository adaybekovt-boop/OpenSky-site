// Port of CommandLibrary.swift matching: candidate index, scoring, tie-breaks, padding words, core extraction.
// Not ported: the "named tab in a named browser" special case, and everything the app does after its library misses.
import { normalizeWord, sameInitial, trimChars, withinOne, type Token } from "./morph";
import { literalCount, parsePattern, runPattern, Utterance, type Binding, type Located, type MatchState, type PNode } from "./pattern";
import { SlotResolver, type App, type SlotSpec, type Tables } from "./slots";

export type Step = { op: string; args?: Record<string, string>; when?: string; foreach?: string };
export type Command = { id: string; title: string; cat: string; risk?: string; prio?: number; slots?: Record<string, SlotSpec>; phrases: string[]; steps: Step[] };
export type LibraryData = { commands: Command[]; tables: Tables; apps: App[] };
export type Match = { command: Command; bindings: Record<string, Binding>; score: number; literals: number; pattern: string };

const CONFIDENT = 0.8;
const set = (s: string) => new Set(s.split(" "));
const LEADING = set("ну эй слушай слышь давай а так значит ладно окей ок скай скайдрайв скайдайв skydrive skydive пожалуйста плиз please hey ну-ка а-ну блин ой opensky");
const TRAILING = set("пожалуйста плиз please быстро срочно ка -ка теперь сейчас мне");
const POLITE = set("пожалуйста плиз please пжлст пожалуйсто");
const CHATTER = set("вообще ваще просто типа типо короче блин прям ну вот значит кстати там тогда");
const UNSAFE = set(
  "вчера позавчера завтра послезавтра утром вечером ночью неделю выходные выходных какие какая кто где сколько случайно нажал нажала сказал сказала расскажи объясни вместо " +
    "не нет ни нельзя никогда без кроме not no never dont don't without cant can't stop как почему зачем why how если if когда when ли " +
    "оставь оставить трогай только пока сначала айфоне айфон iphone айпаде ipad телефоне часах телевизоре колонке наушниках удаленно справа слева сверху снизу",
);
const DANGLING = set("и а но или да с со в во на по к ко у о об от до из за для про без под над при чтобы что потом затем then and");
const JOINERS = set("и а потом затем then and плюс");
const NOT_COMMANDS = set("смотри слушай извини прости давайте послушай подожди знаешь представь учти пойми поверь");
const INTENTIONS = set("надо нужно хочу хочется чтобы можно могу хотел хотела буду будем пока пытаюсь собираюсь ли");

type Compiled = { ci: number; src: string; nodes: PNode[]; lits: number };

export class Library {
  readonly commands: Command[];
  readonly patterns: Compiled[] = [];
  readonly resolver: SlotResolver;
  private first = new Map<string, number[]>();
  private anchor = new Map<string, number[]>();
  private wild: number[] = [];

  /** Same as `new Library`, a slice at a time, so the page never stops for it. */
  static async open(data: LibraryData): Promise<Library> {
    const l = new Library(data, false);
    let from = performance.now();
    for (const _ of l.index()) if (performance.now() - from > 7) { await new Promise((r) => setTimeout(r)); from = performance.now(); }
    return l;
  }

  constructor(public data: LibraryData, now = true) {
    this.commands = data.commands;
    this.resolver = new SlotResolver(data.tables, data.apps);
    if (now) for (const _ of this.index());
  }

  private *index() {
    const { data } = this;
    const push = (m: Map<string, number[]>, k: string, v: number) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
    const loose: number[] = [];
    for (const [ci, c] of data.commands.entries()) {
      yield;
      for (const src of c.phrases) {
        const nodes = parsePattern(src);
        const pi = this.patterns.push({ ci, src, nodes, lits: nodes.reduce((a, n) => a + literalCount(n), 0) }) - 1;
        const keys = firstKeys(nodes);
        if (keys.length) for (const k of keys) push(this.first, k, pi);
        else loose.push(pi);
      }
    }
    yield;
    const freq = new Map<string, number>();
    const options = loose.map((pi) => [pi, anchorSets(this.patterns[pi].nodes)] as const);
    for (const [, sets] of options) for (const s of sets) for (const k of s) freq.set(k, (freq.get(k) ?? 0) + 1);
    const weight = (s: string[]) => s.reduce((a, k) => a + (freq.get(k) ?? 0), 0);
    for (const [pi, sets] of options) {
      if (pi % 50 === 0) yield;
      if (!sets.length) { this.wild.push(pi); continue; }
      const best = sets.reduce((a, b) => (weight(b) < weight(a) ? b : a));
      for (const k of best) push(this.anchor, k, pi);
    }
  }

  match(text: string): Match | null {
    const one = this.once(text);
    if (one && one.score >= CONFIDENT) return one;
    const parts = text.split(/\s+/).filter(Boolean);
    const kept = parts.filter((w, i) => i === 0 || !CHATTER.has(normalizeWord(trimChars(w, ",.!?…"))));
    if (kept.length !== parts.length && kept.length >= 2) {
      const two = this.once(kept.join(" "));
      if (two && two.score > (one?.score ?? 0)) return { ...two, score: two.score - 0.01 };
    }
    return one;
  }

  private once(text: string): Match | null {
    let u = new Utterance(text);
    if (u.words.length > 2) {
      const mid = u.words.slice(1, -1).filter((w) => !w.quoted && POLITE.has(w.token.norm));
      if (mid.length) {
        let s = u.text;
        for (const w of mid.reverse()) s = s.slice(0, w.start) + s.slice(w.end);
        u = new Utterance(s);
      }
    }
    let a = 0;
    let b = u.words.length;
    while (b - a > 1 && !u.words[a].quoted && LEADING.has(u.words[a].token.norm)) a++;
    while (b - a > 1 && !u.words[b - 1].quoted && TRAILING.has(u.words[b - 1].token.norm)) b--;
    if (a || b !== u.words.length) u = new Utterance(u.rawSpan(a, b));
    if (!u.tokens.length) return null;
    const plain = this.candidateSet(u.tokens, false);
    let best = this.tryPatterns(plain, u);
    if (!best) {
      const typos = this.candidateSet(u.tokens, true);
      for (const p of plain) typos.delete(p);
      if (typos.size) best = this.tryPatterns(typos, u);
    }
    if (!best || best.score < CONFIDENT) {
      const core = this.core(u.text, u.words);
      if (core && (!best || core.score > best.score)) best = core;
    }
    return best;
  }

  private candidateSet(toks: Token[], typos: boolean): Set<number> {
    const out = new Set(this.wild);
    const add = (l?: number[]) => l?.forEach((p) => out.add(p));
    const t0 = toks[0];
    if (!t0) return out;
    add(this.first.get(t0.norm));
    add(this.first.get(t0.stem));
    for (const t of toks) { add(this.anchor.get(t.norm)); add(this.anchor.get(t.stem)); }
    if (typos) {
      const near = (m: Map<string, number[]>, w: string) => {
        if (w.length < 5) return;
        for (const [k, l] of m) if (k.length >= 5 && Math.abs(k.length - w.length) <= 1 && sameInitial(k[0], w[0]) && withinOne(k, w)) add(l);
      };
      near(this.first, t0.norm);
      for (const t of toks) near(this.anchor, t.norm);
    }
    return out;
  }

  private tryPatterns(idx: Set<number>, u: Utterance): Match | null {
    type Hit = { pi: number; st: MatchState; score: number; clean: boolean };
    const hits: Hit[] = [];
    for (const pi of [...idx].sort((x, y) => x - y)) {
      const p = this.patterns[pi];
      const specs = this.commands[p.ci].slots ?? {};
      const st = runPattern(p.nodes, u, (name, at) => this.resolver.candidates(specs[name], u, at));
      if (!st) continue;
      const avg = st.litCount ? st.litSum / st.litCount : 0.85;
      let score = 0.55 + 0.45 * avg * st.minSlot;
      if (!st.litCount) score = Math.min(score, 0.84);
      hits.push({ pi, st, score, clean: avg >= 0.95 });
    }
    if (!hits.length) return null;
    const bucket = (h: Hit) => Math.floor(h.score * 33);
    const prio = (h: Hit) => this.commands[this.patterns[h.pi].ci].prio ?? 0;
    const lits = (h: Hit) => this.patterns[h.pi].lits;
    hits.sort((x, y) => Number(y.clean) - Number(x.clean) || bucket(y) - bucket(x) || prio(y) - prio(x) || lits(y) - lits(x) || y.score - x.score || x.pi - y.pi);
    const top = hits[0];
    const p = this.patterns[top.pi];
    return { command: this.commands[p.ci], bindings: top.st.bindings, score: top.score, literals: p.lits, pattern: p.src };
  }

  // People talk around the command: "eyes are tired, switch to dark mode".
  private core(text: string, words: Located[]): Match | null {
    if (words.length < 2 || words.length > 24) return null;
    const isVerb = (w: Located) => {
      const n = w.token.norm;
      if (n.length < 5 || !this.first.has(n)) return false;
      return /^[\x00-\x7f]+$/.test(n) || /(?:йте|ите|[йиь])$/.test(n);
    };
    const unknownImperative = (w: Located) => {
      const n = w.token.norm;
      return n.length >= 6 && !NOT_COMMANDS.has(n) && !LEADING.has(n) && !POLITE.has(n) && /^[Ѐ-ӿ]+$/.test(n) && /(?:йте|ите|й)$/.test(n);
    };
    const hidesSecond = (from: number, to: number) => {
      if (words.slice(0, from).some((w) => isVerb(w) || unknownImperative(w))) return true;
      const tail = words.slice(to);
      for (let j = 0; j < Math.min(4, tail.length); j++)
        if ((isVerb(tail[j]) || unknownImperative(tail[j])) && !tail.slice(0, j).some((w) => INTENTIONS.has(w.token.norm))) return true;
      return tail.some((w, k) => k + 1 < tail.length && JOINERS.has(w.token.norm) && isVerb(tail[k + 1]));
    };
    const attempt = (from: number, to: number, cap = Infinity): Match | null => {
      const kept = to - from;
      if (kept < 1) return null;
      if (words.some((w, i) => (i < from || i >= to) && UNSAFE.has(w.token.norm))) return null;
      if (hidesSecond(from, to)) return null;
      if (to < words.length && DANGLING.has(words[to - 1].token.norm)) return null;
      const u = new Utterance(text.slice(words[from].start, words[to - 1].end));
      const m = u.tokens.length ? this.tryPatterns(this.candidateSet(u.tokens, false), u) : null;
      if (!m || m.command.id === "br.tab.new" || m.command.id === "br.tab.new_site") return null;
      if (kept === 1 && Object.keys(m.bindings).length) return null;
      const score = m.score - Math.min(0.03 * (words.length - kept), cap);
      return score >= CONFIDENT ? { ...m, score } : null;
    };
    let best: Match | null = null;
    const consider = (m: Match | null) => { if (m && (!best || m.score > best.score)) best = m; };

    const cuts = [0];
    for (let i = 0; i + 1 < words.length; i++) if (/[,;:—–.!?]/.test(text.slice(words[i].end, words[i + 1].start))) cuts.push(i + 1);
    cuts.push(words.length);
    if (cuts.length > 2) for (let k = 0; k + 1 < cuts.length; k++) consider(attempt(cuts[k], cuts[k + 1]));
    if (best) return best;

    const combos: [number, number][] = [];
    for (let a = 0; a <= 3; a++) for (let b = 0; b <= 4; b++) if (a || b) combos.push([a, b]);
    combos.sort((x, y) => x[0] + x[1] - y[0] - y[1] || x[0] - y[0]);
    let dropped = Infinity;
    for (const [a, b] of combos) {
      if (a + b > dropped) break;
      if (words.length - b - a < 2) continue;
      const m = attempt(a, words.length - b);
      if (m) { consider(m); dropped = Math.min(dropped, a + b); }
    }
    if (best) return best;
    if (words.length > 5)
      for (let i = 4; i < Math.min(words.length, 12); i++) {
        if (!this.first.has(words[i].token.norm) && !this.first.has(words[i].token.stem)) continue;
        for (let b = 0; b <= 3; b++) if (words.length - b - i >= 2) consider(attempt(i, words.length - b, 0.12));
        if (best) break;
      }
    return best;
  }
}

function firstKeys(nodes: PNode[]): string[] {
  const f = nodes[0];
  if (!f) return [];
  if (f.t === "word") return [...new Set([f.w.norm, f.w.stem])];
  if (f.t !== "alt") return [];
  const keys = new Set<string>();
  for (const a of f.a) {
    const w = a[0];
    if (!w || w.t !== "word") return [];
    keys.add(w.w.norm).add(w.w.stem);
  }
  return [...keys];
}

function anchorSets(nodes: PNode[]): string[][] {
  const out: string[][] = [];
  for (const n of nodes) {
    if (n.t === "word") out.push([...new Set([n.w.norm, n.w.stem])]);
    if (n.t !== "alt") continue;
    const keys = new Set<string>();
    let ok = true;
    for (const a of n.a) {
      const w = a.find((x) => x.t === "word");
      if (!w || w.t !== "word") { ok = false; break; }
      keys.add(w.w.norm).add(w.w.stem);
    }
    if (ok && keys.size) out.push([...keys]);
  }
  return out;
}

/** How many different literal sentences a phrase pattern accepts, slots counted once. */
export function surfaceForms(nodes: PNode[]): number {
  let total = 1;
  for (const n of nodes) {
    if (n.t === "alt") total *= Math.max(1, n.a.reduce((a, s) => a + surfaceForms(s), 0));
    if (n.t === "opt") total *= 1 + surfaceForms(n.s);
  }
  return total;
}

export function expand(tpl: string, b: Record<string, Binding>): string {
  return tpl.replace(/\{([^}]+)\}/g, (_, ref: string) => {
    const [head, q] = ref.split(":");
    const [name, field] = head.split(".");
    const v = b[name];
    if (!v) return "";
    if (q) return (v.extras[field] ?? "").replaceAll("{q}", encodeURIComponent(b[q]?.value ?? ""));
    if (!field) return v.value;
    if (field === "display") return v.display;
    if (field === "raw") return v.raw;
    if (field === "q") return encodeURIComponent(v.value);
    if (field === "int") return String(Math.round(Number(v.value)));
    return v.extras[field] ?? "";
  });
}
