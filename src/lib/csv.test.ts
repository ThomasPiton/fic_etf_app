import { describe, expect, test } from 'vitest'
import { alignTables, parseCsv } from './csv'

describe('parseCsv', () => {
  test('parses numbers and turns empty cells and "." into null', () => {
    const t = parseCsv('date,A,B\n2020-01-02,1.5,.\n2020-01-03,,2\n')
    expect(t.dates).toEqual(['2020-01-02', '2020-01-03'])
    expect(t.cols.A).toEqual([1.5, null])
    expect(t.cols.B).toEqual([null, 2])
  })
  test('rejects invalid dates', () => {
    expect(() => parseCsv('date,A\nfoo,1')).toThrow(/Invalid date/)
  })
})

describe('alignTables', () => {
  test('keeps only dates where every column is present (holiday on one series)', () => {
    const prices = parseCsv('date,LQD\n2020-01-02,100\n2020-01-03,101\n2020-01-06,102')
    const rates = parseCsv('date,DGS10\n2020-01-02,1.8\n2020-01-06,1.9\n2020-01-07,2.0')
    const out = alignTables([prices, rates], ['LQD', 'DGS10'])
    expect(out.dates).toEqual(['2020-01-02', '2020-01-06'])
    expect(out.cols.LQD).toEqual([100, 102])
    expect(out.cols.DGS10).toEqual([1.8, 1.9])
  })
  test('drops dates with a missing value', () => {
    const t = parseCsv('date,A,B\n2020-01-02,1,.\n2020-01-03,2,3')
    expect(alignTables([t], ['A', 'B']).dates).toEqual(['2020-01-03'])
  })
})
