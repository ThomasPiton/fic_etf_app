"""One-off data download for the static site (never called by the app).

Usage:
    pip install yfinance pandas
    python scripts/fetch_data.py prices
    python scripts/fetch_data.py fred path/to/fredgraph.csv   # CSV downloaded from FRED
    python scripts/fetch_data.py spreads path/to/ice.csv path/to/moodys.csv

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


CALIBRATION_HORIZON = 5  # business days; daily changes are too noisy (Moody's yields lag Treasuries)


def build_spreads(ice_path: str, moodys_path: str) -> None:
    """Splice ICE BofA OAS (FRED keeps only the last 3 years) with a Moody's Baa-10y proxy.

    On the overlap, regress k-day changes of each ICE OAS on k-day changes of BAA10Y:
        dOAS = beta * dBAA10Y. Before the first ICE date, the proxy is
        OAS(t) = OAS(t0) + beta * (BAA10Y(t) - BAA10Y(t0)), continuous at the splice date t0.
    """
    ice = pd.read_csv(ice_path, parse_dates=[0], index_col=0, na_values=["."]).dropna(how="all")
    moodys = pd.read_csv(moodys_path, parse_dates=[0], index_col=0, na_values=["."])
    moodys = moodys[moodys.index >= START]
    ice.columns = ["IG", "HY"] if list(ice.columns) == SPREADS else sys.exit(f"ICE file must hold {SPREADS}")
    joint = ice.join(moodys["BAA10Y"], how="inner").dropna()
    chg = (joint - joint.shift(CALIBRATION_HORIZON)).dropna()
    t0 = ice.index.min()
    out = pd.DataFrame(index=moodys.index.union(ice.index))
    report = []
    for col in ["IG", "HY"]:
        x, y = chg["BAA10Y"], chg[col]
        beta = float((x * y).sum() / (x * x).sum())
        r2 = float(1 - ((y - beta * x) ** 2).sum() / ((y - y.mean()) ** 2).sum())
        proxy = ice.loc[t0, col] + beta * (moodys["BAA10Y"] - moodys.loc[t0, "BAA10Y"])
        out[col] = ice[col].combine_first(proxy[proxy.index < t0]).round(4)
        report.append(f"{col}: beta {beta:.3f}, R2 {r2:.2f}")
    out["PROXY"] = (out.index < t0).astype(int)
    out = out.dropna(subset=["IG", "HY"])
    out.index.name = "date"
    out.to_csv(OUT / "spreads.csv", date_format="%Y-%m-%d")
    moodys.dropna(how="all").to_csv(OUT / "moodys.csv", date_format="%Y-%m-%d", index_label="date")
    print(f"spreads.csv: {len(out)} rows, proxy before {t0:%Y-%m-%d}; " + "; ".join(report))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    if sys.argv[1:2] == ["prices"]:
        fetch_prices()
    elif sys.argv[1:2] == ["fred"] and len(sys.argv) == 3:
        split_fred(sys.argv[2])
    elif sys.argv[1:2] == ["spreads"] and len(sys.argv) == 4:
        build_spreads(sys.argv[2], sys.argv[3])
    else:
        sys.exit(__doc__)
