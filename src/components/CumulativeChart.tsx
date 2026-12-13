import HighchartsReact from '../HighchartsReact'
import { useMemo } from 'react'
import { COMPONENT_COLORS, COMPONENT_LABELS, Highcharts, type Component } from '../chartTheme'
import { cumulativeSum, type Decomposition } from '../lib/decompose'
import { toMs } from '../model'

const ORDER: Component[] = ['total', 'rates', 'spread', 'carry', 'residual']

export function CumulativeChart({ d, etf, hasSpread }: { d: Decomposition; etf: string; hasSpread: boolean }) {
  const options = useMemo<Highcharts.Options>(() => {
    const x = d.dates.map(toMs)
    return {
      title: { text: `${etf}: cumulative contributions`, align: 'left' },
      subtitle: { text: 'Sum of daily contributions in % of NAV, rebased to zero at the start of the selected period', align: 'left' },
      rangeSelector: {
        selected: 5,
        buttons: [
          { type: 'month', count: 3, text: '3m' },
          { type: 'year', count: 1, text: '1y' },
          { type: 'year', count: 3, text: '3y' },
          { type: 'ytd', text: 'YTD' },
          { type: 'year', count: 5, text: '5y' },
          { type: 'all', text: 'All' },
        ],
      },
      legend: { enabled: true },
      yAxis: { title: { text: '%' }, labels: { format: '{value:.0f}%' }, opposite: false, plotLines: [{ value: 0, color: '#b0b7bf', width: 1 }] },
      // compare: 'value' subtracts the first visible point, so every series restarts at 0 when the range changes
      plotOptions: { series: { compare: 'value', compareStart: true } },
      tooltip: {
        split: false,
        shared: true,
        pointFormat: '<span style="color:{series.color}">●</span> {series.name}: <b>{point.change:.2f}%</b><br/>',
      },
      series: ORDER.filter((c) => c !== 'spread' || hasSpread).map((c) => {
        const cum = cumulativeSum(d[c === 'total' ? 'total' : c])
        return {
          type: 'line' as const,
          name: COMPONENT_LABELS[c],
          color: COMPONENT_COLORS[c],
          lineWidth: c === 'total' ? 2.5 : 2,
          data: x.map((t, i) => [t, cum[i] * 100]),
        }
      }),
    }
  }, [d, etf, hasSpread])
  return <HighchartsReact highcharts={Highcharts} constructorType="stockChart" options={options} />
}
