import { describe, expect, test } from 'vitest'
import { annualizedReturn, kde, moments, boxStats, calendarReturns, capture, maxDrawdown, periodEnds, regress, rollingBetaCorr, simpleReturns, std } from './stats'

describe('periodEnds', () => {
  const dates = ['2020-01-30', '2020-01-31', '2020-02-03', '2020-02-07', '2020-02-10', '2020-02-28', '2020-03-02']
  test('monthly keeps the last date of each month', () => expect(periodEnds(dates, 'monthly')).toEqual([1, 5, 6]))
  test('weekly keeps the last date of each ISO week', () => expect(periodEnds(dates, 'weekly')).toEqual([1, 3, 4, 5, 6]))
  test('weekly handles the year boundary (ISO week 1 of 2021 starts 4 Jan)', () => {
    expect(periodEnds(['2020-12-31', '2021-01-01', '2021-01-04'], 'weekly')).toEqual([1, 2])
  })
})

test('annualized return over exactly one year', () => {
  expect(annualizedReturn(100, 110, '2019-01-01', '2020-01-01')).toBeCloseTo(1.1 ** (365.25 / 365) - 1, 12)
})

test('regression of a series on itself: beta 1, alpha 0, corr 1', () => {
  const x = [0.01, -0.02, 0.005, 0.03, -0.01]
  const r = regress(x, x)
  expect(r.beta).toBeCloseTo(1, 12)
  expect(r.alpha).toBeCloseTo(0, 12)
  expect(r.corr).toBeCloseTo(1, 12)
  expect(std(x.map((v, i) => v - x[i]))).toBe(0) // tracking error 0
})

test('regression recovers a known beta', () => {
  const x = [0.01, -0.02, 0.005, 0.03, -0.01]
  const r = regress(x.map((v) => 0.001 + 2 * v), x)
  expect(r.beta).toBeCloseTo(2, 12)
  expect(r.alpha).toBeCloseTo(0.001, 12)
})

test('max drawdown finds peak and trough', () => {
  const dd = maxDrawdown([100, 120, 90, 110, 60, 130], ['a', 'b', 'c', 'd', 'e', 'f'])
  expect(dd.value).toBeCloseTo(-0.5, 12)
  expect(dd.peak).toBe('b')
  expect(dd.trough).toBe('e')
})

test('capture ratios', () => {
  const rb = [0.02, -0.01, 0.04, -0.03]
  const r = rb.map((v) => (v > 0 ? 0.5 * v : 2 * v))
  const c = capture(r, rb)
  expect(c.up).toBeCloseTo(0.5, 12)
  expect(c.down).toBeCloseTo(2, 12)
})

test('calendar returns chain year-end closes', () => {
  const out = calendarReturns(['2019-01-02', '2019-12-31', '2020-06-30', '2020-12-31', '2021-03-01'], [100, 110, 105, 121, 133.1])
  expect(out.map((y) => y.year)).toEqual([2019, 2020, 2021])
  expect(out[0].value).toBeCloseTo(0.1, 12)
  expect(out[1].value).toBeCloseTo(0.1, 12)
  expect(out[2].value).toBeCloseTo(0.1, 12)
  expect(out.map((y) => y.partial)).toEqual([false, false, true])
})

test('box stats with Tukey whiskers', () => {
  const b = boxStats([1, 2, 3, 4, 5, 6, 7, 8, 100])
  expect(b.median).toBe(5)
  expect(b.q1).toBe(3)
  expect(b.q3).toBe(7)
  expect(b.high).toBe(8)
  expect(b.outliers).toEqual([100])
})

test('rolling beta and correlation', () => {
  const rb = Array.from({ length: 50 }, (_, i) => Math.sin(i))
  const r = rb.map((v) => 1.5 * v)
  const { beta, corr } = rollingBetaCorr(r, rb, 20)
  expect(beta[18]).toBeNull()
  expect(beta[49]).toBeCloseTo(1.5, 10)
  expect(corr[49]).toBeCloseTo(1, 10)
})

test('simple returns', () => expect(simpleReturns([100, 110, 99])).toEqual([0.10000000000000009, -0.09999999999999998]))

test('kde integrates to about 1 and moments of a symmetric sample', () => {
  const x = Array.from({ length: 400 }, (_, i) => Math.sin(i * 12.9898) * 0.01)
  const grid = Array.from({ length: 401 }, (_, i) => -0.03 + i * 0.00015)
  const area = kde(x, grid).reduce((s, v) => s + v * 0.00015, 0)
  expect(area).toBeGreaterThan(0.98)
  expect(area).toBeLessThan(1.02)
  const m = moments([-2, -1, 0, 1, 2])
  expect(m.skew).toBeCloseTo(0, 12)
})
