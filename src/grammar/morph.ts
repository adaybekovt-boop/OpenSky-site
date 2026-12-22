// Port of RuMorph.swift + FuzzyMatcher.withinOne from the app. Same rules, same tables.

export type Token = { raw: string; norm: string; stem: string };

const EDGE = " \t\n\r,.!?;:«»\"'“”„()[]{}…—–";

export const normalizeWord = (raw: string) => raw.toLowerCase().replaceAll("ё", "е");

const SUFFIXES = [
  ...new Set([
    "ировать", "ироваться", "ывать", "ивать", "овать", "ется", "ются", "ешься", "ишься",
    "ойте", "айте", "яйте", "ейте", "ывай", "ивай", "ться", "ать", "ять", "еть", "ить", "уть", "ыть", "оть",
    "ешь", "ишь", "ите", "ете", "ают", "яют", "ует", "уют", "ает", "яет", "ыми", "ими",
    "ого", "его", "ому", "ему", "ой", "ай", "яй", "ей", "ая", "яя", "ую", "юю", "ое", "ее", "ые", "ие",
    "ых", "их", "ом", "ем", "ам", "ям", "ах", "ях", "ов", "ев", "ий", "ый", "ия", "ию", "ью",
    "ь", "а", "я", "о", "е", "и", "ы", "у", "ю", "й",
  ]),
].sort((a, b) => b.length - a.length);

const isCyrillicWord = (w: string) => /^[а-яё]+$/.test(w);

export function stem(word: string): string {
  if (word.length < 5 || !isCyrillicWord(word)) return word;
  for (const s of SUFFIXES) if (word.endsWith(s) && word.length - s.length >= 3) return word.slice(0, -s.length);
  return word;
}

const CASE_ENDINGS = ["ами", "ями", "ом", "ем", "ой", "ей", "ах", "ях", "ов", "ев", "а", "я", "у", "ю", "е", "ы", "и", "о", "ь"];

export function caseStem(word: string): string {
  if (word.length < 4 || !isCyrillicWord(word)) return word;
  for (const e of CASE_ENDINGS) if (word.endsWith(e) && word.length - e.length >= 3) return word.slice(0, -e.length);
  return word;
}

export function token(raw: string): Token {
  const norm = normalizeWord(raw);
  return { raw, norm, stem: stem(norm) };
}

export function trimChars(s: string, chars: string): string {
  let a = 0;
  let b = s.length;
  while (a < b && chars.includes(s[a])) a++;
  while (b > a && chars.includes(s[b - 1])) b--;
  return s.slice(a, b);
}

export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  for (const piece of text.split(/\s+/)) {
    const s = trimChars(piece, EDGE);
    if (s) out.push(token(s));
  }
  return out;
}

const POLES: [string, number, boolean][] = [
  ["выключ", 1, false], ["включ", 1, true], ["отключ", 1, false], ["подключ", 1, true],
  ["выруб", 1, false], ["вруб", 1, true], ["выкл", 1, false], ["вкл", 1, true],
  ["закр", 2, false], ["откр", 2, true],
  ["убав", 3, false], ["добав", 3, true], ["убер", 3, false], ["увелич", 4, true], ["уменьш", 4, false],
  ["заблок", 5, false], ["разблок", 5, true], ["запрет", 6, false], ["запрещ", 6, false], ["разреш", 6, true],
  ["останов", 7, false], ["запуст", 7, true], ["сверн", 8, false], ["разверн", 8, true],
  ["скро", 9, false], ["покаж", 9, true], ["опуст", 10, false], ["подним", 10, true],
  ["громч", 11, true], ["тише", 11, false], ["темн", 12, false], ["светл", 12, true],
];

function pole(norm: string) {
  let best: [string, number, boolean] | null = null;
  for (const p of POLES) if (norm.startsWith(p[0]) && (!best || p[0].length > best[0].length)) best = p;
  return best;
}

export function sameInitial(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const pair = [a, b].sort().join("");
  return pair === "ао" || pair === "еи";
}

/** Damerau–Levenshtein distance ≤ 1. */
export function withinOne(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  if (la === lb) {
    if (restA.slice(1) === restB.slice(1)) return true;
    return restA.length > 1 && restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2);
  }
  return la > lb ? restA.slice(1) === restB : restA === restB.slice(1);
}

