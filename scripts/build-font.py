"""Subsets Roboto Flex to the glyphs and axes the site uses, and writes the advance-width table the headline solver needs.
Usage: python3 scripts/build-font.py <dir with roboto-flex-{latin,cyrillic}-full-normal.woff2>
With "-" for the directory it keeps the fonts and only measures them again."""
import json, sys
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options
from fontTools.varLib import instancer

src = sys.argv[1]
LATIN = [*range(0x20, 0x7F), 0xA0, 0xAB, 0xBB, 0xB0, 0xB7, 0xD7, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0x2212, 0x2192]
CYR = [0x401, 0x451, *range(0x410, 0x450)]
KEEP = {"wght", "wdth", "opsz"}

def build(name, codes, out):
    f = TTFont(f"{src}/roboto-flex-{name}-full-normal.woff2")
    o = Options(); o.layout_features = ["kern", "tnum", "liga", "ccmp", "mark", "locl"]; o.flavor = "woff2"; o.notdef_outline = True
    s = Subsetter(o); s.populate(unicodes=codes); s.subset(f)
    drop = {a.axisTag: a.defaultValue for a in f["fvar"].axes if a.axisTag not in KEEP}
    f = instancer.instantiateVariableFont(f, drop)
    f.flavor = "woff2"; f.save(out)
    return f

if src != "-":
    build("latin", LATIN, "public/fonts/flex-latin.woff2")
    build("cyrillic", CYR, "public/fonts/flex-cyrillic.woff2")

# Advance of each headline glyph at display optical size, sampled over weight x width. Bilinear between samples.
WGHT = [100, 200, 300, 400, 550, 700, 850, 1000]
WDTH = [25, 40, 60, 80, 100, 115, 130, 151]
HEAD = {"latin": "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,'’?! ", "cyrillic": "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ"}
table = {}
for name, chars in HEAD.items():
    path = f"public/fonts/flex-{name}.woff2"
    f = TTFont(path)
    cmap = f.getBestCmap(); upm = f["head"].unitsPerEm
    mine = {c: [] for c in chars if ord(c) in cmap}
    for w in WGHT:
        rows = {c: [] for c in mine}
        for d in WDTH:
            inst = instancer.instantiateVariableFont(TTFont(path), {"wght": w, "wdth": d, "opsz": 144})
            for c in mine: rows[c].append(round(inst["hmtx"][cmap[ord(c)]][0] / upm, 4))
        for c in mine: mine[c].append(rows[c])
    table |= mine
json.dump({"wght": WGHT, "wdth": WDTH, "cap": round(f["OS/2"].sCapHeight / upm, 4), "adv": table}, open("src/data/advances.json", "w"), separators=(",", ":"))
