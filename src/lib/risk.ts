/** Rates and credit risk measures for bond ETFs: OLS with standard errors, scenarios, hedges. */

export interface OlsFit {
  /** [intercept, b1, b2, ...] */
  coef: number[]
  /** standard errors, same order */
  se: number[]
  r2: number
  n: number
  /** residual standard deviation */
  residStd: number
}

function invert(A: number[][]): number[][] | null {
  const n = A.length
  const M = A.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    if (Math.abs(M[p][c]) < 1e-18) return null
    ;[M[c], M[p]] = [M[p], M[c]]
    const piv = M[c][c]
    for (let k = 0; k < 2 * n; k++) M[c][k] /= piv
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = M[r][c]
      if (f !== 0) for (let k = 0; k < 2 * n; k++) M[r][k] -= f * M[c][k]
    }
  }
  return M.map((row) => row.slice(n))
}

/** OLS with intercept y = a + Σ b_k·x_k, with classical standard errors. Null when singular or too short. */
export function ols(y: number[], regressors: number[][]): OlsFit | null {
  const n = y.length
  const k = regressors.length + 1
  if (n <= k || regressors.some((x) => x.length !== n)) return null
  const XtX = Array.from({ length: k }, () => new Array<number>(k).fill(0))
  const Xty = new Array<number>(k).fill(0)
  for (let i = 0; i < n; i++) {
    const r = [1, ...regressors.map((x) => x[i])]
    for (let a = 0; a < k; a++) {
      Xty[a] += r[a] * y[i]
      for (let b = 0; b < k; b++) XtX[a][b] += r[a] * r[b]
    }
  }
  const inv = invert(XtX)
  if (!inv) return null
  const coef = inv.map((row) => row.reduce((s, v, j) => s + v * Xty[j], 0))
  const my = y.reduce((s, v) => s + v, 0) / n
  let sse = 0, sst = 0
  for (let i = 0; i < n; i++) {
    const fit = coef[0] + regressors.reduce((s, x, j) => s + coef[j + 1] * x[i], 0)
    sse += (y[i] - fit) ** 2
    sst += (y[i] - my) ** 2
  }
  const s2 = sse / (n - k)
  return { coef, se: inv.map((row, j) => Math.sqrt(Math.max(0, s2 * row[j]))), r2: sst > 0 ? 1 - sse / sst : NaN, n, residStd: Math.sqrt(s2) }
}

/** Price change (decimal) from a parallel yield move dy (decimal), duration D and convexity C. */
export function priceChange(D: number, C: number, dy: number): number {
  return -D * dy + 0.5 * C * dy * dy
}

export interface ScenarioInput {
  duration: number
  convexity: number
  spreadDuration: number
  /** annual yield in decimal (e.g. 0.048) */
  carry: number
}

/** Total return (decimal) of a scenario: rate move and spread move in bp, horizon in years. */
export function scenarioReturn(p: ScenarioInput, dyBp: number, dsBp: number, horizonYears: number): number {
  return priceChange(p.duration, p.convexity, dyBp / 1e4) - p.spreadDuration * (dsBp / 1e4) + p.carry * horizonYears
}

/** DV01 in $ for a notional in $: value change for a 1bp fall in yield. */
export const dv01 = (duration: number, notional: number) => duration * notional * 1e-4

/** Yield rise (bp) over one year that the carry absorbs: breakeven = yield / duration. */
export const carryCushionBp = (yieldPct: number, duration: number) => (duration > 0 ? (yieldPct * 100) / duration : NaN)

/**
 * Hedged return series: r - h·rh. `ratio` is a constant or a per-period ratio
 * (null periods are dropped, so the backtest only starts once the rolling ratio exists).
 */
export function hedged(r: number[], rh: number[], ratio: number | (number | null)[]): { idx: number[]; returns: number[] } {
  const idx: number[] = []
  const returns: number[] = []
  for (let i = 0; i < r.length; i++) {
    const h = typeof ratio === 'number' ? ratio : ratio[i]
    if (h == null) continue
    idx.push(i)
    returns.push(r[i] - h * rh[i])
  }
  return { idx, returns }
}

/** Shift a series forward by one period, so that the value used at t is known at t-1 (no look-ahead). */
export const lag = <T>(x: (T | null)[]): (T | null)[] => [null, ...x.slice(0, -1)]

/** Cumulative compounded return path starting at 0. */
export function cumulative(returns: number[]): number[] {
  let v = 1
  return returns.map((r) => (v *= 1 + r) - 1)
}
