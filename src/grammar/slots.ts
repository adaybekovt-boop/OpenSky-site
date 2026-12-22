// Port of SlotResolvers.swift. The app catalog is the one difference: a browser cannot scan /Applications,
// so a short list of apps every Mac ships with (plus a few everyone installs) stands in for it.
import { evaluate } from "./math";
import { caseStem, normalizeWord, parseNumber, token, tokenize, trimChars, type Token } from "./morph";
import type { Binding, Candidate, Utterance } from "./pattern";

export type SlotSpec = { type: string; min?: number; max?: number; values?: Record<string, string[]>; default?: string; kind?: string; noDeictic?: boolean };
export type Site = { id: string; title: string; names: string[]; home: string; search?: string };
export type Unit = { id: string; kind: string; names: string[]; factor: number; offset?: number };
export type App = { id: string; name: string; names: string[]; browser?: "chromium" | "safari" | "web" };
export type Tables = {
  folders: { id: string; display: string; path: string; names: string[] }[];
  cities: { display: string; tz: string; names: string[] }[];
  units: Unit[];
  languages: { code: string; display: string; names: string[] }[];
  panes: { id: string; display: string; url: string; names: string[] }[];
  modifiers: Record<string, string[]>;
  keys: { key: string; names: string[] }[];
  sites: Site[];
};

export class NameIndex<V> {
  private exact = new Map<string, V>();
  private byStem = new Map<string, V>();
  private byCase = new Map<string, V>();
  private glued = new Map<string, V>();
  private gluedCase = new Map<string, V>();
  maxWords = 1;
  add(name: string, v: V) {
    const put = (m: Map<string, V>, k: string) => { if (!m.has(k)) m.set(k, v); };
    const t = tokenize(name);
    if (!t.length) return;
    this.maxWords = Math.max(this.maxWords, t.length);
    put(this.exact, t.map((x) => x.norm).join(" "));
    if (t.length === 1 && t[0].norm.length >= 5) put(this.byStem, t[0].stem);
    if (t.length === 1 && t[0].norm.length >= 4) put(this.byCase, caseStem(t[0].norm));
    const joined = t.map((x) => x.norm).join("");
    if (joined.length >= 5) { put(this.glued, joined); put(this.gluedCase, caseStem(joined)); }
    const last = t[t.length - 1];
    if (t.length >= 2 && last.norm.length >= 4) put(this.byCase, [...t.slice(0, -1).map((x) => x.norm), caseStem(last.norm)].join(" "));
  }
  lookup(t: Token[]): [V, number] | null {
    const hit = (m: Map<string, V>, k: string, q: number): [V, number] | null => { const v = m.get(k); return v === undefined ? null : [v, q]; };
    const last = t[t.length - 1];
    const joined = t.map((x) => x.norm).join("");
    return (
      hit(this.exact, t.map((x) => x.norm).join(" "), 1) ??
      (t.length === 1 && last.norm.length >= 5 ? hit(this.byStem, last.stem, 0.95) : null) ??
      (t.length === 1 && last.norm.length >= 4 ? hit(this.byCase, caseStem(last.norm), 0.93) : null) ??
      (t.length >= 2 && last.norm.length >= 4 ? hit(this.byCase, [...t.slice(0, -1).map((x) => x.norm), caseStem(last.norm)].join(" "), 0.93) : null) ??
      (joined.length >= 5 ? hit(this.glued, joined, 0.96) ?? hit(this.gluedCase, caseStem(joined), 0.92) : null)
    );
  }
}

const EMPTY_WORDS = new Set("мне меня мной его ее их это этот эту этого там тут здесь себе нам обмена буфер буфера clipboard us me it this that there here".split(" "));
const DEICTIC = new Set("это этот эта эти эту этого его ее ему им их туда сюда там тут выделенный выделенное выделенную выделенного выбранный выбранное текущий текущее текущую".split(" "));
const NON_RECIPIENTS = new Set(("скрипт код текст статью песню книгу историю программу функцию идею заметку заметки письмо сообщение смс файл отчет документ черновик запрос тестовый тестовое новое новый " +
  "короткое длинное быстро сейчас потом завтра сегодня вчера пожалуйста стих рассказ сказку задачу команду ответ список резюме отзыв комментарий пост твит поздравление приглашение " +
  "скриншот скрин фото картинку ссылку привет всем никому тест message text code script email mail file report document draft request this that it him her them everyone").split(" "));

