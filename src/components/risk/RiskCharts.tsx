import { useMemo } from 'react'
import { BENCH_COLOR, DIVERGING, Highcharts } from '../../chartTheme'
import HighchartsReact from '../../HighchartsReact'
import { scenarioReturn } from '../../lib/risk'
import { ols } from '../../lib/risk'
import { toMs } from '../../model'
import { hedgeBacktest, rollingDuration, type Panel, type RiskData, type RiskRow } from '../../risk/compute'
import type { Frequency } from '../../lib/stats'

export type ConvexitySource = 'drift' | 'regression' | 'none'

interface Base { rd: RiskData; p: Panel; rows: RiskRow[]; colorOf: (t: string) => string }

const k = (p: Panel, t: string) => p.tickers.indexOf(t)
const LINE = { marker: { enabled: false }, dataGrouping: { enabled: false } }

function endLabel(data: [number, number | null][], name: string, color: string) {
  let last = data.length - 1
  while (last >= 0 && data[last][1] == null) last--
  return data.map((pt, i) => (i === last
    ? { x: pt[0], y: pt[1], dataLabels: { enabled: true, format: name, align: 'left' as const, x: 4, verticalAlign: 'middle' as const, crop: false, overflow: 'allow' as const, style: { color, fontWeight: '600', textOutline: '2px #ffffff' } } }
    : pt))
}

export function RollingDuration({ rd, p, rows, colorOf, window, measure }: Base & { window: number; measure: 'duration' | 'spread' }) {
  const options = useMemo<Highcharts.Options>(() => {
    const shown = measure === 'spread' ? rows.filter((r) => r.spreadSeries) : rows
    return {
      title: { text: undefined },
      rangeSelector: { enabled: false },
      navigator: { enabled: true },
      legend: { enabled: true },
      chart: { marginRight: 50 },
      yAxis: { opposite: false, title: { text: 'Years' }, labels: { format: '{value:.0f}' } },
      tooltip: { shared: true, split: false, valueDecimals: 2, valueSuffix: ' y' },
      series: shown.map((r) => {
        const rl = rollingDuration(rd, p, k(p, r.ticker), window)
        const v = measure === 'spread' ? rl.spreadDuration : rl.duration
        return { ...LINE, type: 'line' as const, name: r.ticker, color: colorOf(r.ticker), lineWidth: 2, data: endLabel(rl.dates.map((d, i) => [toMs(d), v[i]]), r.ticker, colorOf(r.ticker)) }
      }),
    }
  }, [rd, p, rows, colorOf, window, measure])
  return <HighchartsReact highcharts={Highcharts} constructorType="stockChart" options={options} />
}

/** Rolling duration against the yield level: the slope is the observable convexity. */
export function DurationVsYield({ rd, p, rows, colorOf, window, tenorLabel }: Base & { window: number; tenorLabel: string }) {
  const options = useMemo<Highcharts.Options>(() => {
    const series: Highcharts.SeriesOptionsType[] = []
    for (const r of rows) {
      const rl = rollingDuration(rd, p, k(p, r.ticker), window)
      const pts = rl.duration.map((d, i) => (d == null ? null : [rl.yieldLevel[i], d] as [number, number])).filter((x): x is [number, number] => x != null)
      if (pts.length < 10) continue
      const c = colorOf(r.ticker)
      series.push({ type: 'scatter', name: r.ticker, color: c, marker: { radius: 2.5, symbol: 'circle', fillColor: `${c}66` }, data: pts })
      const f = ols(pts.map((q) => q[1]), [pts.map((q) => q[0])])
      if (f) {
        const xs = pts.map((q) => q[0])
        const lo = Math.min(...xs), hi = Math.max(...xs)
        series.push({
          type: 'line', name: `${r.ticker} fit`, color: c, lineWidth: 2, linkedTo: ':previous', enableMouseTracking: false, marker: { enabled: false },
          data: [[lo, f.coef[0] + f.coef[1] * lo], { x: hi, y: f.coef[0] + f.coef[1] * hi, dataLabels: { enabled: true, format: `${r.ticker} ${f.coef[1] >= 0 ? '+' : ''}${f.coef[1].toFixed(2)}`, align: 'left', x: 4, verticalAlign: 'middle', crop: false, overflow: 'allow', style: { color: c, fontWeight: '600', textOutline: '2px #ffffff' } } }],
        })
      }
    }
    return {
      chart: { height: 460, marginRight: 90 },
      title: { text: undefined },
      xAxis: { title: { text: `${tenorLabel} Treasury yield at the end of the window, %` }, labels: { format: '{value:.1f}%' }, gridLineWidth: 1, gridLineColor: '#eef0f2' },
      yAxis: { title: { text: 'Rolling empirical duration, years' } },
      tooltip: { pointFormat: '{series.name}: yield {point.x:.2f}% · duration {point.y:.2f}y' },
      series,
    }
  }, [rd, p, rows, colorOf, window, tenorLabel])
  return <HighchartsReact highcharts={Highcharts} options={options} />
}

