import { parseCsv, type Table } from '../lib/csv'
import { rollingOls } from '../lib/ols'
import { carryCushionBp, cumulative, dv01, lag, ols, type OlsFit } from '../lib/risk'
import { annualizedReturn, periodEnds, PERIODS_PER_YEAR, rollingBetaCorr, simpleReturns, std, type Frequency } from '../lib/stats'
import { loadUniverse, type Range, type Universe } from '../benchmark/compute'

export type Tenor = 'DGS2' | 'DGS5' | 'DGS10' | 'DGS30'
export type SpreadSeries = 'IG' | 'HY'

export interface RiskMeta {
  source: { yield: string; holdings: string }
  etfs: Record<string, { ttmYield: number; yieldAsOf: string; spreadSeries?: SpreadSeries; holdings?: { duration: number; ytm: number; asOf: string } }>
}

export interface RiskData {
  u: Universe
  rates: Table
  spreads: Table
  meta: RiskMeta
  /** first date with rates and spreads */
  firstDate: string
}

async function get(path: string) {
  const r = await fetch(`${import.meta.env.BASE_URL}data/${path}`)
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`)
  return r
}

export async function loadRiskData(): Promise<RiskData> {
  const [u, rates, spreads, meta] = await Promise.all([
    loadUniverse(),
    get('rates.csv').then((r) => r.text()).then(parseCsv),
    get('spreads.csv').then((r) => r.text()).then(parseCsv),
    get('risk.json').then((r) => r.json() as Promise<RiskMeta>),
  ])
  return buildRiskData(u, rates, spreads, meta)
}

export function buildRiskData(u: Universe, rates: Table, spreads: Table, meta: RiskMeta): RiskData {
  const firstDate = rates.dates[0] > spreads.dates[0] ? rates.dates[0] : spreads.dates[0]
  return { u, rates, spreads, meta, firstDate }
}

export interface Panel {
  tickers: string[]
  /** period-end dates (first one is the base, returns start at index 1) */
  dates: string[]
  /** returns per ticker, aligned with dates.slice(1) */
  ret: number[][]
  /** level at each period end, in % */
  level: { y: number[]; y2: number[]; IG: number[]; HY: number[] }
  /** changes in decimal (1bp = 1e-4), aligned with ret */
  dy: number[]
  dslope: number[]
  ds: Record<SpreadSeries, number[]>
  prices: number[][]
}

/** Dates where every ticker, the rate tenor, the 2y and both spreads are present; then sampled at period ends. */
export function panel(rd: RiskData, tickers: string[], range: Range, freq: Frequency, tenor: Tenor): Panel {
  const rateAt = new Map(rd.rates.dates.map((d, i) => [d, i]))
  const sprAt = new Map(rd.spreads.dates.map((d, i) => [d, i]))
  const from = range.from < rd.firstDate ? rd.firstDate : range.from
  const dates: string[] = []
  const prices: number[][] = tickers.map(() => [])
  const y: number[] = [], y2: number[] = [], IG: number[] = [], HY: number[] = []
  const cols = tickers.map((t) => rd.u.table.cols[t])
  rd.u.table.dates.forEach((d, i) => {
    if (d < from || d > range.to) return
    const ri = rateAt.get(d)
    const si = sprAt.get(d)
    if (ri == null || si == null || cols.some((c) => c[i] == null)) return
    const yv = rd.rates.cols[tenor][ri], y2v = rd.rates.cols.DGS2[ri], ig = rd.spreads.cols.IG[si], hy = rd.spreads.cols.HY[si]
    if (yv == null || y2v == null || ig == null || hy == null) return
    dates.push(d)
    cols.forEach((c, k) => prices[k].push(c[i] as number))
    y.push(yv); y2.push(y2v); IG.push(ig); HY.push(hy)
  })
  const ends = periodEnds(dates, freq)
  const pick = <T>(x: T[]) => ends.map((i) => x[i])
  const diff = (x: number[]) => x.slice(1).map((v, i) => (v - x[i]) / 100)
  const level = { y: pick(y), y2: pick(y2), IG: pick(IG), HY: pick(HY) }
  const p = prices.map(pick)
  return {
    tickers,
    dates: pick(dates),
    ret: p.map(simpleReturns),
    level,
    dy: diff(level.y),
    dslope: diff(level.y.map((v, i) => v - level.y2[i])),
    ds: { IG: diff(level.IG), HY: diff(level.HY) },
    prices: p,
  }
}

export interface RiskRow {
  ticker: string
  n: number
  spreadSeries?: SpreadSeries
  /** 10y-equivalent (or chosen tenor) duration from r = a + b1·Δy + b2·½Δy² (+ b3·Δs) */
  duration: number
  durationT: number
  convexity: number
  convexityT: number
  spreadDuration: number | null
  spreadDurationT: number | null
  r2: number
  levelDuration: number
  slopeDuration: number
  slopeT: number
  holdingsDuration: number | null
  ttmYield: number
  dv01: number
  cushionBp: number
  spreadLevel: number | null
  dts: number | null
  vol: number
  annReturn: number
  returnPerVol: number
  returnPerDuration: number
  /** change in rolling duration per +1% of yield level */
  driftSlope: number | null
  driftR2: number | null
  /** convexity implied by the drift: C = D² − dD/dy */
  convexityDrift: number | null
}

const t = (f: OlsFit, j: number) => f.coef[j] / f.se[j]

export function riskRow(rd: RiskData, p: Panel, k: number, freq: Frequency, window: number): RiskRow | null {
  const ticker = p.tickers[k]
  const meta = rd.meta.etfs[ticker]
  const r = p.ret[k]
  const half = p.dy.map((d) => 0.5 * d * d)
  const ss = meta.spreadSeries
  const main = ols(r, ss ? [p.dy, half, p.ds[ss]] : [p.dy, half])
  const curve = ols(r, ss ? [p.dy, p.dslope, p.ds[ss]] : [p.dy, p.dslope])
  if (!main || !curve) return null
  const duration = -main.coef[1]
  const spreadDuration = ss ? -main.coef[3] : null
  const spreadLevel = ss ? p.level[ss][p.level[ss].length - 1] : null
  const vol = std(r) * Math.sqrt(PERIODS_PER_YEAR[freq])
  const pr = p.prices[k]
  const annReturn = annualizedReturn(pr[0], pr[pr.length - 1], p.dates[0], p.dates[p.dates.length - 1])
  const drift = r.length > window + 10 ? durationDrift(rollingDuration(rd, p, k, window).duration, p.level.y.slice(1)) : null
  return {
    ticker,
    n: r.length,
    spreadSeries: ss,
    duration,
    durationT: -t(main, 1),
    convexity: main.coef[2],
    convexityT: t(main, 2),
    spreadDuration,
    spreadDurationT: ss ? -t(main, 3) : null,
    r2: main.r2,
    levelDuration: -curve.coef[1],
    slopeDuration: -curve.coef[2],
    slopeT: -t(curve, 2),
    holdingsDuration: meta.holdings?.duration ?? null,
    ttmYield: meta.ttmYield,
    dv01: dv01(duration, 1e6),
    cushionBp: carryCushionBp(meta.ttmYield, duration),
    spreadLevel,
    dts: spreadDuration != null && spreadLevel != null ? spreadDuration * spreadLevel : null,
    vol,
    annReturn,
    returnPerVol: annReturn / vol,
    returnPerDuration: annReturn / duration,
    driftSlope: drift?.slope ?? null,
    driftR2: drift?.r2 ?? null,
    convexityDrift: drift ? duration * duration - 100 * drift.slope : null,
  }
}

/** Rolling duration (and spread duration) with the rate level at the end of each window. */
export function rollingDuration(rd: RiskData, p: Panel, k: number, window: number) {
  const ss = rd.meta.etfs[p.tickers[k]].spreadSeries
  const fits = rollingOls(p.ret[k], ss ? [p.dy, p.ds[ss]] : [p.dy], window)
  return {
    dates: p.dates.slice(1),
    duration: fits.map((f) => (f ? -f[1] : null)),
    spreadDuration: fits.map((f) => (f && ss ? -f[2] : null)),
    yieldLevel: p.level.y.slice(1),
  }
}

/** Slope of rolling duration on the yield level: positive means duration extends as yields rise (negative convexity). */
export function durationDrift(duration: (number | null)[], yieldLevel: number[]): { slope: number; r2: number; n: number } | null {
  const xs: number[] = [], ys: number[] = []
  duration.forEach((d, i) => { if (d != null) { xs.push(yieldLevel[i]); ys.push(d) } })
  const f = ols(ys, [xs])
  return f ? { slope: f.coef[1], r2: f.r2, n: f.n } : null
}

export interface HedgeLeg {
  label: string
  /** hedge ratio in $ of hedge ETF sold per $ of target held (last value for rolling) */
  ratio: number
  vol: number
  /** 1 − var(hedged) / var(unhedged), over the same periods */
  effectiveness: number
  path: [string, number][]
  ratioPath?: [string, number][]
}

/**
 * Compare hedges of `target` with `hedge` on the panel: duration (DV01) ratio and full-sample
 * minimum-variance ratio (both in-sample), and a rolling minimum-variance ratio lagged one period
 * (out-of-sample). All legs are measured on the periods where the rolling ratio exists.
 */
export function hedgeBacktest(p: Panel, kt: number, kh: number, dt: number, dh: number, window: number, freq: Frequency) {
  const r = p.ret[kt], rh = p.ret[kh]
  const dates = p.dates.slice(1)
  const fullMv = ols(r, [rh])
  const roll = lag(rollingBetaCorr(r, rh, window).beta)
  const start = roll.findIndex((v) => v != null)
  if (start < 0 || !fullMv) return null
  const idx = Array.from({ length: r.length - start }, (_, i) => start + i)
  const base = idx.map((i) => r[i])
  const ann = Math.sqrt(PERIODS_PER_YEAR[freq])
  const varBase = std(base) ** 2
  const leg = (label: string, ratioAt: (i: number) => number, withPath = false): HedgeLeg => {
    const h = idx.map((i) => r[i] - ratioAt(i) * rh[i])
    const c = cumulative(h)
    return {
      label,
      ratio: ratioAt(idx[idx.length - 1]),
      vol: std(h) * ann,
      effectiveness: 1 - std(h) ** 2 / varBase,
      path: [[dates[start - 1] ?? p.dates[0], 0], ...idx.map((i, j) => [dates[i], c[j]] as [string, number])],
      ratioPath: withPath ? idx.map((i) => [dates[i], ratioAt(i)] as [string, number]) : undefined,
    }
  }
  return {
    from: dates[start],
    unhedged: leg('Unhedged', () => 0),
    dv01: leg('Duration-neutral (DV01)', () => dt / dh),
    minVar: leg('Min-variance, full sample', () => fullMv.coef[1]),
    rolling: leg(`Min-variance, rolling ${window} (lagged)`, (i) => roll[i] as number, true),
  }
}
