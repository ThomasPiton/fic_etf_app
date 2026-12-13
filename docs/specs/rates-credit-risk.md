# Rates & credit risk page

## Goal
Show, from market data only, how 14 US bond ETFs react to rates, curve and spreads, and turn that into trading tools: DV01, carry cushion, shock scenarios and hedge ratios.

## Data (frozen in `public/data/`)
- `universe_prices.csv` (Yahoo adjusted closes), `rates.csv` (FRED DGS2..DGS30), `spreads.csv` (ICE BofA IG/HY OAS, Moody's proxy before 2023-12-12).
- `risk.json`: TTM distribution yield per ETF (Yahoo, as of 2026-12-11), spread series used (IG for IG corporates, HY for high yield and EM), iShares effective duration where available.

## Measures (weekly by default, daily optional)
- Duration D, convexity C, spread duration SD: `r = a + b1·Δy + b2·½Δy² (+ b3·Δs)`, D = −b1, C = b2, SD = −b3. Δy on the chosen tenor (10y by default).
- Drift-implied convexity: slope of the rolling duration on the yield level, C = D² − dD/dy. More robust than b2.
- Curve: `r = a + bL·Δy + bS·Δ(10y − 2y)`; steepener P&L = −bS × 10bp.
- DV01 per $1m = D × $100. Carry cushion = yield / D. DTS = SD × OAS.
- Scenarios: −D·Δy + ½C·Δy² − SD·(k × OAS) + yield × horizon.
- Hedge: DV01 ratio, full-sample minimum variance, rolling minimum variance lagged one period. Variance removed over the same periods.

## Limits
- Spread durations before Dec 2023 are inflated by the proxy.
- Yields and fund durations are snapshots, not histories.
