import { parseCsv, type Table } from '../lib/csv'
import {
  annualizedReturn, boxStats, calendarReturns, capture, drawdowns, maxDrawdown, periodEnds, PERIODS_PER_YEAR,
  regress, rollingBetaCorr, simpleReturns, std, type BoxStats, type Frequency, type YearReturn,
} from '../lib/stats'

export interface UniverseMeta {
  riskFree: string
  defaultBenchmark: string
  defaultSelection: string[]
  etfs: Record<string, { name: string; category: string }>
}

export interface Universe {
  table: Table
  meta: UniverseMeta
  tickers: string[]
  firstDate: Record<string, string>
  lastDate: string
}

export async function loadUniverse(): Promise<Universe> {
  const base = `${import.meta.env.BASE_URL}data/`
  const [csv, meta] = await Promise.all([
    fetch(`${base}universe_prices.csv`).then((r) => { if (!r.ok) throw new Error(`universe_prices.csv: HTTP ${r.status}`); return r.text() }),
    fetch(`${base}universe.json`).then((r) => { if (!r.ok) throw new Error(`universe.json: HTTP ${r.status}`); return r.json() as Promise<UniverseMeta> }),
  ])
  return buildUniverse(parseCsv(csv), meta)
}

export function buildUniverse(table: Table, meta: UniverseMeta): Universe {
  const tickers = Object.keys(meta.etfs)
  const firstDate: Record<string, string> = {}
  for (const t of [...tickers, meta.riskFree]) {
    const i = table.cols[t]?.findIndex((v) => v != null) ?? -1
    if (i < 0) throw new Error(`No prices for ${t}`)
    firstDate[t] = table.dates[i]
  }
  return { table, meta, tickers, firstDate, lastDate: table.dates[table.dates.length - 1] }
}

export interface Range { from: string; to: string }

/** Dates and prices of several tickers on the dates where all of them have a price, inside the range. */
export function common(u: Universe, tickers: string[], range: Range): { dates: string[]; prices: number[][] } {
  const dates: string[] = []
  const prices: number[][] = tickers.map(() => [])
  const cols = tickers.map((t) => u.table.cols[t])
  u.table.dates.forEach((d, i) => {
    if (d < range.from || d > range.to) return
    if (cols.some((c) => c[i] == null)) return
    dates.push(d)
    cols.forEach((c, k) => prices[k].push(c[i] as number))
  })
  return { dates, prices }
}

/** Returns at the chosen frequency for each ticker, on common dates. */
export function returnsAt(u: Universe, tickers: string[], range: Range, freq: Frequency) {
  const c = common(u, tickers, range)
  const ends = periodEnds(c.dates, freq)
  return {
    dates: ends.slice(1).map((i) => c.dates[i]),
    returns: c.prices.map((p) => simpleReturns(ends.map((i) => p[i]))),
  }
}

export interface StatsRow {
  ticker: string
  start: string
  end: string
  n: number
  annReturn: number
  vol: number
  sharpe: number
  beta: number
  alpha: number
  corr: number
  te: number
  ir: number
  mdd: number
  mddTrough: string
  up: number
  down: number
}

export function statsRow(u: Universe, etf: string, bench: string, range: Range, freq: Frequency): StatsRow | null {
  const c = common(u, [etf, bench], range)
  if (c.dates.length < 3) return null
  const [p, pb] = c.prices
  const ends = periodEnds(c.dates, freq)
  const r = simpleReturns(ends.map((i) => p[i]))
  const rb = simpleReturns(ends.map((i) => pb[i]))
  if (r.length < 3) return null
  const N = PERIODS_PER_YEAR[freq]
  const start = c.dates[0]
  const end = c.dates[c.dates.length - 1]
  const annReturn = annualizedReturn(p[0], p[p.length - 1], start, end)
  const annBench = annualizedReturn(pb[0], pb[pb.length - 1], start, end)
  const vol = std(r) * Math.sqrt(N)
  const rf = common(u, [u.meta.riskFree], { from: start, to: end })
  const rfAnn = rf.dates.length > 1 ? annualizedReturn(rf.prices[0][0], rf.prices[0][rf.dates.length - 1], rf.dates[0], rf.dates[rf.dates.length - 1]) : 0
  const reg = regress(r, rb)
  const te = std(r.map((v, i) => v - rb[i])) * Math.sqrt(N)
  const mdd = maxDrawdown(p, c.dates)
  const cap = capture(r, rb)
  return {
    ticker: etf, start, end, n: r.length, annReturn, vol,
    sharpe: (annReturn - rfAnn) / vol,
    beta: reg.beta, alpha: (1 + reg.alpha) ** N - 1, corr: reg.corr,
    te, ir: te > 1e-12 ? (annReturn - annBench) / te : NaN,
    mdd: mdd.value, mddTrough: mdd.trough, up: cap.up, down: cap.down,
  }
}

export function seriesInRange(u: Universe, t: string, range: Range) {
  return common(u, [t], range)
}

export function calendar(u: Universe, t: string, range: Range): YearReturn[] {
  const s = common(u, [t], range)
  return s.dates.length > 1 ? calendarReturns(s.dates, s.prices[0]) : []
}

/** Daily returns grouped by calendar year (return attributed to the year of its end date). */
export function dailyBoxByYear(u: Universe, t: string, range: Range): Map<number, BoxStats> {
  const s = common(u, [t], range)
  const r = simpleReturns(s.prices[0])
  const byYear = new Map<number, number[]>()
  r.forEach((v, i) => {
    const y = Number(s.dates[i + 1].slice(0, 4))
    byYear.set(y, [...(byYear.get(y) ?? []), v])
  })
  const out = new Map<number, BoxStats>()
  byYear.forEach((vals, y) => { if (vals.length >= 5) out.set(y, boxStats(vals)) })
  return out
}

export function drawdownSeries(u: Universe, t: string, range: Range) {
  const s = common(u, [t], range)
  return { dates: s.dates, dd: drawdowns(s.prices[0]) }
}

export function rolling(u: Universe, etf: string, bench: string, range: Range, freq: Frequency, window: number) {
  const { dates, returns } = returnsAt(u, [etf, bench], range, freq)
  return { dates, ...rollingBetaCorr(returns[0], returns[1], window) }
}

export function correlationMatrix(u: Universe, tickers: string[], range: Range, freq: Frequency): (number | null)[][] {
  return tickers.map((a) => tickers.map((b) => {
    if (a === b) return 1
    const { returns } = returnsAt(u, [a, b], range, freq)
    return returns[0].length >= 3 ? regress(returns[0], returns[1]).corr : null
  }))
}

/** Daily returns in the range, all together and grouped by calendar year of the end date. */
export function dailyReturns(u: Universe, t: string, range: Range): { all: number[]; byYear: Map<number, number[]> } {
  const s = common(u, [t], range)
  const all = simpleReturns(s.prices[0])
  const byYear = new Map<number, number[]>()
  all.forEach((v, i) => {
    const y = Number(s.dates[i + 1].slice(0, 4))
    const arr = byYear.get(y)
    if (arr) arr.push(v)
    else byYear.set(y, [v])
  })
  return { all, byYear }
}
