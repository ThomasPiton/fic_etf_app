import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { alignTables, parseCsv } from './csv'
import { CURVE_SERIES, decompose } from './decompose'

const load = (f: string) => parseCsv(readFileSync(new URL(`../../public/data/${f}`, import.meta.url), 'utf8'))
const corr = (a: number[], b: number[]) => {
  const m = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length
  const ma = m(a), mb = m(b)
  let sab = 0, saa = 0, sbb = 0
  a.forEach((v, i) => { sab += (v - ma) * (b[i] - mb); saa += (v - ma) ** 2; sbb += (b[i] - mb) ** 2 })
  return sab / Math.sqrt(saa * sbb)
}

test.each([['TLT', 16.0], ['IEF', 7.1]])('%s: rates effect explains daily returns (corr > 0.9)', (etf, duration) => {
  const data = alignTables([load('prices.csv'), load('rates.csv')], [etf, ...CURVE_SERIES])
  const d = decompose({
    dates: data.dates,
    prices: data.cols[etf],
    curve: data.dates.map((_, i) => CURVE_SERIES.map((s) => data.cols[s][i])),
    duration,
    spreadDuration: 0,
  })
  const c = corr(d.total, d.rates)
  console.log(etf, 'corr', c.toFixed(3), 'days', d.total.length)
  expect(c).toBeGreaterThan(0.9)
})