const SECONDS: Record<string, number> = {
  секунда: 1, секунду: 1, секунды: 1, секунд: 1, сек: 1, second: 1, seconds: 1, sec: 1,
  минута: 60, минуту: 60, минуты: 60, минут: 60, мин: 60, minute: 60, minutes: 60, min: 60,
  час: 3600, часа: 3600, часов: 3600, ч: 3600, hour: 3600, hours: 3600,
};

const PRETTY: Record<string, string> = {
  cmd: "⌘", shift: "⇧", option: "⌥", ctrl: "⌃", return: "↩", escape: "⎋", tab: "⇥", space: "␣", delete: "⌫", up: "↑", down: "↓", left: "←", right: "→",
};

const bind = (value: string, display = value, confidence = 1, extras: Record<string, string> = {}): Binding => ({ value, display, raw: "", confidence, extras });

export function formatDuration(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return [h ? `${h} h` : "", m ? `${m} min` : "", r || (!h && !m) ? `${r} s` : ""].filter(Boolean).join(" ");
}

export class SlotResolver {
  sites = new NameIndex<Site>();
  folders = new NameIndex<Tables["folders"][number]>();
  cities = new NameIndex<Tables["cities"][number]>();
  units = new NameIndex<Unit>();
  languages = new NameIndex<Tables["languages"][number]>();
  panes = new NameIndex<Tables["panes"][number]>();
  modifiers = new NameIndex<string>();
  keys = new NameIndex<string>();
  apps = new NameIndex<App>();
  private enums = new WeakMap<object, NameIndex<string>>();

  constructor(public tables: Tables, apps: App[]) {
    for (const s of tables.sites) for (const n of [...s.names, s.title]) this.sites.add(n, s);
    for (const f of tables.folders) for (const n of f.names) this.folders.add(n, f);
    for (const c of tables.cities) for (const n of c.names) this.cities.add(n, c);
    for (const u of tables.units) for (const n of u.names) this.units.add(n, u);
    for (const l of tables.languages) for (const n of l.names) this.languages.add(n, l);
    for (const p of tables.panes) for (const n of p.names) this.panes.add(n, p);
    for (const [canon, names] of Object.entries(tables.modifiers)) for (const n of names) this.modifiers.add(n, canon);
    for (const k of tables.keys) for (const n of k.names) this.keys.add(n, k.key);
    for (const a of apps) for (const n of [a.name, ...a.names]) this.apps.add(n, a);
  }

  candidates(spec: SlotSpec | undefined, u: Utterance, at: number): Candidate[] {
    const toks = u.tokens;
    if (!spec || at >= toks.length) return [];
    const remaining = toks.length - at;
    switch (spec.type) {
      case "app": return this.app(spec, toks, at);
      case "browser": return this.browser(toks, at, "tabbrowser");
      case "webbrowser": return this.browser(toks, at, "webbrowser");
      case "apps": return this.appList(spec, u, at);
      case "person": return looksLikeRecipient(toks[at]) ? [{ length: 1, binding: bind(toks[at].raw, toks[at].raw, 0.9) }] : [];
      case "site": return this.site(spec, toks, at);
      case "url": return this.url(toks, at);
      case "query":
      case "text": {
        if (spec.noDeictic && DEICTIC.has(toks[at].norm)) return [];
        const out: Candidate[] = [];
        for (let len = remaining; len >= 1; len--) {
          let raw = trimChars(u.rawSpan(at, at + len), " «»\"“”'");
          if (raw && spec.type === "query") raw = cleanQuery(raw);
          if (!raw || tokenize(raw).every((t) => EMPTY_WORDS.has(t.norm))) continue;
          out.push({ length: len, binding: bind(raw, raw, 0.95 - 0.005 * (remaining - len)) });
        }
        return out;
      }
      case "word": return [{ length: 1, binding: bind(toks[at].raw, toks[at].raw, 0.9) }];
      case "expr": {
        const out: Candidate[] = [];
        for (let len = remaining; len >= 1; len--) {
          const raw = u.rawSpan(at, at + len);
          if (evaluate(raw) !== null) out.push({ length: len, binding: bind(raw, raw, 0.95) });
        }
        return out;
      }
      case "number":
      case "percent": {
        const n = parseNumber(toks, at);
        if (!n || n.value < (spec.min ?? 0) || n.value > (spec.max ?? (spec.type === "percent" ? 100 : 1e6))) return [];
        return [{ length: n.used, binding: bind(String(n.value)) }];
      }
      case "duration": return durations(toks, at);
      case "enum": {
        if (!spec.values) return [];
        let idx = this.enums.get(spec.values);
        if (!idx) {
          idx = new NameIndex<string>();
          for (const [canon, names] of Object.entries(spec.values)) { idx.add(canon, canon); for (const n of names) idx.add(n, canon); }
          this.enums.set(spec.values, idx);
        }
        return named(idx, toks, at, (v) => bind(v));
      }
      case "folder": return named(this.folders, toks, at, (f) => bind(f.id, f.display, 1, { path: f.path }));
      case "city": return named(this.cities, toks, at, (c) => bind(c.tz, c.display, 1, { tz: c.tz, en: c.names.find((n) => /^[a-z]/.test(n)) ?? c.display }));
      case "unit": return named(this.units, toks, at, (x) => bind(x.id, x.id, 1, { kind: x.kind }));
      case "lang": return named(this.languages, toks, at, (l) => bind(l.code, l.display));
      case "pane": return named(this.panes, toks, at, (p) => bind(p.id, p.display, 1, { url: p.url }));
      case "key": {
        const out: Candidate[] = [];
        for (let len = Math.min(8, remaining); len >= 1; len--) {
          const combo = this.combo(toks.slice(at, at + len));
          if (combo) out.push({ length: len, binding: bind(combo, combo.split("+").map((p) => PRETTY[p] ?? p.toUpperCase()).join(""), 0.97) });
        }
        return out;
      }
    }
    return [];
  }

