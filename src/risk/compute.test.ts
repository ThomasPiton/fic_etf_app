import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { parseCsv } from '../lib/csv'
import { buildUniverse, type UniverseMeta } from '../benchmark/compute'
import { buildRiskData, hedgeBacktest, panel, riskRow, type RiskMeta } from './compute'

const file = (f: string) => readFileSync(new URL(`../../public/data/${f}`, import.meta.url), 'utf8')
const u = buildUniverse(parseCsv(file('universe_prices.csv')), JSON.parse(file('universe.json')) as UniverseMeta)
const rd = buildRiskData(u, parseCsv(file('rates.csv')), parseCsv(file('spreads.csv')), JSON.parse(file('risk.json')) as RiskMeta)
const tickers = u.tickers
const p = panel(rd, tickers, { from: '2019-01-01', to: '2099-01-01' }, 'weekly', 'DGS10')
const rows = Object.fromEntries(tickers.map((t, k) => [t, riskRow(rd, p, k, 'weekly', 52)!]))

test('empirical 10y-equivalent durations are ordered SHY < IEF < TLT', () => {
  expect(rows.SHY.duration).toBeLessThan(rows.IEF.duration)
  expect(rows.IEF.duration).toBeLessThan(rows.TLT.duration)
  expect(rows.IEF.duration).toBeGreaterThan(5)
  expect(rows.IEF.duration).toBeLessThan(9)
})

test('credit ETFs load on their spread', () => {
  expect(rows.HYG.spreadDuration!).toBeGreaterThan(1)
  expect(rows.LQD.spreadDuration!).toBeGreaterThan(3)
})

test('mortgages show negative convexity: duration extends as yields rise', () => {
  expect(rows.MBB.driftSlope!).toBeGreaterThan(0.5)
  expect(rows.MBB.convexityDrift!).toBeLessThan(0)
  expect(rows.TLT.convexityDrift!).toBeGreaterThan(100)
})

test('hedging TLT with IEF removes most of the variance; HYG keeps its credit risk', () => {
  const k = (t: string) => tickers.indexOf(t)
  const tlt = hedgeBacktest(p, k('TLT'), k('IEF'), rows.TLT.duration, rows.IEF.duration, 52, 'weekly')!
  expect(tlt.minVar.effectiveness).toBeGreaterThan(0.7)
  expect(tlt.rolling.effectiveness).toBeGreaterThan(0.6)
  const hyg = hedgeBacktest(p, k('HYG'), k('IEF'), rows.HYG.duration, rows.IEF.duration, 52, 'weekly')!
  expect(hyg.minVar.effectiveness).toBeLessThan(0.3)
})
