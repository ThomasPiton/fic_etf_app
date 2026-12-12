import HighchartsReact from '../HighchartsReact'
import { useMemo, useState } from 'react'
import { COMPONENT_COLORS, COMPONENT_LABELS, Highcharts, type Component } from '../chartTheme'
import type { Decomposition } from '../lib/decompose'
import { toMs } from '../model'

export interface MarketEvent {
  date: string
  label: string
}

const STACK: Component[] = ['rates', 'spread', 'carry', 'residual']
const pct = (v: number) => `${(v * 100).toFixed(2)}%`

/** Daily stacked contributions over a window, with total return markers, event lines and a table view. */
export function DailyChart({ d, etf, from, to, title, events, hasSpread }: {
  d: Decomposition
  etf: string
  from: string
  to: string
  title: string
  events: MarketEvent[]
  hasSpread: boolean
}) {
  const [showTable, setShowTable] = useState(false)
  const idx = useMemo(() => d.dates.flatMap((date, i) => (date >= from && date <= to ? [i] : [])), [d, from, to])
  const comps = STACK.filter((c) => c !== 'spread' || hasSpread)

  const options = useMemo<Highcharts.Options>(() => ({
    title: { text: `${etf}: ${title}`, align: 'left' },
    subtitle: { text: 'Daily contributions in % (bars stack to the total return dot)', align: 'left' },
    chart: { type: 'column', height: 440 },
    xAxis: {
      type: 'datetime',
      plotLines: events.map((e) => ({
        value: toMs(e.date),
        color: '#8c959f',
        dashStyle: 'Dash' as const,
        width: 1,
        zIndex: 3,
        label: { text: e.label, rotation: 0, y: 14, style: { color: '#191919', fontSize: '11px' } },
      })),
    },
    yAxis: { title: { text: '%' }, labels: { format: '{value:.1f}%' }, plotLines: [{ value: 0, color: '#b0b7bf', width: 1 }] },
    tooltip: { shared: true, valueDecimals: 2, valueSuffix: '%', xDateFormat: '%a %e %b %Y' },
    plotOptions: { column: { stacking: 'normal', borderWidth: 1, borderColor: '#ffffff', borderRadius: 2, groupPadding: 0.08, pointPadding: 0 } },
    series: [
      ...comps.map((c) => ({
        type: 'column' as const,
        name: COMPONENT_LABELS[c],
        color: COMPONENT_COLORS[c],
        data: idx.map((i) => [toMs(d.dates[i]), d[c][i] * 100]),
      })),
      {
        type: 'scatter' as const,
        name: COMPONENT_LABELS.total,
        color: COMPONENT_COLORS.total,
        marker: { symbol: 'circle', radius: 4, lineColor: '#ffffff', lineWidth: 2 },
        data: idx.map((i) => [toMs(d.dates[i]), d.total[i] * 100]),
      },
    ],
  }), [d, etf, title, events, idx, comps])

  const sums = Object.fromEntries((['total', ...comps] as Component[]).map((c) => [c, idx.reduce((s, i) => s + d[c][i], 0)]))

  return (
    <section>
      <div className="tiles">
        {(['total', ...comps] as Component[]).map((c) => (
          <div className="tile" key={c}>
            <span className="tile-label"><i style={{ background: COMPONENT_COLORS[c] }} />{COMPONENT_LABELS[c]}</span>
            <span className="tile-value">{pct(sums[c])}</span>
          </div>
        ))}
      </div>
      <p className="muted">Sum of daily contributions from {from} to {to}.</p>
      <HighchartsReact highcharts={Highcharts} options={options} />
      <button className="link" onClick={() => setShowTable((s) => !s)}>{showTable ? 'Hide' : 'Show'} data table</button>
      {showTable && (
        <table className="data">
          <thead>
            <tr><th>Date</th>{(['total', ...comps] as Component[]).map((c) => <th key={c}>{COMPONENT_LABELS[c]}</th>)}</tr>
          </thead>
          <tbody>
            {idx.map((i) => (
              <tr key={d.dates[i]}><td>{d.dates[i]}</td>{(['total', ...comps] as Component[]).map((c) => <td key={c}>{pct(d[c][i])}</td>)}</tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
