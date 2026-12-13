import { useMemo } from 'react'
import { BENCH_COLOR, DIVERGING, Highcharts } from '../../chartTheme'
import HighchartsReact from '../../HighchartsReact'
import { calendar, correlationMatrix, dailyBoxByYear, dailyReturns, drawdownSeries, returnsAt, rolling, seriesInRange, type Range, type Universe } from '../../benchmark/compute'
import { kde, moments, quantile, regress, type Frequency } from '../../lib/stats'
import { toMs } from '../../model'

export interface ChartProps {
  u: Universe
  bench: string
  selection: string[]
  colorOf: (t: string) => string
  range: Range
  freq: Frequency
}

/** Selected ETFs followed by the benchmark, with display name and colour. */
function useLines(bench: string, selection: string[], colorOf: (t: string) => string) {
  return useMemo(
    () => [...selection, bench].map((t) => ({
      t,
      name: t === bench ? `${t} (benchmark)` : t,
      color: t === bench ? BENCH_COLOR : colorOf(t),
      isBench: t === bench,
    })),
    [bench, selection, colorOf],
  )
}

/** Put a direct label (the series name) on the last point, so lines are identified without relying on colour. */
function endLabelled(data: [number, number | null][], name: string, color: string) {
  let last = data.length - 1
  while (last >= 0 && data[last][1] == null) last--
  return data.map((p, i) => (i === last
    ? { x: p[0], y: p[1], dataLabels: { enabled: true, format: name, align: 'left' as const, x: 4, y: 0, verticalAlign: 'middle' as const, crop: false, overflow: 'allow' as const, style: { color, fontWeight: '600', textOutline: '2px #ffffff' } } }
    : p))
}

const LINE_DEFAULTS = { dataGrouping: { enabled: false }, marker: { enabled: false } }

const unit = (f: Frequency) => (f === 'daily' ? 'days' : f === 'weekly' ? 'weeks' : 'months')

export function CumulativePerf({ u, bench, selection, colorOf, range }: ChartProps) {
  const lines = useLines(bench, selection, colorOf)
  const options = useMemo<Highcharts.Options>(() => ({
    title: { text: undefined },
    subtitle: { text: undefined },
    rangeSelector: { enabled: false },
    legend: { enabled: true },
    yAxis: { labels: { format: '{value:.0f}%' }, opposite: false, title: { text: '%' } },
    plotOptions: { series: { compare: 'percent', compareStart: true } },
    tooltip: { shared: true, split: false, pointFormat: '<span style="color:{series.color}">●</span> {series.name}: <b>{point.change:.2f}%</b><br/>' },
    series: lines.map((l) => {
      const s = seriesInRange(u, l.t, range)
      return { ...LINE_DEFAULTS, type: 'line' as const, name: l.name, color: l.color, lineWidth: l.isBench ? 2.5 : 2, data: endLabelled(s.dates.map((d, i) => [toMs(d), s.prices[0][i]]), l.t, l.color) }
    }),
    chart: { marginRight: 60 },
  }), [u, range, lines])
  return <HighchartsReact highcharts={Highcharts} constructorType="stockChart" options={options} />
}

