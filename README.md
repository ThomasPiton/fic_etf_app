# Bond ETF Performance Decomposer

Where does a bond ETF's daily return come from? This static React app splits the daily total return of **LQD, HYG, TLT and IEF** (2019 to today) into:

```
r(t) = carry(t) − D × Δy(t) − SD × ΔOAS(t) + residual(t)
```

- **Carry**: Treasury yield + OAS accrued over the days elapsed.
- **Rates**: −duration × change in the Treasury yield interpolated at the ETF's duration.
- **Spread**: −spread duration × change in the credit spread (LQD, HYG).
- **Residual**: basket mismatch, convexity and, in stress, the ETF's premium / discount to NAV.

Views: cumulative contributions, March 2020 stress, 2022 rate shock, empirical (rolling-regression) durations vs factsheet, an analysis note and the methodology.

## How it works

- All data is frozen in `public/data/` (CSV + JSON). The site makes **no external call**; every calculation runs in the browser (TypeScript, `src/lib/`).
- `scripts/fetch_data.py` documents how the files were produced (one-off, never run by the site).

| File | Source |
|---|---|
| `prices.csv` | Yahoo Finance adjusted close (total return) |
| `rates.csv` | FRED DGS2, DGS5, DGS7, DGS10, DGS20, DGS30 |
| `spreads.csv` | ICE BofA US Corporate / High Yield OAS (FRED, from Dec 2023), Moody's Baa−10y proxy before (see Methodology) |
| `moodys.csv` | FRED BAA10Y, AAA10Y |
| `etf_params.json` | Default durations (approximate, iShares factsheets) |
| `premium.csv` | Close / NAV − 1 for AGG, LQD, HYG, TLT (iShares NAV history, Yahoo unadjusted close) |

## Develop

```bash
npm install
npm run dev     # local server
npm test        # unit tests (Vitest)
npm run build   # static site in dist/
```

## Deploy

`.github/workflows/deploy.yml` builds, tests and publishes to GitHub Pages on every push to `main`. One-time setup: make the repository public (Pages on private repositories needs a paid plan), then **Settings → Pages → Source: GitHub Actions**. The site is served at `https://<user>.github.io/fic_etf_app/`.

## Licences

Code: MIT. Charts: [Highcharts](https://www.highcharts.com/), free for personal and non-commercial use only. FRED and ICE data are subject to their providers' terms. Not investment advice.

## ETF vs benchmark page

`#benchmark` compares up to 8 of 14 US bond ETFs (AGG, BND, LQD, VCIT, VCSH, HYG, JNK, TLT, IEF, SHY, TIP, MBB, EMB, MUB) with a benchmark of your choice (AGG by default) since 2007: risk and return statistics (Sharpe vs BIL, beta, alpha, tracking error, information ratio, max drawdown, up/down capture), cumulative return, calendar-year returns, daily-return box plots by year, drawdowns, rolling beta and correlation, correlation matrix and regression scatter. Data: `public/data/universe_prices.csv` and `universe.json`.

Holdings: `public/data/holdings.json` summarises iShares "Detailed Holdings and Analytics" downloads (AGG, LQD, HYG, TLT) with `scripts/build_holdings.py`: aggregates and top 10 lines only, as iShares content is for personal, non-commercial use.
