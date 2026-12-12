import { describe, expect, test } from 'vitest'
import { carryCushionBp, cumulative, dv01, hedged, lag, ols, priceChange, scenarioReturn } from './risk'

describe('ols', () => {
  test('recovers exact coefficients', () => {
    const x1 = [1, 2, 3, 4, 5, 6, 7]
    const x2 = [2, -1, 0, 3, 1, -2, 4]
    const y = x1.map((v, i) => 0.5 + 2 * v - 3 * x2[i])
    const f = ols(y, [x1, x2])!
    expect(f.coef[0]).toBeCloseTo(0.5, 10)
    expect(f.coef[1]).toBeCloseTo(2, 10)
    expect(f.coef[2]).toBeCloseTo(-3, 10)
    expect(f.r2).toBeCloseTo(1, 10)
  })
  test('standard error of a simple regression matches the textbook formula', () => {
    const x = [1, 2, 3, 4, 5]
    const y = [1.1, 1.9, 3.2, 3.8, 5.1]
    const f = ols(y, [x])!
    const res = y.map((v, i) => v - f.coef[0] - f.coef[1] * x[i])
    const s2 = res.reduce((s, e) => s + e * e, 0) / 3
    expect(f.se[1]).toBeCloseTo(Math.sqrt(s2 / 10), 10) // Σ(x - x̄)² = 10
  })
  test('null when singular or too short', () => {
    expect(ols([1, 2, 3], [[1, 1, 1]])).toBeNull()
    expect(ols([1, 2], [[1, 2]])).toBeNull()
  })
  test('quadratic term recovers convexity', () => {
    const dy = [-0.01, -0.005, -0.002, 0, 0.002, 0.005, 0.01, 0.015]
    const r = dy.map((d) => priceChange(16, 300, d))
    const f = ols(r, [dy, dy.map((d) => 0.5 * d * d)])!
    expect(-f.coef[1]).toBeCloseTo(16, 8)
    expect(f.coef[2]).toBeCloseTo(300, 6)
  })
})

test('scenario adds rates, spread and carry', () => {
  const p = { duration: 8, convexity: 100, spreadDuration: 8, carry: 0.05 }
  expect(scenarioReturn(p, 100, 50, 1)).toBeCloseTo(-0.08 + 0.5 * 100 * 1e-4 - 0.04 + 0.05, 12)
})

test('dv01 and carry cushion', () => {
  expect(dv01(16, 1_000_000)).toBeCloseTo(1600, 9)
  expect(carryCushionBp(4.8, 16)).toBeCloseTo(30, 12)
})

test('hedged with a rolling ratio skips missing periods', () => {
  const h = hedged([0.01, 0.02, 0.03], [0.01, 0.01, 0.01], [null, 2, 1])
  expect(h.idx).toEqual([1, 2])
  expect(h.returns[0]).toBeCloseTo(0, 12)
  expect(h.returns[1]).toBeCloseTo(0.02, 12)
})

test('lag and cumulative', () => {
  expect(lag([1, 2, 3])).toEqual([null, 1, 2])
  const c = cumulative([0.1, -0.1])
  expect(c[1]).toBeCloseTo(1.1 * 0.9 - 1, 12)
})