/** Carry against rate risk, with iso-cushion lines (yield = cushion × duration). */
export function CarryMap({ rows, allRows, colorOf }: { rows: RiskRow[]; allRows: RiskRow[]; colorOf: (t: string) => string }) {
  const options = useMemo<Highcharts.Options>(() => {
    const sel = new Set(rows.map((r) => r.ticker))
    const maxD = Math.max(...allRows.map((r) => r.duration)) * 1.08
    const iso = [25, 50, 100, 200].map((bp) => ({
      type: 'line' as const, name: `${bp}bp cushion`, color: '#c4cad1', dashStyle: 'ShortDash' as const, lineWidth: 1, enableMouseTracking: false, showInLegend: false, marker: { enabled: false },
      data: [[0, 0], { x: Math.min(maxD, 7.5 / (bp / 100)), y: Math.min(maxD * bp / 100, 7.5), dataLabels: { enabled: true, format: `${bp}bp/yr`, style: { color: '#8c959f', fontWeight: '400', textOutline: 'none' }, align: 'left' as const, x: 3 } }],
    }))
    const point = (r: RiskRow, on: boolean) => ({
      x: r.duration, y: r.ttmYield, name: r.ticker,
      color: on ? colorOf(r.ticker) : '#c4cad1',
      marker: { radius: on ? 7 : 5, lineColor: '#fff', lineWidth: 2 },
      dataLabels: { enabled: true, format: r.ticker, style: { color: on ? '#191919' : '#8c959f', fontWeight: on ? '600' : '400', textOutline: '2px #ffffff' } },
    })
    return {
      chart: { type: 'scatter', height: 440 },
      title: { text: undefined },
      legend: { enabled: false },
      xAxis: { min: 0, max: maxD, title: { text: 'Empirical duration, years' }, gridLineWidth: 1, gridLineColor: '#eef0f2' },
      yAxis: { min: 0, max: 7.5, title: { text: 'TTM distribution yield, %' }, labels: { format: '{value}%' } },
      tooltip: { pointFormat: '<b>{point.name}</b><br/>duration {point.x:.2f}y · yield {point.y:.2f}%' },
      series: [
        ...iso,
        { type: 'scatter', name: 'ETFs', data: allRows.filter((r) => !sel.has(r.ticker)).map((r) => point(r, false)) },
        { type: 'scatter', name: 'Selected', data: rows.map((r) => point(r, true)) },
      ],
    }
  }, [rows, allRows, colorOf])
  return <HighchartsReact highcharts={Highcharts} options={options} />
}

export interface ScenarioSettings { horizon: number; relSpread: number; convexity: ConvexitySource }

function inputs(r: RiskRow, s: ScenarioSettings) {
  const C = s.convexity === 'drift' ? r.convexityDrift ?? 0 : s.convexity === 'regression' ? r.convexity : 0
  return { duration: r.duration, convexity: C, spreadDuration: r.spreadDuration ?? 0, carry: r.ttmYield / 100 }
}
const spreadMoveBp = (r: RiskRow, rel: number) => (r.spreadLevel ?? 0) * 100 * rel

