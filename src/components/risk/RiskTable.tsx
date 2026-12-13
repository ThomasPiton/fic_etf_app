import { useState } from 'react'
import type { RiskRow } from '../../risk/compute'

type Key = keyof RiskRow
const num = (v: number | null, d = 2) => (v != null && Number.isFinite(v) ? v.toFixed(d) : '–')
const pct = (v: number | null, d = 1) => (v != null && Number.isFinite(v) ? `${(v * 100).toFixed(d)}%` : '–')
const tag = (t: number | null) => (t != null && Math.abs(t) < 2 ? ' ·' : '')

const COLUMNS: { key: Key; label: string; title: string; fmt: (r: RiskRow) => string; weak?: (r: RiskRow) => boolean }[] = [
  { key: 'duration', label: 'Duration', title: 'Empirical rate duration: −b1 in r = a + b1·Δy + b2·½Δy² (+ b3·Δspread). Years, against the chosen Treasury tenor.', fmt: (r) => num(r.duration) },
  { key: 'holdingsDuration', label: 'Fund dur.', title: 'Effective duration published by the issuer (iShares holdings file).', fmt: (r) => num(r.holdingsDuration) },
  { key: 'dv01', label: 'DV01 / $1m', title: 'Dollar gain for a 1bp fall in yield, per $1m held = duration × $100.', fmt: (r) => `$${r.dv01.toFixed(0)}` },
  { key: 'convexityDrift', label: 'Convexity', title: 'Convexity implied by how the rolling duration moves with the yield level: C = D² − dD/dy. Negative = duration extends as yields rise (mortgages, callable high yield).', fmt: (r) => num(r.convexityDrift, 0) },
  { key: 'driftSlope', label: 'ΔD per +1%', title: 'Change in rolling duration (years) when the yield level is 1% higher, from the scatter below. R² in tooltip.', fmt: (r) => num(r.driftSlope, 2) },
  { key: 'convexity', label: 'Convexity (regr.)', title: 'b2 of the ½Δy² term. Usually not significant on weekly data (· = |t| < 2).', fmt: (r) => num(r.convexity, 0) + tag(r.convexityT), weak: (r) => Math.abs(r.convexityT) < 2 },
  { key: 'spreadDuration', label: 'Spread dur.', title: 'Empirical spread duration: −b3, against the ICE BofA index OAS (IG for IG corporates, HY for high yield and EM). Proxy before Dec 2023.', fmt: (r) => num(r.spreadDuration) + tag(r.spreadDurationT) },
  { key: 'dts', label: 'DTS', title: 'Duration times spread = spread duration × OAS (%). Loss in % for a 10% relative widening = DTS × 0.1.', fmt: (r) => num(r.dts) },
  { key: 'ttmYield', label: 'TTM yield', title: 'Trailing 12-month distributions / price.', fmt: (r) => `${r.ttmYield.toFixed(2)}%` },
  { key: 'cushionBp', label: 'Carry cushion', title: 'Yield rise over 12 months that the carry absorbs before the ETF loses money: TTM yield / duration.', fmt: (r) => `${r.cushionBp.toFixed(0)}bp` },
  { key: 'slopeDuration', label: 'Steepener 10bp', title: 'Price change for a 10bp 2s10s steepening with the chosen tenor unchanged (i.e. the 2y falls): −slope beta × 0.001.', fmt: (r) => `${(-r.slopeDuration * 10).toFixed(0)}bp`, weak: (r) => Math.abs(r.slopeT) < 2 },
  { key: 'r2', label: 'R²', title: 'Share of return variance explained by rates (and spread).', fmt: (r) => pct(r.r2, 0) },
  { key: 'annReturn', label: 'Ann. return', title: 'Annualised total return over the period.', fmt: (r) => pct(r.annReturn) },
  { key: 'returnPerVol', label: 'Return / vol', title: 'Annualised return / annualised volatility.', fmt: (r) => num(r.returnPerVol) },
  { key: 'returnPerDuration', label: 'Return / dur.', title: 'Annualised return per year of duration (bp). Rewards carry, penalises rate risk.', fmt: (r) => `${(r.returnPerDuration * 1e4).toFixed(0)}bp` },
]

export function RiskTable({ rows, colorOf, tenorLabel }: { rows: RiskRow[]; colorOf: (t: string) => string; tenorLabel: string }) {
  const [sort, setSort] = useState<{ key: Key; desc: boolean }>({ key: 'duration', desc: true })
  const sorted = [...rows].sort((a, b) => {
    const va = a[sort.key] as number | null, vb = b[sort.key] as number | null
    const x = (va != null && Number.isFinite(va) ? va : -Infinity) - (vb != null && Number.isFinite(vb) ? vb : -Infinity)
    return sort.desc ? -x : x
  })
  return (
    <div className="table-scroll">
      <table className="data stats">
        <thead>
          <tr>
            <th>ETF</th>
            {COLUMNS.map((c) => (
              <th key={c.key} title={c.title} className="sortable" onClick={() => setSort((s) => ({ key: c.key, desc: s.key === c.key ? !s.desc : true }))}>
                {c.label}{sort.key === c.key ? (sort.desc ? ' ▼' : ' ▲') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.ticker}>
              <td><i className="swatch" style={{ background: colorOf(r.ticker) }} />{r.ticker}</td>
              {COLUMNS.map((c) => (
                <td key={c.key} className={c.weak?.(r) ? 'weak' : undefined} title={c.key === 'driftSlope' && r.driftR2 != null ? `R² ${(r.driftR2 * 100).toFixed(0)}%` : undefined}>{c.fmt(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        Durations are {tenorLabel}-equivalent: the sensitivity to a move in the {tenorLabel} Treasury yield, which is what a hedge with {tenorLabel} futures would neutralise.
        Hover a header for the definition. Grey values are not statistically significant (|t| &lt; 2). Spread durations are only reliable from Dec 2023 (true ICE OAS): before that the Moody's proxy moves too little and inflates them, e.g. LQD ≈ 17 since 2019 vs ≈ 8 since Dec 2023. Yields and fund durations are frozen snapshots; everything else is recomputed on the selected period.
      </p>
    </div>
  )
}
