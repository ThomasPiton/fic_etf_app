import { expect, test } from 'vitest'
import { rollingOls } from './ols'

test('recovers known coefficients of a noiseless linear model', () => {
  const n = 200
  const x1 = Array.from({ length: n }, (_, i) => Math.sin(i))
  const x2 = Array.from({ length: n }, (_, i) => Math.cos(i * 0.7))
  const y = x1.map((v, i) => 0.001 - 8 * v - 3 * x2[i])
  const out = rollingOls(y, [x1, x2], 60)
  expect(out[58]).toBeNull()
  for (const i of [59, 120, 199]) {
    const [a, b1, b2] = out[i]!
    expect(a).toBeCloseTo(0.001, 8)
    expect(b1).toBeCloseTo(-8, 8)
    expect(b2).toBeCloseTo(-3, 8)
  }
})

test('tracks a coefficient that changes over time', () => {
  const n = 120
  const x = Array.from({ length: n }, (_, i) => Math.sin(i * 1.3))
  const y = x.map((v, i) => (i < 60 ? -5 : -10) * v)
  const out = rollingOls(y, [x], 30)
  expect(out[50]![1]).toBeCloseTo(-5, 8)
  expect(out[110]![1]).toBeCloseTo(-10, 8)
})
