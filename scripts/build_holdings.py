"""Summarise iShares holdings workbooks into public/data/holdings.json (one-off, never run by the site).

Usage:
    python scripts/build_holdings.py TICKER=path/to/fund.xls [TICKER=path ...]

The iShares "Detailed Holdings and Analytics" download is an Excel 2003 XML workbook that is not
well-formed XML, so it is read with a tolerant regex parser. Only aggregates and the top 10 lines are
kept (iShares content is for personal, non-commercial use), not the full holdings list.
"""
import html
import json
import re
import sys
from datetime import datetime
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "data" / "holdings.json"
MATURITY_BUCKETS = [(0, 1, "0-1y"), (1, 3, "1-3y"), (3, 5, "3-5y"), (5, 7, "5-7y"), (7, 10, "7-10y"), (10, 20, "10-20y"), (20, 1e9, "20y+")]
CASH_SECTORS = {"Cash and/or Derivatives"}


def sheet_rows(path: str, name: str) -> list[list[str]]:
    text = Path(path).read_text(encoding="utf-8", errors="replace")
    m = re.search(rf'<ss:Worksheet ss:Name="{name}">(.*?)</ss:Worksheet>', text, re.S)
    if not m:
        sys.exit(f"{path}: no '{name}' sheet")
    rows = []
    for row in re.findall(r"<ss:Row[^>]*>(.*?)</ss:Row>", m.group(1), re.S):
        cells = re.findall(r"<ss:Cell[^>]*>\s*(?:<ss:Data[^>]*>(.*?)</ss:Data>)?\s*</ss:Cell>", row, re.S)
        rows.append([html.unescape(c).strip() for c in cells])
    return rows


def num(v: str) -> float | None:
    try:
        return float(v.replace(",", ""))
    except (ValueError, AttributeError):
        return None


def weighted(rows: list[dict], key: str) -> float | None:
    pts = [(r["w"], r[key]) for r in rows if r[key] is not None]
    tw = sum(w for w, _ in pts)
    return round(sum(w * v for w, v in pts) / tw, 2) if tw else None


def breakdown(rows: list[dict], key: str, top: int) -> list[list]:
    acc: dict[str, float] = {}
    for r in rows:
        acc[r[key]] = acc.get(r[key], 0) + r["w"]
    items = sorted(acc.items(), key=lambda kv: -kv[1])
    head, tail = items[:top], items[top:]
    if tail:
        head.append(("Other", sum(v for _, v in tail)))
    return [[k, round(v, 3)] for k, v in head]


def summarise(ticker: str, path: str) -> dict:
    h = sheet_rows(path, "Holdings")
    as_of = datetime.strptime(next(r[1] for r in h if r and r[0] == "Fund Holdings as of"), "%b %d, %Y")
    hi = next(i for i, r in enumerate(h) if r and r[0] == "Name")
    cols = h[hi]
    raw = [dict(zip(cols, r)) for r in h[hi + 1:] if len(r) == len(cols)]
    rows = []
    for r in raw:
        w = num(r["Weight (%)"])
        if w is None:
            continue
        mat = None
        if r.get("Maturity") not in (None, "", "-", "--"):
            try:
                mat = max(0.0, (datetime.strptime(r["Maturity"], "%b %d, %Y") - as_of).days / 365.25)
            except ValueError:
                pass
        cash = r["Sector"] in CASH_SECTORS or r["Asset Class"] != "Fixed Income"
        rows.append({
            "name": r["Name"], "sector": "Cash & other" if cash else r["Sector"], "w": w, "cash": cash,
            "location": r.get("Location", ""), "duration": num(r.get("Duration", "")), "ytm": num(r.get("YTM (%)", "")),
            "ytw": num(r.get("Yield to Worst (%)", "")), "coupon": num(r.get("Coupon (%)", "")), "maturity": mat,
            "maturityDate": r.get("Maturity", ""),
        })
    bonds = [r for r in rows if not r["cash"]]
    for r in rows:
        r["bucket"] = "Cash & other" if r["cash"] or r["maturity"] is None else next(b for lo, hi_, b in MATURITY_BUCKETS if lo <= r["maturity"] < hi_)
    top = sorted(bonds, key=lambda r: -r["w"])[:10]
    return {
        "name": h[1][0],
        "asOf": as_of.strftime("%Y-%m-%d"),
        "securities": len(bonds),
        "duration": weighted(bonds, "duration"),
        "ytm": weighted(bonds, "ytm"),
        "ytw": weighted(bonds, "ytw"),
        "coupon": weighted(bonds, "coupon"),
        "maturity": weighted(bonds, "maturity"),
        "cashWeight": round(sum(r["w"] for r in rows if r["cash"]), 3),
        "sectors": breakdown(rows, "sector", 10),
        "maturityBuckets": [[b, round(sum(r["w"] for r in rows if r["bucket"] == b), 3)] for b in [b for *_, b in MATURITY_BUCKETS] + ["Cash & other"]],
        "locations": breakdown(bonds, "location", 8),
        "top10": [{k: r[k] for k in ("name", "sector", "w", "maturityDate", "coupon", "ytm", "duration")} for r in top],
    }


if __name__ == "__main__":
    out = json.loads(OUT.read_text()) if OUT.exists() else {"source": "iShares 'Detailed Holdings and Analytics' downloads", "etfs": {}}
    for arg in sys.argv[1:]:
        ticker, path = arg.split("=", 1)
        out["etfs"][ticker] = summarise(ticker, path)
        e = out["etfs"][ticker]
        print(f"{ticker}: {e['securities']} bonds, duration {e['duration']}, YTM {e['ytm']}%, cash {e['cashWeight']}%, as of {e['asOf']}")
    OUT.write_text(json.dumps(out, indent=1) + "\n")