export function CalendarReturns({ u, bench, selection, colorOf, range }: ChartProps) {
  const lines = useLines(bench, selection, colorOf)
  const { options, years, table } = useMemo(() => {
    const table = lines.map((l) => ({ ...l, byYear: new Map(calendar(u, l.t, range).map((r) => [r.year, r])) }))
    const years = [...new Set(table.flatMap((d) => [...d.byYear.keys()]))].sort()
    const options: Highcharts.Options = {
      chart: { type: 'column', height: 420 },
      title: { text: undefined },
      subtitle: { text: undefined },
      xAxis: { categories: years.map(String) },
      yAxis: { title: { text: '%' }, labels: { format: '{value:.0f}%' }, plotLines: [{ value: 0, color: '#b0b7bf', width: 1 }] },
      tooltip: { shared: true, valueDecimals: 2, valueSuffix: '%' },
      plotOptions: { column: { groupPadding: 0.12, pointPadding: 0.02, borderWidth: 0, borderRadius: 2 } },
      series: table.map((l) => ({
        type: 'column' as const,
        name: l.name,
        color: l.color,
        data: years.map((y) => (l.byYear.has(y) ? l.byYear.get(y)!.value * 100 : null)),
      })),
    }
    return { options, years, table }
  }, [u, range, lines])
  return (
    <>
      <HighchartsReact highcharts={Highcharts} options={options} />
      <div className="table-scroll">
        <table className="data">
          <thead><tr><th>ETF</th>{years.map((y) => <th key={y}>{y}</th>)}</tr></thead>
          <tbody>
            {table.map((l) => (
              <tr key={l.t} className={l.isBench ? 'bench' : ''}><td>{l.name}</td>{years.map((y) => {
                const r = l.byYear.get(y)
                return <td key={y} className={r && r.value < 0 ? 'neg' : ''}>{r ? `${(r.value * 100).toFixed(1)}%${r.partial ? '*' : ''}` : ''}</td>
              })}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export function YearlyBoxPlot({ u, bench, selection, colorOf, range, lastYears }: ChartProps & { lastYears: number | null }) {
  const lines = useLines(bench, selection, colorOf)
  const options = useMemo<Highcharts.Options>(() => {
    const boxes = lines.map((l) => ({ ...l, m: dailyBoxByYear(u, l.t, range) }))
    let years = [...new Set(boxes.flatMap((b) => [...b.m.keys()]))].sort()
    if (lastYears) years = years.slice(-lastYears)
    const pct = (v: number) => v * 100
    // scale the axis on the whiskers so that extreme outliers (e.g. March 2020) do not flatten every box
    const reach = Math.max(0.005, ...boxes.flatMap((b) => years.map((y) => b.m.get(y)).filter((s) => s).flatMap((s) => [Math.abs(s!.low), Math.abs(s!.high)])))
    const clipped = boxes.some((b) => years.some((y) => (b.m.get(y)?.outliers ?? []).some((v) => Math.abs(v) > 2 * reach)))
    return {
      chart: { type: 'boxplot', height: 460 },
      title: { text: undefined },
      subtitle: { text: `Box: quartiles · line: median · whiskers: 1.5 × IQR · dots: outliers${clipped ? ' (axis capped at twice the widest whisker; more extreme days are not shown)' : ''}`, align: 'left' },
      xAxis: { categories: years.map(String) },
      yAxis: { min: -pct(2 * reach), max: pct(2 * reach), startOnTick: false, endOnTick: false, title: { text: 'Daily return, %' }, labels: { format: '{value:.1f}%' }, plotLines: [{ value: 0, color: '#b0b7bf', width: 1 }] },
      tooltip: { valueDecimals: 2, valueSuffix: '%' },
      plotOptions: { boxplot: { lineWidth: 1.5, medianWidth: 3, whiskerLength: '50%', groupPadding: 0.1, pointPadding: 0.05 } },
      series: boxes.flatMap((b) => [
        {
          type: 'boxplot' as const,
          name: b.name,
          id: b.t,
          color: b.color,
          fillColor: `${b.color}33`,
          medianColor: b.color,
          data: years.map((y) => { const s = b.m.get(y); return s ? [pct(s.low), pct(s.q1), pct(s.median), pct(s.q3), pct(s.high)] : null }),
        },
        {
          type: 'scatter' as const,
          name: `${b.t} outliers`,
          linkedTo: b.t,
          color: b.color,
          marker: { radius: 2, symbol: 'circle' },
          tooltip: { pointFormat: '{point.y:.2f}%' },
          data: years.flatMap((y, x) => (b.m.get(y)?.outliers ?? []).map((v) => [x, pct(v)])),
        },
      ]),
    }
  }, [u, range, lines, lastYears])
  return <HighchartsReact highcharts={Highcharts} options={options} />
}

export function DrawdownChart({ u, bench, selection, colorOf, range }: ChartProps) {
  const lines = useLines(bench, selection, colorOf)
  const options = useMemo<Highcharts.Options>(() => ({
    title: { text: undefined },
    chart: { marginRight: 60 },
    rangeSelector: { enabled: false },
    legend: { enabled: true },
    yAxis: { labels: { format: '{value:.0f}%' }, opposite: false, max: 0, title: { text: '%' } },
    tooltip: { shared: true, split: false, valueDecimals: 2, valueSuffix: '%' },
    series: lines.map((l) => {
      const s = drawdownSeries(u, l.t, range)
      return { ...LINE_DEFAULTS, type: 'line' as const, name: l.name, color: l.color, lineWidth: l.isBench ? 2.5 : 1.75, data: endLabelled(s.dates.map((d, i) => [toMs(d), s.dd[i] * 100]), l.t, l.color) }
    }),
  }), [u, range, lines])
  return <HighchartsReact highcharts={Highcharts} constructorType="stockChart" options={options} />
}

export function RollingChart({ u, bench, selection, colorOf, range, freq, window, metric }: ChartProps & { window: number; metric: 'beta' | 'corr' }) {
  const options = useMemo<Highcharts.Options>(() => ({
    title: { text: undefined },
    subtitle: { text: `Window: ${window} ${unit(freq)} of ${freq} returns`, align: 'left' },
    rangeSelector: { enabled: false },
    legend: { enabled: true },
    chart: { marginRight: 60 },
    yAxis: { opposite: false, labels: { format: metric === 'beta' ? '{value:.1f}' : '{value:.0f}%' }, max: metric === 'corr' ? 100 : undefined, plotLines: [{ value: metric === 'beta' ? 1 : 0, color: '#8c959f', dashStyle: 'Dash', width: 1 }] },
    tooltip: { shared: true, split: false, valueDecimals: metric === 'beta' ? 2 : 0, valueSuffix: metric === 'beta' ? '' : '%' },
    series: selection.map((t) => {
      const r = rolling(u, t, bench, range, freq, window)
      const v = metric === 'beta' ? r.beta : r.corr.map((c) => (c == null ? null : c * 100))
      return { ...LINE_DEFAULTS, type: 'line' as const, name: t, color: colorOf(t), data: endLabelled(r.dates.map((d, i) => [toMs(d), v[i]]), t, colorOf(t)) }
    }),
  }), [u, bench, selection, colorOf, range, freq, window, metric])
  return <HighchartsReact highcharts={Highcharts} constructorType="stockChart" options={options} />
}

export function CorrelationHeatmap({ u, bench, selection, range, freq }: ChartProps) {
  const options = useMemo<Highcharts.Options>(() => {
    const t = [...selection, bench]
    const m = correlationMatrix(u, t, range, freq)
    return {
      chart: { type: 'heatmap', height: 120 + 40 * t.length },
      title: { text: undefined },
      xAxis: { categories: t, opposite: true },
      yAxis: { categories: t, title: { text: '' }, reversed: true },
      colorAxis: { min: -100, max: 100, stops: [[0, DIVERGING.neg], [0.5, DIVERGING.mid], [1, DIVERGING.pos]], labels: { format: '{value}%' } },
      legend: { align: 'right', layout: 'vertical', verticalAlign: 'middle' },
      tooltip: { headerFormat: '', pointFormat: 'Correlation: <b>{point.value:.0f}%</b>' },
      series: [{
        type: 'heatmap' as const,
        name: 'Correlation',
        borderWidth: 2,
        borderColor: '#ffffff',
        dataLabels: { enabled: true, format: '{point.value:.0f}%', style: { textOutline: 'none', fontWeight: '600', color: 'contrast' } },
        data: m.flatMap((row, i) => row.map((v, j) => [j, i, v == null ? null : Math.round(v * 1000) / 10])),
      }],
    }
  }, [u, bench, selection, range, freq])
  return <HighchartsReact highcharts={Highcharts} options={options} />
}

export function RegressionScatter({ u, bench, colorOf, range, freq, focus }: ChartProps & { focus: string }) {
  const options = useMemo<Highcharts.Options>(() => {
    const { returns } = returnsAt(u, [focus, bench], range, freq)
    const [r, rb] = returns
    const reg = r.length >= 3 ? regress(r, rb) : null
    const lo = Math.min(...rb)
    const hi = Math.max(...rb)
    const c = colorOf(focus)
    return {
      chart: { type: 'scatter', height: 440 },
      title: { text: undefined },
      subtitle: { text: reg ? `${focus} vs ${bench}, ${freq} returns · β = ${reg.beta.toFixed(2)} · correlation ${(reg.corr * 100).toFixed(0)}% · R² ${(reg.r2 * 100).toFixed(0)}% · n = ${r.length}` : 'Not enough data', align: 'left' },
      xAxis: { title: { text: `${bench} return, %` }, labels: { format: '{value:.1f}%' }, gridLineWidth: 1, gridLineColor: '#eef0f2' },
      yAxis: { title: { text: `${focus} return, %` }, labels: { format: '{value:.1f}%' } },
      tooltip: { pointFormat: `${bench}: {point.x:.2f}% · ${focus}: {point.y:.2f}%` },
      series: [
        { type: 'scatter' as const, name: focus, color: c, marker: { radius: 3, symbol: 'circle', fillColor: `${c}99` }, data: r.map((v, i) => [rb[i] * 100, v * 100]) },
        ...(reg ? [{ type: 'line' as const, name: 'OLS fit', color: BENCH_COLOR, lineWidth: 2, marker: { enabled: false }, enableMouseTracking: false, data: [[lo * 100, (reg.alpha + reg.beta * lo) * 100], [hi * 100, (reg.alpha + reg.beta * hi) * 100]] }] : []),
      ],
    }
  }, [u, bench, colorOf, range, freq, focus])
  return <HighchartsReact highcharts={Highcharts} options={options} />
}

export function DistributionCurves({ u, bench, selection, colorOf, range, year }: ChartProps & { year: number | null }) {
  const lines = useLines(bench, selection, colorOf)
  const { options, rows } = useMemo(() => {
    const data = lines.map((l) => {
      const d = dailyReturns(u, l.t, range)
      return { ...l, x: year == null ? d.all : d.byYear.get(year) ?? [] }
    }).filter((d) => d.x.length >= 20)
    const pooled = data.flatMap((d) => d.x).sort((a, b) => a - b)
    const lo = pooled.length ? quantile(pooled, 0.005) : -0.01
    const hi = pooled.length ? quantile(pooled, 0.995) : 0.01
    const ext = Math.max(Math.abs(lo), Math.abs(hi))
    const grid = Array.from({ length: 161 }, (_, i) => -ext + (2 * ext * i) / 160)
    const options: Highcharts.Options = {
      chart: { type: 'areaspline', height: 420 },
      title: { text: undefined },
      subtitle: { text: undefined },
      xAxis: { title: { text: 'Daily return, %' }, labels: { format: '{value:.1f}%' }, plotLines: [{ value: 0, color: '#8c959f', width: 1, zIndex: 3 }] },
      yAxis: { title: { text: 'Density' }, labels: { enabled: false }, gridLineWidth: 0 },
      tooltip: { shared: true, headerFormat: 'Daily return {point.key:.2f}%<br/>', valueDecimals: 1 },
      plotOptions: { areaspline: { fillOpacity: 0.08, lineWidth: 2, marker: { enabled: false } } },
      series: data.map((d) => ({ type: 'areaspline' as const, name: d.name, color: d.color, lineWidth: d.isBench ? 2.5 : 2, data: kde(d.x, grid).map((v, i) => [grid[i] * 100, v / 100]) })),
    }
    const rows = data.map((d) => {
      const m = moments(d.x)
      const s = [...d.x].sort((a, b) => a - b)
      return { ...d, n: d.x.length, m, var95: quantile(s, 0.05), best: s[s.length - 1], worst: s[0], up: d.x.filter((v) => v > 0).length / d.x.length }
    })
    return { options, rows }
  }, [u, range, lines, year])
  const pct = (v: number, dd = 2) => `${(v * 100).toFixed(dd)}%`
  return (
    <>
      <HighchartsReact highcharts={Highcharts} options={options} />
      <div className="table-scroll">
        <table className="data stats">
          <thead><tr><th>ETF</th><th>Days</th><th>Mean</th><th>Daily vol</th><th>Skew</th><th>Excess kurtosis</th><th title="5th percentile of daily returns">VaR 95% (1d)</th><th>Worst day</th><th>Best day</th><th>Up days</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.t} className={r.isBench ? 'bench' : ''}>
                <td><i className="swatch" style={{ background: r.color }} />{r.name}</td>
                <td>{r.n}</td><td>{pct(r.m.mean, 3)}</td><td>{pct(r.m.std)}</td><td>{r.m.skew.toFixed(2)}</td><td>{r.m.kurt.toFixed(1)}</td>
                <td>{pct(r.var95)}</td><td className="neg">{pct(r.worst)}</td><td>{pct(r.best)}</td><td>{pct(r.up, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