  private app(spec: SlotSpec, toks: Token[], at: number): Candidate[] {
    return named(this.apps, toks, at, (a) => bind(a.id, a.name, 1, { name: a.name, browser: a.browser ?? "" }), 4).filter(({ binding: b }) => {
      if (spec.kind === "chromium") return b.extras.browser === "chromium";
      if (spec.kind === "tabbrowser") return b.extras.browser === "chromium" || b.extras.browser === "safari";
      if (spec.kind === "webbrowser") return !!b.extras.browser;
      return true;
    });
  }
  private browser(toks: Token[], at: number, kind: string): Candidate[] {
    const out = this.app({ type: "app", kind }, toks, at);
    if (["браузер", "браузере", "браузера", "браузеру", "browser", "броузер", "броузере"].includes(toks[at].norm)) out.push({ length: 1, binding: bind("auto", "browser", 0.9) });
    return out;
  }
  private appList(spec: SlotSpec, u: Utterance, at: number): Candidate[] {
    const toks = u.tokens;
    const comma = (i: number) => i > 0 && i < u.words.length && u.text.slice(u.words[i - 1].end, u.words[i].start).includes(",");
    const ids: string[] = [];
    const names: string[] = [];
    const out: Candidate[] = [];
    let pos = at;
    let conf = 1;
    while (pos < toks.length) {
      const best = this.app(spec, toks, pos).find((c) => !ids.includes(c.binding.value));
      if (!best) break;
      ids.push(best.binding.value);
      names.push(best.binding.display);
      conf = Math.min(conf, best.binding.confidence);
      pos += best.length;
      out.push({ length: pos - at, binding: bind(ids.join(","), names.join(", "), conf) });
      if (pos < toks.length && ["и", "плюс", "with", "and"].includes(toks[pos].norm)) pos++;
      else if (!(pos < toks.length && comma(pos))) break;
    }
    return out.reverse();
  }
  private site(spec: SlotSpec, toks: Token[], at: number): Candidate[] {
    const out = named(this.sites, toks, at, (s) => bind(s.id, s.title, 1, { home: s.home, search: s.search ?? "" })).filter((c) => spec.kind !== "search" || c.binding.extras.search);
    if (spec.kind !== "search") { const d = domain(toks[at]); if (d) out.push({ length: 1, binding: d }); }
    if (["сайт", "сайте", "сайта", "site"].includes(toks[at].norm) && at + 1 < toks.length)
      out.push(...this.site(spec, toks, at + 1).map((c) => ({ ...c, length: c.length + 1 })));
    return out;
  }
  private url(toks: Token[], at: number): Candidate[] {
    const d = domain(toks[at]);
    const out: Candidate[] = d ? [{ length: 1, binding: bind(d.extras.home, d.display, d.confidence) }] : [];
    out.push(...named(this.sites, toks, at, (s) => bind(s.home, s.title)).map((c) => ({ ...c, binding: { ...c.binding, confidence: c.binding.confidence * 0.9 } })));
    return out;
  }
  private combo(span: Token[]): string | null {
    const parts: Token[] = [];
    for (const t of span) {
      if (t.raw.length > 1 && (t.raw.includes("+") || (t.raw.includes("-") && t.raw[0] !== "-"))) parts.push(...t.raw.split(/[+-]/).filter(Boolean).map(token));
      else if (!["плюс", "+", "и"].includes(t.norm)) parts.push(t);
    }
    const mods = new Set<string>();
    let key: string | null = null;
    for (let i = 0; i < parts.length; ) {
      let ok = false;
      for (let len = Math.min(3, parts.length - i); len >= 1 && !ok; len--) {
        const slice = parts.slice(i, i + len);
        const m = this.modifiers.lookup(slice);
        if (m) { mods.add(m[0]); i += len; ok = true; break; }
        const k = i + len === parts.length ? this.keys.lookup(slice) : null;
        if (k) { key = k[0]; i += len; ok = true; }
      }
      if (!ok) return null;
    }
    return key ? [...["ctrl", "option", "shift", "cmd"].filter((m) => mods.has(m)), key].join("+") : null;
  }
}

