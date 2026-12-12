import { alignTables } from './lib/csv'
import { CURVE_SERIES, decompose, type Decomposition } from './lib/decompose'
import { rollingOls } from './lib/ols'
import type { Dataset, EtfId } from './data'

export interface Aligned {
  dates: string[]
  prices: number[]
  curve: number[][]
  oas?: number[]
}

/** First date kept: the first return of the analysis period (2 Jan 2019) needs the 31 Dec 2018 close. */
export const START_DATE = '2018-12-31'

/** Align prices, curve and (for credit ETFs) spreads on common dates. Computed once per ETF. */
export function alignEtf(data: Dataset, etf: EtfId): Aligned {
  const spreadCol = data.params[etf].spreadSeries
  const cols = [etf, ...CURVE_SERIES, ...(spreadCol ? [spreadCol] : [])]
  const all = alignTables([data.prices, data.rates, ...(spreadCol ? [data.spreads] : [])], cols)
  const from = all.dates.findIndex((d) => d >= START_DATE)
  const t = { dates: all.dates.slice(from), cols: Object.fromEntries(cols.map((c) => [c, all.cols[c].slice(from)])) }
  return {
    dates: t.dates,
    prices: t.cols[etf],
    curve: t.dates.map((_, i) => CURVE_SERIES.map((s) => t.cols[s][i])),
    oas: spreadCol ? t.cols[spreadCol] : undefined,
  }
}

export function runDecomposition(a: Aligned, duration: number, spreadDuration: number): Decomposition {
  return decompose({ ...a, duration, spreadDuration: a.oas ? spreadDuration : 0 })
}

export interface EmpiricalDurations {
  dates: string[]
  rates: (number | null)[]
  spread: (number | null)[] | null
}

/** Model C: rolling regression of (total − carry) on Δy (and ΔOAS); effective durations = −β. */
export function empiricalDurations(d: Decomposition, hasSpread: boolean, window: number): EmpiricalDurations {
  const y = d.total.map((t, i) => t - d.carry[i])
  const betas = rollingOls(y, hasSpread ? [d.dYield, d.dOas] : [d.dYield], window)
  return {
    dates: d.dates,
    rates: betas.map((b) => (b ? -b[1] : null)),
    spread: hasSpread ? betas.map((b) => (b ? -b[2] : null)) : null,
  }
}

export const toMs = (date: string) => Date.parse(`${date}T00:00:00Z`)

export interface PremiumAnalysis {
  /** premium level on every date it is known (decimal) */
  levelDates: string[]
  level: number[]
  /** on decomposition dates where the premium is known on both ends */
  dates: string[]
  residual: number[]
  /** change in premium: (1 + p_t) / (1 + p_{t-1}) − 1 */
  dPremium: number[]
  /** residual − dPremium: what the factor model misses against NAV */
  navResidual: number[]
}

/** Split the decomposition residual into the change in premium to NAV and the rest. Null without NAV data. */
export function premiumAnalysis(data: Dataset, etf: EtfId, d: Decomposition): PremiumAnalysis | null {
  const col = data.premium?.cols[etf]
  if (!data.premium || !col) return null
  const map = new Map<string, number>()
  data.premium.dates.forEach((x, i) => { if (col[i] != null) map.set(x, col[i] as number) })
  const out: PremiumAnalysis = { levelDates: [], level: [], dates: [], residual: [], dPremium: [], navResidual: [] }
  for (const [x, v] of map) if (x >= d.dates[0]) { out.levelDates.push(x); out.level.push(v) }
  const prevDate = (i: number) => (i === 0 ? START_DATE : d.dates[i - 1])
  d.dates.forEach((x, i) => {
    const a = map.get(prevDate(i))
    const b = map.get(x)
    if (a == null || b == null) return
    const dp = (1 + b) / (1 + a) - 1
    out.dates.push(x)
    out.residual.push(d.residual[i])
    out.dPremium.push(dp)
    out.navResidual.push(d.residual[i] - dp)
  })
  return out
}
