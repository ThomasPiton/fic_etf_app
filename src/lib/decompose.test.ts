import { expect, test } from 'vitest'
import { decompose } from './decompose'

const flat = (y: number) => [y, y, y, y, y, y]

test('components sum exactly to the total return', () => {
  const d = decompose({
    dates: ['2020-03-18', '2020-03-19', '2020-03-20', '2020-03-23'],
    prices: [100, 97, 98.5, 105],
    curve: [flat(1), flat(1.1), flat(0.9), flat(0.8)],
    oas: [3, 3.5, 3.7, 3.2],
    duration: 8,
    spreadDuration: 8,
  })
  d.total.forEach((t, i) => expect(Math.abs(d.carry[i] + d.rates[i] + d.spread[i] + d.residual[i] - t)).toBeLessThan(1e-10))
})

test('rates, spread and carry effects follow the formula', () => {
  const d = decompose({
    dates: ['2020-01-03', '2020-01-06'], // Friday to Monday: 3 calendar days
    prices: [100, 100],
    curve: [flat(2), flat(2.1)],
    oas: [1, 0.9],
    duration: 10,
    spreadDuration: 5,
  })
  expect(d.rates[0]).toBeCloseTo(-10 * 0.001, 12)
  expect(d.spread[0]).toBeCloseTo(5 * 0.001, 12)
  expect(d.carry[0]).toBeCloseTo((0.03 * 3) / 365, 12)
})

test('Treasury ETF without OAS has no spread effect', () => {
  const d = decompose({ dates: ['2020-01-02', '2020-01-03'], prices: [100, 101], curve: [flat(2), flat(1.9)], duration: 16, spreadDuration: 0 })
  expect(d.spread[0] === 0).toBe(true)
})