export function ScenarioCurves({ rows, colorOf, settings }: { rows: RiskRow[]; colorOf: (t: string) => string; settings: ScenarioSettings }) {
  const options = useMemo<Highcharts.Options>(() => {
    const grid = Array.from({ length: 41 }, (_, i) => -200 + 10 * i)
    return {
      chart: { height: 440, marginRight: 60 },
      title: { text: undefined },
      xAxis: { title: { text: 'Parallel move in Treasury yields, bp' }, plotLines: [{ value: 0, color: '#8c959f', width: 1 }], tickInterval: 50, gridLineWidth: 1, gridLineColor: '#eef0f2' },
      yAxis: { title: { text: 'Total return, %' }, labels: { format: '{value:.0f}%' }, plotLines: [{ value: 0, color: '#8c959f', width: 1, zIndex: 3 }] },
      tooltip: { shared: true, headerFormat: 'Yields {point.key:+.0f}bp<br/>', valueDecimals: 2, valueSuffix: '%' },
      plotOptions: { series: { marker: { enabled: false } } },
      series: rows.map((r) => {
        const c = colorOf(r.ticker)
        const data = grid.map((dy) => [dy, scenarioReturn(inputs(r, settings), dy, spreadMoveBp(r, settings.relSpread), settings.horizon) * 100] as [number, number])
        return { type: 'line' as const, name: r.ticker, color: c, lineWidth: 2, data: endLabel(data, r.ticker, c) }
      }),
    }
  }, [rows, colorOf, settings])
  return <HighchartsReact highcharts={Highcharts} options={options} />
}

const DY = [-100, -50, -25, 0, 25, 50, 100]
const DS = [-0.25, 0, 0.25, 0.5, 1]

export function ScenarioGrid({ row, settings }: { row: RiskRow; settings: ScenarioSettings }) {
  const options = useMemo<Highcharts.Options>(() => {
    const credit = row.spreadSeries != null
    const ds = credit ? DS : [0]
    const vals = ds.flatMap((s, i) => DY.map((dy, j) => [j, i, Math.round(scenarioReturn(inputs(row, settings), dy, spreadMoveBp(row, s), settings.horizon) * 1e4) / 100]))
    const ext = Math.max(...vals.map((v) => Math.abs(v[2]))) || 1
    return {
      chart: { type: 'heatmap', height: 110 + 44 * ds.length },
      title: { text: undefined },
      xAxis: { categories: DY.map((d) => `${d > 0 ? '+' : ''}${d}bp`), title: { text: 'Treasury yields' }, opposite: true },
      yAxis: { categories: ds.map((s) => (credit ? `${s > 0 ? '+' : ''}${(s * 100).toFixed(0)}% (${spreadMoveBp(row, s) >= 0 ? '+' : ''}${spreadMoveBp(row, s).toFixed(0)}bp)` : 'No spread')), title: { text: credit ? `${row.spreadSeries} OAS, relative` : undefined }, reversed: true },
      colorAxis: { min: -ext, max: ext, stops: [[0, DIVERGING.neg], [0.5, DIVERGING.mid], [1, DIVERGING.pos]], labels: { format: '{value}%' } },
      legend: { enabled: false },
      tooltip: { pointFormat: '{point.value:.2f}%' },
      series: [{ type: 'heatmap' as const, name: row.ticker, borderColor: '#ffffff', borderWidth: 2, data: vals, dataLabels: { enabled: true, format: '{point.value:.1f}%', style: { textOutline: 'none', fontWeight: '500', color: BENCH_COLOR } } }],
    }
  }, [row, settings])
  return <HighchartsReact highcharts={Highcharts} options={options} />
}

/** Parallel +10bp against a 10bp steepener with the reference tenor unchanged. */
export function CurveExposure({ rows, colorOf, tenorLabel }: { rows: RiskRow[]; colorOf: (t: string) => string; tenorLabel: string }) {
  const options = useMemo<Highcharts.Options>(() => ({
    chart: { type: 'column', height: 380 },
    title: { text: undefined },
    xAxis: { categories: ['Parallel +10bp', `2s10s steepener 10bp (${tenorLabel} fixed)`] },
    yAxis: { title: { text: 'Price change, bp' }, plotLines: [{ value: 0, color: '#8c959f', width: 1, zIndex: 3 }] },
    tooltip: { shared: true, valueDecimals: 0, valueSuffix: 'bp' },
    plotOptions: { column: { borderRadius: 2, borderWidth: 0, groupPadding: 0.12, pointPadding: 0.02 } },
    series: rows.map((r) => ({ type: 'column' as const, name: r.ticker, color: colorOf(r.ticker), data: [-r.levelDuration * 10, -r.slopeDuration * 10] })),
  }), [rows, colorOf, tenorLabel])
  return <HighchartsReact highcharts={Highcharts} options={options} />
}

