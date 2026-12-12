import { expect, test } from 'vitest'
import { interpolate } from './curve'

const T = [2, 5, 7, 10, 20, 30]
const Y = [4, 4.2, 4.3, 4.5, 4.9, 5]

test('returns node values exactly', () => expect(interpolate(T, Y, 10)).toBe(4.5))
test('interpolates linearly between nodes', () => expect(interpolate(T, Y, 8.5)).toBeCloseTo(4.4, 12))
test('extrapolates flat outside the range', () => {
  expect(interpolate(T, Y, 1)).toBe(4)
  expect(interpolate(T, Y, 40)).toBe(5)
})
