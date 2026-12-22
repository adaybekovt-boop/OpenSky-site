// Port of PatternMatcher.swift: the phrase language of Commands/*.json.
import { literalQuality, token, type Token } from "./morph";

export type Located = { token: Token; start: number; end: number; quoted: boolean };

export class Utterance {
  words: Located[] = [];
  tokens: Token[];
  constructor(public text: string) {
    const edge = ",.!?;:«»\"'“”„()[]{}…—–";
    let first = -1;
    let last = 0;
    let quoted = false;
    let closing = "";
    const emit = () => {
      if (first >= 0) this.words.push({ token: token(text.slice(first, last)), start: first, end: last, quoted });
      first = -1;
      quoted = false;
    };
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (/\s/.test(ch)) { emit(); continue; }
      if (closing) { if (ch === closing) closing = ""; }
      else if (ch === "«") closing = "»";
      else if (ch === "“") closing = "”";
      else if (ch === '"') closing = '"';
      if (!edge.includes(ch)) {
        if (first < 0) first = i;
        last = i + 1;
        if (closing) quoted = true;
      }
    }
    emit();
    this.tokens = this.words.map((w) => w.token);
  }
  rawSpan(from: number, to: number): string {
    if (from >= to || from < 0 || to > this.words.length) return "";
    return this.text.slice(this.words[from].start, this.words[to - 1].end);
  }
}

export type PNode =
  | { t: "word"; w: Token }
  | { t: "alt"; a: PNode[][] }
  | { t: "opt"; s: PNode[] }
  | { t: "slot"; n: string };

export const literalCount = (n: PNode): number =>
  n.t === "word" ? 1 : n.t === "alt" ? Math.min(...n.a.map((s) => s.reduce((x, y) => x + literalCount(y), 0))) : 0;

export function parsePattern(src: string): PNode[] {
  let p = 0;
  function seq(stop: string): PNode[] {
    const out: PNode[] = [];
    while (p < src.length) {
      const ch = src[p];
      if (stop.includes(ch)) break;
      if (ch === " ") { p++; continue; }
      if (ch === "(") { p++; out.push({ t: "alt", a: alts(")") }); }
      else if (ch === "[") {
        p++;
        const a = alts("]");
        out.push({ t: "opt", s: a.length === 1 ? a[0] : [{ t: "alt", a }] });
      } else if (ch === "{") {
        const end = src.indexOf("}", p);
        if (end < 0) throw new Error(`unclosed { in ${src}`);
        out.push({ t: "slot", n: src.slice(p + 1, end) });
        p = end + 1;
      } else if (")]}|".includes(ch)) throw new Error(`unexpected ${ch} in ${src}`);
      else {
        let w = "";
        while (p < src.length && !" ()[]{}|".includes(src[p])) w += src[p++];
        out.push({ t: "word", w: token(w) });
      }
    }
    return out;
  }
  function alts(close: string): PNode[][] {
    const out: PNode[][] = [];
    for (;;) {
      out.push(seq("|" + close));
      if (p >= src.length) throw new Error(`unclosed group in ${src}`);
      if (src[p++] === close) return out;
    }
  }
  const nodes = seq("");
  return nodes;
}

export type Binding = { value: string; display: string; raw: string; confidence: number; extras: Record<string, string> };
export type Candidate = { length: number; binding: Binding };
export type MatchState = { bindings: Record<string, Binding>; litSum: number; litCount: number; minSlot: number };

export function runPattern(nodes: PNode[], u: Utterance, candidates: (slot: string, at: number) => Candidate[]): MatchState | null {
  let budget = 6000;
  const toks = u.tokens;
  const memo = new Map<string, Candidate[]>();
  const cands = (name: string, ti: number) => {
    const key = name + "@" + ti;
    let c = memo.get(key);
    if (!c) memo.set(key, (c = candidates(name, ti)));
    return c;
  };
  type K = (ti: number, st: MatchState) => MatchState | null;
  function step(ns: PNode[], ni: number, ti: number, st: MatchState, k: K): MatchState | null {
    if (--budget < 0) return null;
    if (ni >= ns.length) return k(ti, st);
    const n = ns[ni];
    if (n.t === "word") {
      if (ti >= toks.length) return null;
      const q = literalQuality(n.w, toks[ti]);
      if (q === null) return null;
      return step(ns, ni + 1, ti + 1, { ...st, litSum: st.litSum + q, litCount: st.litCount + 1 }, k);
    }
    if (n.t === "alt") {
      for (const a of n.a) {
        const r = step(a, 0, ti, st, (t2, s2) => step(ns, ni + 1, t2, s2, k));
        if (r) return r;
      }
      return null;
    }
    if (n.t === "opt") {
      return step(n.s, 0, ti, st, (t2, s2) => step(ns, ni + 1, t2, s2, k)) ?? step(ns, ni + 1, ti, st, k);
    }
    for (const c of cands(n.n, ti)) {
      const binding = { ...c.binding, raw: u.rawSpan(ti, ti + c.length) };
      const r = step(ns, ni + 1, ti + c.length, {
        ...st, bindings: { ...st.bindings, [n.n]: binding }, minSlot: Math.min(st.minSlot, binding.confidence),
      }, k);
      if (r) return r;
    }
    return null;
  }
  return step(nodes, 0, 0, { bindings: {}, litSum: 0, litCount: 0, minSlot: 1 }, (ti, st) => (ti === toks.length ? st : null));
}