export function HedgeBacktest({ p, target, hedge, rowT, rowH, window, freq, notional }: { p: Panel; target: string; hedge: string; rowT: RiskRow; rowH: RiskRow; window: number; freq: Frequency; notional: number }) {
  const bt = useMemo(() => hedgeBacktest(p, k(p, target), k(p, hedge), rowT.duration, rowH.duration, window, freq), [p, target, hedge, rowT, rowH, window, freq])
  const options = useMemo<Highcharts.Options | null>(() => {
    if (!bt) return null
    const legs = [
      { l: bt.unhedged, c: BENCH_COLOR, w: 2.5 },
      { l: bt.dv01, c: '#e8590c', w: 2 },
      { l: bt.minVar, c: '#0f9d8a', w: 2 },
      { l: bt.rolling, c: '#1f6fd1', w: 2 },
    ]
    return {
      title: { text: undefined },
      rangeSelector: { enabled: false },
      legend: { enabled: true },
      yAxis: [
        { opposite: false, title: { text: 'Cumulative return, %' }, labels: { format: '{value:.0f}%' }, height: '68%' },
        { opposite: false, title: { text: 'Rolling ratio' }, top: '74%', height: '26%', offset: 0 },
      ],
      tooltip: { shared: true, split: false, valueDecimals: 2 },
      series: [
        ...legs.map(({ l, c, w }) => ({ ...LINE, type: 'line' as const, name: l.label, color: c, lineWidth: w, tooltip: { valueSuffix: '%' }, data: l.path.map(([d, v]) => [toMs(d), v * 100]) })),
        { ...LINE, type: 'line' as const, name: 'Rolling hedge ratio', color: '#1f6fd1', lineWidth: 1.5, yAxis: 1, showInLegend: false, data: (bt.rolling.ratioPath ?? []).map(([d, v]) => [toMs(d), v]) },
        { ...LINE, type: 'line' as const, name: 'DV01 ratio', color: '#e8590c', dashStyle: 'ShortDash' as const, lineWidth: 1.5, yAxis: 1, showInLegend: false, data: (bt.rolling.ratioPath ?? []).map(([d]) => [toMs(d), bt.dv01.ratio]) },
      ],
    }
  }, [bt])
  if (!bt || !options) return <p className="muted">Not enough data for a {window}-period rolling hedge on this period.</p>
  const px = p.prices[k(p, hedge)]
  const last = px[px.length - 1]
  const legs = [bt.unhedged, bt.dv01, bt.minVar, bt.rolling]
  return (
    <>
      <div className="table-scroll">
        <table className="data stats">
          <thead><tr><th>Hedge</th><th>Ratio</th><th>Sell {hedge}</th><th>≈ shares</th><th>Volatility</th><th title="1 − variance hedged / variance unhedged, same periods">Variance removed</th><th>Return over backtest</th></tr></thead>
          <tbody>
            {legs.map((l) => (
              <tr key={l.label}>
                <td>{l.label}</td>
                <td>{l === bt.unhedged ? '–' : l.ratio.toFixed(2)}</td>
                <td>{l === bt.unhedged ? '–' : `$${Math.round(l.ratio * notional).toLocaleString('en-US')}`}</td>
                <td>{l === bt.unhedged ? '–' : Math.round((l.ratio * notional) / last).toLocaleString('en-US')}</td>
                <td>{(l.vol * 100).toFixed(1)}%</td>
                <td className={l.effectiveness < 0 ? 'neg' : undefined}>{l === bt.unhedged ? '–' : `${(l.effectiveness * 100).toFixed(0)}%`}</td>
                <td>{(l.path[l.path.length - 1][1] * 100).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <HighchartsReact highcharts={Highcharts} constructorType="stockChart" options={options} />
      <p className="muted small">
        Backtest from {bt.from}, {freq} returns. The DV01 and full-sample ratios use the whole period (look-ahead), the rolling ratio only uses data known the period before.
        Share count at the last {hedge} price (${last.toFixed(2)}), excluding financing and borrow costs.
      </p>
    </>
  )
}