function named<V>(idx: NameIndex<V>, toks: Token[], at: number, make: (v: V) => Binding, cap = 99): Candidate[] {
  const out: Candidate[] = [];
  for (let len = Math.min(idx.maxWords, cap, toks.length - at); len >= 1; len--) {
    const hit = idx.lookup(toks.slice(at, at + len));
    if (hit) out.push({ length: len, binding: { ...make(hit[0]), confidence: hit[1] } });
  }
  return out;
}

function domain(t: Token): Binding | null {
  const s = t.raw.toLowerCase();
  if (/^https?:\/\//.test(s)) return bind(t.raw, t.raw, 1, { home: t.raw, search: "" });
  const host = s.split("/")[0];
  if (!/^(?:[\p{L}\p{N}-]+\.)+[a-z]{2,10}$/u.test(host)) return null;
  return bind(host, host, 0.98, { home: "https://" + t.raw, search: "" });
}

function durations(toks: Token[], at: number): Candidate[] {
  const out: Candidate[] = [];
  let total = 0;
  let pos = at;
  while (pos < toks.length) {
    const w = toks[pos].norm;
    const n = parseNumber(toks, pos);
    const next = toks[pos + 1]?.norm;
    if (w === "полчаса") { total += 1800; pos++; }
    else if ((w === "полторы" || w === "полтора") && next in SECONDS) { total += SECONDS[next] * 1.5; pos += 2; }
    else if (n && toks[pos + n.used]?.norm in SECONDS) { total += n.value * SECONDS[toks[pos + n.used].norm]; pos += n.used + 1; }
    else if (SECONDS[w] >= 60) { total += SECONDS[w]; pos++; }
    else break;
    out.push({ length: pos - at, binding: bind(String(total), formatDuration(total)) });
    if (toks[pos]?.norm === "и") pos++;
  }
  return out.reverse();
}

function cleanQuery(raw: string): string {
  let q = trimChars(raw, " «»\"“”'?.!");
  const lower = q.toLowerCase();
  for (const f of ["ролик про ", "ролики про ", "видео про ", "видос про ", "ролик о ", "видео о ", "статью про ", "статью о ", "информацию про ", "информацию о ", "про ", "о "])
    if (lower.startsWith(f)) { q = q.slice(f.length); break; }
  return q.trim();
}

function looksLikeRecipient(t: Token): boolean {
  const n = t.norm;
  if (n.length < 2 || NON_RECIPIENTS.has(n) || EMPTY_WORDS.has(n)) return false;
  if (/^[\x00-\x7f]+$/.test(n)) return /^[a-z]+$/.test(n);
  return /^[Ѐ-ӿ]+$/.test(n) && /(?:у|ю|е|и|ам|ям|ой|ей|ому|ему)$/.test(n);
}

export { normalizeWord };
