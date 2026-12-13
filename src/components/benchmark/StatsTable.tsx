import { useMemo, useState } from 'react'
import { statsRow, type Range, type StatsRow, type Universe } from '../../benchmark/compute'
import type { Frequency } from '../../lib/stats'

type Key = keyof StatsRow
const pct = (v: number, d = 1) => (Number.isFinite(v) ? `${(v * 100).toFixed(d)}%` : 'n/a')
const num = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : 'n/a')

const COLUMNS: { key: Key; label: string; title: string; fmt: (r: StatsRow) => string }[] = [
  { key: 'annReturn', label: 'Ann. return', title: 'Annualised total return', fmt: (r) => pct(r.annReturn) },
  { key: 'vol', label: 'Volatility', title: 'Annualised standard deviation of returns', fmt: (r) => pct(r.vol) },
  { key: 'sharpe', label: 'Sharpe', title: 'Excess return over BIL (T-bills) / volatility', fmt: (r) => num(r.sharpe) },
  { key: 'beta', label: 'Beta', title: 'OLS beta vs benchmark', fmt: (r) => num(r.beta) },
  { key: 'alpha', label: 'Alpha', title: 'Annualised OLS intercept', fmt: (r) => pct(r.alpha) },
  { key: 'corr', label: 'Corr.', title: 'Correlation with benchmark', fmt: (r) => pct(r.corr, 0) },
  { key: 'te', label: 'Tracking err.', title: 'Annualised std of return difference', fmt: (r) => pct(r.te) },
  { key: 'ir', label: 'Info ratio', title: '(Ann. return − benchmark ann. return) / tracking error', fmt: (r) => num(r.ir) },
  { key: 'mdd', label: 'Max DD', title: 'Maximum drawdown (daily prices)', fmt: (r) => pct(r.mdd) },
  { key: 'up', label: 'Up capture', title: 'Mean return when benchmark is up / benchmark mean', fmt: (r) => pct(r.up, 0) },
  { key: 'down', label: 'Down capture', title: 'Mean return when benchmark is down / benchmark mean', fmt: (r) => pct(r.down, 0) },
]

export function StatsTable({ u, bench, selection, colorOf, range, freq }: {
  u: Universe; bench: string; selection: string[]; colorOf: (t: string) => string; range: Range; freq: Frequency
}) {
  const [sort, setSort] = useState<{ key: Key; desc: boolean }>({ key: 'annReturn', desc: true })
  const rows = useMemo(() => [...selection, bench].map((t) => ({ t, row: statsRow(u, t, bench, range, freq) })), [u, bench, selection, range, freq])
  const sorted = [...rows].sort((a, b) => {
    const va = a.row?.[sort.key] as number, vb = b.row?.[sort.key] as number
    const x = (Number.isFinite(va) ? va : -Infinity) - (Number.isFinite(vb) ? vb : -Infinity)
    return sort.desc ? -x : x
  })
  return (
    <div className="table-scroll">
      <table className="data stats">
        <thead>
          <tr>
            <th>ETF</th>
            <th>From</th>
            {COLUMNS.map((c) => (
              <th key={c.key} title={c.title} className="sortable" onClick={() => setSort((s) => ({ key: c.key, desc: s.key === c.key ? !s.desc : true }))}>
                {c.label}{sort.key === c.key ? (sort.desc ? ' ▼' : ' ▲') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map(({ t, row }) => (
            <tr key={t} className={t === bench ? 'bench' : ''}>
              <td><i className="swatch" style={{ background: t === bench ? '#191919' : colorOf(t) }} />{t}{t === bench ? ' (bench)' : ''}</td>
              <td>{row?.start ?? ''}</td>
              {COLUMNS.map((c) => <td key={c.key} title={c.key === 'mdd' && row ? `Trough on ${row.mddTrough}` : undefined}>{row ? c.fmt(row) : 'n/a'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Statistics on {freq} returns over common dates with the benchmark. Risk-free rate: BIL (SPDR 1-3 Month T-Bill ETF), available from 30 May 2007.</p>
    </div>
  )
}
