export type Frequency = 'daily' | 'weekly' | 'monthly'
export const PERIODS_PER_YEAR: Record<Frequency, number> = { daily: 252, weekly: 52, monthly: 12 }

const DAY_MS = 86_400_000

/** ISO week key, e.g. "2020-W12" (weeks start on Monday). */
function weekKey(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  const day = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - day + 3) // Thursday of the same week decides the ISO year
  const year = d.getUTCFullYear()
  const week = 1 + Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY_MS))
  return `${year}-W${week}`
}

/** Indices of the last observation of each period (all indices for daily). */
export function periodEnds(dates: string[], freq: Frequency): number[] {
  if (freq === 'daily') return dates.map((_, i) => i)
  const key = freq === 'weekly' ? weekKey : (d: string) => d.slice(0, 7)
  const out: number[] = []
  dates.forEach((d, i) => {
    if (i === dates.length - 1 || key(dates[i + 1]) !== key(d)) out.push(i)
  })
  return out
}

export function simpleReturns(prices: number[]): number[] {
  const r: number[] = []
  for (let i = 1; i < prices.length; i++) r.push(prices[i] / prices[i - 1] - 1)
  return r
}

export const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length

/** Sample standard deviation. */
export function std(x: number[]): number {
  if (x.length < 2) return NaN
  const m = mean(x)
  return Math.sqrt(x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1))
}

export function annualizedReturn(first: number, last: number, firstDate: string, lastDate: string): number {
  const days = (Date.parse(lastDate) - Date.parse(firstDate)) / DAY_MS
  return days > 0 ? (last / first) ** (365.25 / days) - 1 : NaN
}

export interface Regression {
  alpha: number
  beta: number
  r2: number
  corr: number
}

/** OLS y = alpha + beta·x. */
export function regress(y: number[], x: number[]): Regression {
  const mx = mean(x)
  const my = mean(y)
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i] - mx) * (y[i] - my)
    sxx += (x[i] - mx) ** 2
    syy += (y[i] - my) ** 2
  }
  const beta = sxy / sxx
  const corr = sxy / Math.sqrt(sxx * syy)
  return { alpha: my - beta * mx, beta, r2: corr * corr, corr }
}

/** Drawdown series (≤ 0) from running peak. */
export function drawdowns(prices: number[]): number[] {
  let peak = -Infinity
  return prices.map((p) => {
    peak = Math.max(peak, p)
    return p / peak - 1
  })
}

export function maxDrawdown(prices: number[], dates: string[]): { value: number; trough: string; peak: string } {
  const dd = drawdowns(prices)
  let t = 0
  dd.forEach((v, i) => { if (v < dd[t]) t = i })
  let p = 0
  for (let i = 0; i <= t; i++) if (prices[i] > prices[p]) p = i
  return { value: dd[t] ?? NaN, trough: dates[t], peak: dates[p] }
}

/** Up / down capture: mean ETF return over periods where the benchmark is up (down), divided by the benchmark's mean over those periods. */
export function capture(r: number[], rb: number[]): { up: number; down: number } {
  const pick = (sign: 1 | -1) => {
    const idx = rb.flatMap((v, i) => (sign * v > 0 ? [i] : []))
    return idx.length ? mean(idx.map((i) => r[i])) / mean(idx.map((i) => rb[i])) : NaN
  }
  return { up: pick(1), down: pick(-1) }
}

export interface YearReturn {
  year: number
  value: number
  /** first year that does not start on the first trading days, or current year */
  partial: boolean
}

/** Calendar-year returns: last close of the previous year (or first price) to last close of the year. */
export function calendarReturns(dates: string[], prices: number[]): YearReturn[] {
  const out: YearReturn[] = []
  let base = prices[0]
  let baseIsPrevYearClose = false
  for (let i = 0; i < dates.length; i++) {
    const year = Number(dates[i].slice(0, 4))
    const isLast = i === dates.length - 1 || dates[i + 1].slice(0, 4) !== dates[i].slice(0, 4)
    if (!isLast) continue
    const yearEnded = i < dates.length - 1 || dates[i].slice(5) >= '12-24'
    out.push({ year, value: prices[i] / base - 1, partial: !baseIsPrevYearClose || !yearEnded })
    base = prices[i]
    baseIsPrevYearClose = true
  }
  if (out.length && dates[0].slice(5, 7) === '01' && Number(dates[0].slice(8)) <= 5) out[0].partial = false
  return out
}

export interface BoxStats {
  low: number
  q1: number
  median: number
  q3: number
  high: number
  outliers: number[]
}

export function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

/** Box plot statistics with Tukey whiskers (1.5 × IQR). */
export function boxStats(values: number[]): BoxStats {
  const s = [...values].sort((a, b) => a - b)
  const q1 = quantile(s, 0.25)
  const q3 = quantile(s, 0.75)
  const iqr = q3 - q1
  const inside = s.filter((v) => v >= q1 - 1.5 * iqr && v <= q3 + 1.5 * iqr)
  return {
    low: inside[0],
    q1,
    median: quantile(s, 0.5),
    q3,
    high: inside[inside.length - 1],
    outliers: s.filter((v) => v < q1 - 1.5 * iqr || v > q3 + 1.5 * iqr),
  }
}

/** Rolling beta and correlation of r on rb over `window` observations (null until the window is full). */
export function rollingBetaCorr(r: number[], rb: number[], window: number): { beta: (number | null)[]; corr: (number | null)[] } {
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0
  const beta: (number | null)[] = []
  const corr: (number | null)[] = []
  for (let i = 0; i < r.length; i++) {
    sx += rb[i]; sy += r[i]; sxx += rb[i] ** 2; syy += r[i] ** 2; sxy += rb[i] * r[i]
    if (i >= window) {
      const j = i - window
      sx -= rb[j]; sy -= r[j]; sxx -= rb[j] ** 2; syy -= r[j] ** 2; sxy -= rb[j] * r[j]
    }
    if (i < window - 1) { beta.push(null); corr.push(null); continue }
    const n = window
    const cov = sxy - (sx * sy) / n
    const vx = sxx - (sx * sx) / n
    const vy = syy - (sy * sy) / n
    beta.push(vx > 0 ? cov / vx : null)
    corr.push(vx > 0 && vy > 0 ? cov / Math.sqrt(vx * vy) : null)
  }
  return { beta, corr }
}

/** Sample skewness and excess kurtosis. */
export function moments(x: number[]): { mean: number; std: number; skew: number; kurt: number } {
  const n = x.length
  const m = mean(x)
  const s = std(x)
  let m3 = 0, m4 = 0
  for (const v of x) { const d = (v - m) / s; m3 += d ** 3; m4 += d ** 4 }
  return { mean: m, std: s, skew: m3 / n, kurt: m4 / n - 3 }
}

/** Gaussian kernel density on a grid, Silverman bandwidth. */
export function kde(x: number[], grid: number[]): number[] {
  const n = x.length
  const s = [...x].sort((a, b) => a - b)
  const iqr = quantile(s, 0.75) - quantile(s, 0.25)
  const h = 0.9 * Math.min(std(x), iqr / 1.34 || std(x)) * n ** -0.2
  const c = 1 / (n * h * Math.sqrt(2 * Math.PI))
  return grid.map((g) => {
    let acc = 0
    for (const v of x) acc += Math.exp(-0.5 * ((g - v) / h) ** 2)
    return acc * c
  })
}
