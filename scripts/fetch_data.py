"""One-off data download for the static site (never called by the app).

Usage:
    pip install yfinance pandas
    python scripts/fetch_data.py prices
    python scripts/fetch_data.py fred path/to/fredgraph.csv   # CSV downloaded from FRED

Outputs CSV files in public/data/.
"""
import sys
from pathlib import Path

import pandas as pd

OUT = Path(__file__).resolve().parent.parent / "public" / "data"
START = "2018-12-01"
TICKERS = ["LQD", "HYG", "TLT", "IEF"]
RATES = ["DGS2", "DGS5", "DGS7", "DGS10", "DGS20", "DGS30"]
SPREADS = ["BAMLC0A0CM", "BAMLH0A0HYM2"]


def fetch_prices() -> None:
    import yfinance as yf

    # auto_adjust=True: close adjusted for distributions -> total return series
    df = yf.download(TICKERS, start=START, auto_adjust=True, progress=False)["Close"]
    df = df[TICKERS].dropna(how="all").round(6)
    df.index.name = "date"
    df.to_csv(OUT / "prices.csv", date_format="%Y-%m-%d")
    print(f"prices.csv: {len(df)} rows, {df.index.min():%Y-%m-%d} -> {df.index.max():%Y-%m-%d}")


def split_fred(path: str) -> None:
    df = pd.read_csv(path, na_values=["."])
    df = df.rename(columns={df.columns[0]: "date"}).set_index("date")
    df.index = pd.to_datetime(df.index)
    df = df[df.index >= START]
    for name, cols in (("rates.csv", RATES), ("spreads.csv", SPREADS)):
        missing = [c for c in cols if c not in df.columns]
        if missing:
            sys.exit(f"Missing FRED series: {missing}")
        part = df[cols].dropna(how="all")
        part.to_csv(OUT / name, date_format="%Y-%m-%d")
        print(f"{name}: {len(part)} rows, {part.index.min():%Y-%m-%d} -> {part.index.max():%Y-%m-%d}")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    if sys.argv[1:2] == ["prices"]:
        fetch_prices()
    elif sys.argv[1:2] == ["fred"] and len(sys.argv) == 3:
        split_fred(sys.argv[2])
    else:
        sys.exit(__doc__)
