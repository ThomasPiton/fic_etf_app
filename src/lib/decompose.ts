import { interpolate } from './curve'

export const CURVE_TENORS = [2, 5, 7, 10, 20, 30]
export const CURVE_SERIES = ['DGS2', 'DGS5', 'DGS7', 'DGS10', 'DGS20', 'DGS30']

export interface DecompositionInput {
  dates: string[]
  prices: number[]
  /** curve[i] = Treasury yields in % for CURVE_TENORS on dates[i] */
  curve: number[][]
  /** OAS in % (omit for Treasury ETFs) */
  oas?: number[]
  duration: number
  spreadDuration: number
}

export interface Decomposition {
  dates: string[]
  total: number[]
  carry: number[]
  rates: number[]
  spread: number[]
  residual: number[]
  /** daily change in the matched-maturity Treasury yield, decimal */
  dYield: number[]
  /** daily change in OAS, decimal (zeros for Treasury ETFs) */
  dOas: number[]
}

const MS_PER_DAY = 86_400_000
const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / MS_PER_DAY

/**
 * r_t = carry_t − D·Δy_t − SD·ΔOAS_t + residual_t, starting at the second date.
 * carry_t = (y_{t−1} + OAS_{t−1}) × calendar days / 365.
 */
export function decompose(input: DecompositionInput): Decomposition {
  const { dates, prices, curve, oas, duration, spreadDuration } = input
  const n = dates.length
  if (prices.length !== n || curve.length !== n || (oas && oas.length !== n)) throw new Error('input arrays must have the same length')
  const y = curve.map((c) => interpolate(CURVE_TENORS, c, duration) / 100)
  const s = oas ? oas.map((v) => v / 100) : new Array<number>(n).fill(0)
  const out: Decomposition = { dates: [], total: [], carry: [], rates: [], spread: [], residual: [], dYield: [], dOas: [] }
  for (let i = 1; i < n; i++) {
    const total = prices[i] / prices[i - 1] - 1
    const carry = ((y[i - 1] + s[i - 1]) * daysBetween(dates[i - 1], dates[i])) / 365
    const dY = y[i] - y[i - 1]
    const dS = s[i] - s[i - 1]
    const rates = -duration * dY
    const spread = -spreadDuration * dS
    out.dates.push(dates[i])
    out.total.push(total)
    out.carry.push(carry)
    out.rates.push(rates)
    out.spread.push(spread)
    out.residual.push(total - carry - rates - spread)
    out.dYield.push(dY)
    out.dOas.push(dS)
  }
  return out
}

/** Compounded cumulative return of a daily series, e.g. for cumulative contribution charts (additive approximation). */
export function cumulativeSum(values: number[]): number[] {
  let acc = 0
  return values.map((v) => (acc += v))
}
