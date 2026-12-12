import HighchartsReact from '../HighchartsReact'
import { useMemo } from 'react'
import { COMPONENT_COLORS, Highcharts } from '../chartTheme'
import { toMs, type EmpiricalDurations } from '../model'

export function DurationsChart({ e, etf, duration, spreadDuration, window }: {
  e: EmpiricalDurations
  etf: string
  duration: number
  spreadDuration: number
  window: number
}) {
  const options = useMemo<Highcharts.Options>(() => {
    const x = e.dates.map(toMs)
    const line = (vals: (number | null)[]) => x.map((t, i) => [t, vals[i]])
    const flat = (v: number) => [[x[0], v], [x[x.length - 1], v]]
    const series: Highcharts.SeriesOptionsType[] = [
      { type: 'line', name: 'Empirical rate duration', color: COMPONENT_COLORS.rates, data: line(e.rates) },
      { type: 'line', name: 'Factsheet duration', color: COMPONENT_COLORS.rates, dashStyle: 'Dash', lineWidth: 1.5, data: flat(duration), enableMouseTracking: false },
    ]
    if (e.spread) {
      series.push(
        { type: 'line', name: 'Empirical spread duration', color: COMPONENT_COLORS.spread, data: line(e.spread) },
        { type: 'line', name: 'Factsheet spread duration', color: COMPONENT_COLORS.spread, dashStyle: 'Dash', lineWidth: 1.5, data: flat(spreadDuration), enableMouseTracking: false },
      )
    }
    return {
      title: { text: `${etf}: empirical vs factsheet durations`, align: 'left' },
      subtitle: { text: `Rolling ${window}-day OLS of (total return − carry) on Δyield${e.spread ? ' and ΔOAS' : ''}; duration = −β`, align: 'left' },
      rangeSelector: { selected: 4 },
      legend: { enabled: true },
      yAxis: { title: { text: 'Years' }, opposite: false },
      tooltip: { shared: true, valueDecimals: 2, valueSuffix: ' y' },
      series,
    }
  }, [e, etf, duration, spreadDuration, window])
  return <HighchartsReact highcharts={Highcharts} constructorType="stockChart" options={options} />
}
