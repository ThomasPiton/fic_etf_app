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
