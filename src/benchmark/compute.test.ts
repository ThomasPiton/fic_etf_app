import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { parseCsv } from '../lib/csv'
import { buildUniverse, calendar, correlationMatrix, statsRow } from './compute'

const read = (f: string) => readFileSync(new URL(`../../public/data/${f}`, import.meta.url), 'utf8')
const u = buildUniverse(parseCsv(read('universe_prices.csv')), JSON.parse(read('universe.json')))
const all = { from: '2007-01-01', to: '2026-12-31' }

test('2008 sanity check: Treasuries up, high yield down', () => {
  const y2008 = (t: string) => calendar(u, t, all).find((r) => r.year === 2008)!.value
  expect(y2008('TLT')).toBeGreaterThan(0)
  expect(y2008('HYG')).toBeLessThan(0)
})

test('benchmark against itself: beta 1, tracking error 0', () => {
  const s = statsRow(u, 'AGG', 'AGG', all, 'monthly')!
  expect(s.beta).toBeCloseTo(1, 10)
  expect(s.te).toBeCloseTo(0, 12)
  expect(s.corr).toBeCloseTo(1, 10)
})

test('every ETF has data and the correlation matrix is symmetric', () => {
  const t = ['LQD', 'HYG', 'TLT', 'VCIT']
  const m = correlationMatrix(u, t, all, 'weekly')
  m.forEach((row, i) => row.forEach((v, j) => expect(v).toBeCloseTo(m[j][i] as number, 12)))
  expect(u.firstDate.VCIT).toBe('2009-11-23')
})
