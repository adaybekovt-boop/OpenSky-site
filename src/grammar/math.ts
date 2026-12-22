// Port of MathEval.swift.
import { parseNumber, tokenize } from "./morph";

// JS \b is ASCII-only, so word edges for Cyrillic are spelled out.
const L = "(?<![\\p{L}\\p{N}])";
const R = "(?![\\p{L}\\p{N}])";
const re = (s: string) => new RegExp(s, "gu");

const PHRASES: [RegExp, string][] = [
  [re(`умножить\\s+на|умножь\\s+на|помножить\\s+на|умноженное\\s+на|${L}иксов${R}|${L}на\\s+умножить${R}|${L}x${R}|${L}х${R}`), " * "],
  [re("разделить\\s+на|подели\\s+на|поделить\\s+на|делить\\s+на|деленное\\s+на|разделенное\\s+на"), " / "],
  [re(`в\\s+степени|возвести\\s+в|${L}pow${R}`), " ^ "],
  [re(`${L}times${R}|${L}multiplied\\s+by${R}`), " * "],
  [re(`${L}divided\\s+by${R}|${L}over${R}`), " / "],
  [re("в\\s+квадрате"), " ^ 2 "],
  [re("в\\s+кубе"), " ^ 3 "],
  [re(`${L}плюс${R}|${L}plus${R}`), " + "],
  [re(`${L}минус${R}|${L}minus${R}|${L}without${R}`), " - "],
  [re(`${L}умножить${R}`), " * "],
  [re(`квадратный\\s+корень\\s+из|корень\\s+квадратный\\s+из|корень\\s+из|${L}sqrt${R}|${L}корень${R}`), " sqrt "],
];

type Tok = { k: "num"; v: number } | { k: "op"; v: string } | { k: "(" | ")" | "%" | "sqrt" };

export function evaluate(text: string, requireOperator = true): number | null {
  let s = text.toLowerCase().replaceAll("ё", "е").replaceAll("×", "*").replaceAll("÷", "/");
  s = s.replace(/(\d),(\d)/g, "$1.$2");
  // The app knows «A процентов от B»; the English site adds the same sentence in English.
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:процентов|процента|процент|percent|%)\s*(?:от|of)\s*(\d+(?:\.\d+)?)/g, "($1*$2/100)");
  for (const [p, r] of PHRASES) s = s.replace(p, r);
  if (!/[+\-*/^]/.test(s)) s = s.replace(/(?<=\S)\s+на\s+(?=\S)/g, " * ");
  s = s.replace(/([+\-*/^()%:])/g, " $1 ").replaceAll(" : ", " / ").replaceAll("(", " ⟦ ").replaceAll(")", " ⟧ ");

  const toks: Tok[] = [];
  const words = tokenize(s);
  for (let i = 0; i < words.length; ) {
    const w = words[i].norm;
    if (/^\d+(\.\d+)?$/.test(w)) { toks.push({ k: "num", v: parseFloat(w) }); i++; continue; }
    const n = parseNumber(words, i);
    if (n) { toks.push({ k: "num", v: n.value }); i += n.used; continue; }
    if ("+-*/^".includes(w)) toks.push({ k: "op", v: w });
    else if (w === "⟦") toks.push({ k: "(" });
    else if (w === "⟧") toks.push({ k: ")" });
    else if (w === "%") toks.push({ k: "%" });
    else if (w === "sqrt") toks.push({ k: "sqrt" });
    else if (!["равно", "будет", "сколько", "посчитай", "вычисли", "результат", "=", "?"].includes(w)) return null;
    i++;
  }
  if (!toks.length) return null;
  if (requireOperator && !toks.some((t) => t.k === "op" || t.k === "sqrt" || t.k === "%")) return null;

  let pos = 0;
  const op = (chars: string) => {
    const t = toks[pos];
    return t && t.k === "op" && chars.includes(t.v) ? t.v : null;
  };
  function expr(): number | null {
    let l = term();
    if (l === null) return null;
    for (let o = op("+-"); o; o = op("+-")) {
      pos++;
      const r = term();
      if (r === null) return null;
      l = o === "+" ? l + r : l - r;
    }
    return l;
  }
  function term(): number | null {
    let l = power();
    if (l === null) return null;
    for (let o = op("*/"); o; o = op("*/")) {
      pos++;
      const r = power();
      if (r === null || (o === "/" && r === 0)) return null;
      l = o === "*" ? l * r : l / r;
    }
    return l;
  }
  function power(): number | null {
    if (op("-")) {
      pos++;
      const v = power();
      return v === null ? null : -v;
    }
    const base = primary();
    if (base === null) return null;
    if (op("^")) {
      pos++;
      const e = power();
      return e === null ? null : Math.pow(base, e);
    }
    return base;
  }
  function primary(): number | null {
    const t = toks[pos];
    if (!t) return null;
    let v: number | null;
    if (t.k === "num") { pos++; v = t.v; }
    else if (t.k === "(") {
      pos++;
      v = expr();
      if (v === null || toks[pos]?.k !== ")") return null;
      pos++;
    } else if (t.k === "sqrt") {
      pos++;
      const a = primary();
      if (a === null || a < 0) return null;
      v = Math.sqrt(a);
    } else return null;
    while (toks[pos]?.k === "%") { pos++; v /= 100; }
    return v;
  }
  const v = expr();
  return v !== null && pos === toks.length && Number.isFinite(v) ? v : null;
}

export function formatNumber(v: number): string {
  if (Number.isInteger(v) && Math.abs(v) < 1e15) return String(v);
  return String(parseFloat(v.toFixed(6)));
}
