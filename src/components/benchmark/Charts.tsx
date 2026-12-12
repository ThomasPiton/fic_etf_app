import { useMemo } from 'react'
import { BENCH_COLOR, Highcharts } from '../../chartTheme'
import HighchartsReact from '../../HighchartsReact'
import { calendar, correlationMatrix, dailyBoxByYear, drawdownSeries, returnsAt, rolling, seriesInRange, type Range, type Universe } from '../../benchmark/compute'
import { regress, type Frequency } from '../../lib/stats'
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

const unit = (f: Frequency) => (f === 'daily' ? 'days' : f === 'weekly' ? 'weeks' : 'months')

export function CumulativePerf({ u, bench, selection, colorOf, range }: ChartProps) {
  const lines = useLines(bench, selection, colorOf)
  const options = useMemo<Highcharts.Options>(() => ({
    title: { text: 'Cumulative total return', align: 'left' },
    subtitle: { text: 'Rebased to 0% at the start of the visible period', align: 'left' },
    rangeSelector: { enabled: false },
    legend: { enabled: true },
    yAxis: { labels: { format: '{value:.0f}%' }, opposite: false, title: { text: '%' } },
    plotOptions: { series: { compare: 'percent', compareStart: true } },
    tooltip: { shared: true, split: false, pointFormat: '<span style="color:{series.color}">●</span> {series.name}: <b>{point.change:.2f}%</b><br/>' },
    series: lines.map((l) => {
      const s = seriesInRange(u, l.t, range)
      return { type: 'line' as const, name: l.name, color: l.color, lineWidth: l.isBench ? 2.5 : 2, data: s.dates.map((d, i) => [toMs(d), s.prices[0][i]]) }
    }),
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
      title: { text: 'Calendar-year total returns', align: 'left' },
      subtitle: { text: '* partial year (fund launch, period start or year to date)', align: 'left' },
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
      title: { text: 'Distribution of daily returns by year', align: 'left' },
      subtitle: { text: `Box: quartiles · line: median · whiskers: 1.5 × IQR · dots: outliers${clipped ? ' (axis capped at twice the widest whisker; more extreme days are not shown)' : ''}`, align: 'left' },
      xAxis: { categories: years.map(String) },
      yAxis: { min: -pct(2 * reach), max: pct(2 * reach), startOnTick: false, endOnTick: false, title: { text: 'Daily return, %' }, labels: { format: '{value:.1f}%' }, plotLines: [{ value: 0, color: '#b0b7bf', width: 1 }] },
      tooltip: { valueDecimals: 2, valueSuffix: '%' },
      plotOptions: { boxplot: { fillColor: 'rgba(255,255,255,0.6)', lineWidth: 1.5, medianWidth: 2.5, whiskerLength: '50%', groupPadding: 0.1, pointPadding: 0.05 } },
      series: boxes.flatMap((b) => [
        {
          type: 'boxplot' as const,
          name: b.name,
          id: b.t,
          color: b.color,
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
    title: { text: 'Drawdown from running peak', align: 'left' },
    rangeSelector: { enabled: false },
    legend: { enabled: true },
    yAxis: { labels: { format: '{value:.0f}%' }, opposite: false, max: 0, title: { text: '%' } },
    tooltip: { shared: true, split: false, valueDecimals: 2, valueSuffix: '%' },
    series: lines.map((l) => {
      const s = drawdownSeries(u, l.t, range)
      return { type: 'line' as const, name: l.name, color: l.color, data: s.dates.map((d, i) => [toMs(d), s.dd[i] * 100]) }
    }),
  }), [u, range, lines])
  return <HighchartsReact highcharts={Highcharts} constructorType="stockChart" options={options} />
}

export function RollingChart({ u, bench, selection, colorOf, range, freq, window, metric }: ChartProps & { window: number; metric: 'beta' | 'corr' }) {
  const options = useMemo<Highcharts.Options>(() => ({
    title: { text: `Rolling ${metric === 'beta' ? 'beta' : 'correlation'} vs ${bench}`, align: 'left' },
    subtitle: { text: `Window: ${window} ${unit(freq)} of ${freq} returns`, align: 'left' },
    rangeSelector: { enabled: false },
    legend: { enabled: true },
    yAxis: { opposite: false, plotLines: [{ value: metric === 'beta' ? 1 : 0, color: '#8c959f', dashStyle: 'Dash', width: 1 }] },
    tooltip: { shared: true, split: false, valueDecimals: 2 },
    series: selection.map((t) => {
      const r = rolling(u, t, bench, range, freq, window)
      const v = metric === 'beta' ? r.beta : r.corr
      return { type: 'line' as const, name: t, color: colorOf(t), data: r.dates.map((d, i) => [toMs(d), v[i]]) }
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
      title: { text: `Correlation matrix (${freq} returns)`, align: 'left' },
      xAxis: { categories: t, opposite: true },
      yAxis: { categories: t, title: { text: '' }, reversed: true },
      colorAxis: { min: -1, max: 1, stops: [[0, '#ec4647'], [0.5, '#f4f4f4'], [1, '#257de0']] },
      legend: { align: 'right', layout: 'vertical', verticalAlign: 'middle' },
      tooltip: { headerFormat: '', pointFormat: 'Correlation: <b>{point.value:.2f}</b>' },
      series: [{
        type: 'heatmap' as const,
        name: 'Correlation',
        borderWidth: 2,
        borderColor: '#ffffff',
        dataLabels: { enabled: true, format: '{point.value:.2f}', style: { textOutline: 'none', fontWeight: '500', color: '#191919' } },
        data: m.flatMap((row, i) => row.map((v, j) => [j, i, v])),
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
      title: { text: `${focus} vs ${bench}: ${freq} returns`, align: 'left' },
      subtitle: { text: reg ? `β = ${reg.beta.toFixed(2)} · R² = ${reg.r2.toFixed(2)} · n = ${r.length}` : 'Not enough data', align: 'left' },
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
