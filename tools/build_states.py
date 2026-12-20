#!/usr/bin/env python3
"""Build states.json (popularity by US state) from the SSA "names by state" zip.

Source: US Social Security Administration, Baby Names from Social Security Card
Applications, Data by State (https://www.ssa.gov/oact/babynames/state/namesbystate.zip).
Public domain (US government work). SSA leaves out any name given to fewer than
5 babies of one sex in a state in a year.

Usage: python3 tools/build_states.py path/to/namesbystate.zip [years=3]

Output (kept small, loaded only when a state view opens):
  y:   [first_year, last_year] of the window summed
  st:  51 state codes (50 states + DC), the order of every per-name string
  top: {CODE: {f: [30 names], m: [30 names]}}  most given in that state
  nm:  {lowercase name: sex + 51 chars}  sex is the one it's mostly given to;
       one char per state = rank bucket among that sex in that state:
       1 top 10, 2 top 25, 3 top 50, 4 top 100, 5 top 250, 6 top 500,
       7 top 1000, 8 listed but lower, 0 not listed (fewer than 5 a year)
  Only names in names.json that reach a state's top 1000 somewhere are kept.
"""
import collections, io, json, os, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CUTS = [(10, "1"), (25, "2"), (50, "3"), (100, "4"), (250, "5"), (500, "6"), (1000, "7")]


def bucket(rank):
    if rank is None:
        return "0"
    for lim, ch in CUTS:
        if rank <= lim:
            return ch
    return "8"


def main():
    zpath = sys.argv[1]
    span = int(sys.argv[2]) if len(sys.argv) > 2 else 3
    rows = []
    with zipfile.ZipFile(zpath) as z:
        for info in z.infolist():
            if not info.filename.upper().endswith(".TXT"):
                continue
            for line in io.TextIOWrapper(z.open(info), encoding="latin-1"):
                p = line.strip().split(",")
                if len(p) == 5:
                    rows.append((p[0], p[1], int(p[2]), p[3], int(p[4])))
    last = max(r[2] for r in rows)
    first = last - span + 1
    cnt = collections.defaultdict(int)          # (state, sex, name) -> births
    nat = collections.defaultdict(int)          # (name, sex) -> births
    for st, sx, yr, nm, n in rows:
        if yr >= first:
            cnt[(st, sx, nm)] += n
            nat[(nm.lower(), sx)] += n
    states = sorted({k[0] for k in cnt})
    assert len(states) == 51, states
    rank = {}                                   # (state, sex) -> {lname: rank}
    top = {}
    for st in states:
        top[st] = {}
        for sx in "FM":
            lst = sorted(((n, nm) for (s, x, nm), n in cnt.items() if s == st and x == sx), key=lambda t: (-t[0], t[1]))
            rank[(st, sx)] = {nm.lower(): i + 1 for i, (n, nm) in enumerate(lst)}
            top[st][sx.lower()] = [nm for n, nm in lst[:30]]
    pool = json.load(open(os.path.join(ROOT, "names.json"), encoding="utf-8"))
    out = {}
    for p in pool:
        k = p["n"].lower()
        f, m = nat.get((k, "F"), 0), nat.get((k, "M"), 0)
        if not f and not m:
            continue
        sx = "F" if f >= m else "M"
        rs = [rank[(st, sx)].get(k) for st in states]
        s = "".join(bucket(r) for r in rs)
        if any(c in "1234567" for c in s):
            out[k] = sx.lower() + s
    data = {"src": "US Social Security Administration, births by state", "y": [first, last], "st": states, "top": top, "nm": out}
    path = os.path.join(ROOT, "states.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"{path}: {os.path.getsize(path)//1024} KB, {len(out)} names, years {first}-{last}")


if __name__ == "__main__":
    main()