export function literalQuality(p: Token, i: Token): number | null {
  if (p.norm === i.norm) return 1;
  const a = pole(p.norm);
  const b = pole(i.norm);
  if (a && b && a[1] === b[1] && a[2] !== b[2]) return null;
  const pc = p.norm.length;
  const ic = i.norm.length;
  if (pc >= 5 && ic >= 5 && p.stem === i.stem && p.stem.length >= 4) return 0.97;
  if (pc >= 6 && ic >= 6 && Math.abs(pc - ic) <= 1 && sameInitial(p.norm[0], i.norm[0]) && withinOne(p.norm, i.norm)) return 0.9;
  return null;
}

// Number words

const UNITS: Record<string, number> = {
  ноль: 0, нуль: 0, zero: 0, один: 1, одна: 1, одно: 1, одну: 1, one: 1, два: 2, две: 2, two: 2, три: 3, three: 3,
  четыре: 4, four: 4, пять: 5, five: 5, шесть: 6, six: 6, семь: 7, seven: 7, восемь: 8, eight: 8, девять: 9, nine: 9,
  десять: 10, ten: 10, одиннадцать: 11, eleven: 11, двенадцать: 12, twelve: 12, тринадцать: 13, четырнадцать: 14,
  пятнадцать: 15, шестнадцать: 16, семнадцать: 17, восемнадцать: 18, девятнадцать: 19,
};
const TENS: Record<string, number> = {
  двадцать: 20, twenty: 20, тридцать: 30, thirty: 30, сорок: 40, forty: 40, пятьдесят: 50, fifty: 50,
  шестьдесят: 60, sixty: 60, семьдесят: 70, seventy: 70, восемьдесят: 80, eighty: 80, девяносто: 90, ninety: 90,
};
const HUNDREDS: Record<string, number> = {
  сто: 100, hundred: 100, двести: 200, триста: 300, четыреста: 400, пятьсот: 500, шестьсот: 600, семьсот: 700,
  восемьсот: 800, девятьсот: 900,
};
const THOUSANDS = new Set(["тысяча", "тысячи", "тысяч", "thousand"]);

const ORDINALS: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  const ends = ["ый", "ий", "ая", "ую", "ое", "ого", "ом", "ой", "ые", "ых", "ым", "ыми", "яя", "юю", "ее", "его", "ем", "ей"];
  const stems: [string, number][] = [["перв", 1], ["втор", 2], ["четверт", 4], ["пят", 5], ["шест", 6], ["седьм", 7], ["восьм", 8], ["девят", 9], ["десят", 10]];
  for (const [st, n] of stems) for (const e of ends) out[st + e] = n;
  for (const e of ["ий", "ья", "ью", "ье", "ьего", "ьем", "ьей", "ьи", "ьих"]) out["трет" + e] = 3;
  ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"].forEach((w, i) => (out[w] = i + 1));
  return out;
})();

function canonicalNumberWord(w: string): string {
  if (w in UNITS || w in TENS || w in HUNDREDS || THOUSANDS.has(w)) return w;
  if (w.length < 6 || !/^[Ѐ-ӿ]+$/.test(w)) return w;
  for (const key of [...Object.keys(UNITS), ...Object.keys(TENS), ...Object.keys(HUNDREDS)])
    if (key.length >= 6 && Math.abs(key.length - w.length) <= 1 && key[0] === w[0] && withinOne(key, w)) return key;
  return w;
}

export function parseNumber(toks: Token[], from = 0): { value: number; used: number } | null {
  const first = toks[from];
  if (!first) return null;
  const digits = trimChars(first.norm, "%");
  if (/^\d+$/.test(digits)) return { value: parseInt(digits, 10), used: 1 };
  if (first.norm in ORDINALS) return { value: ORDINALS[first.norm], used: 1 };
  let total = 0;
  let chunk = 0;
  let used = 0;
  for (let i = from; i < toks.length; i++) {
    const w = canonicalNumberWord(toks[i].norm);
    if (w in HUNDREDS) chunk += HUNDREDS[w];
    else if (w in TENS) chunk += TENS[w];
    else if (w in UNITS) chunk += UNITS[w];
    else if (THOUSANDS.has(w)) {
      total += (chunk === 0 ? 1 : chunk) * 1000;
      chunk = 0;
    } else break;
    used++;
  }
  return used ? { value: total + chunk, used } : null;
}
