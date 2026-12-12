import Highcharts from 'highcharts/highstock'
import 'highcharts/modules/accessibility'
import 'highcharts/modules/exporting'
import 'highcharts/highcharts-more'
import 'highcharts/modules/heatmap'

/** Component colors: categorical slots validated for CVD separation (see dataviz palette). */
export const COMPONENT_COLORS = {
  carry: '#00b894',
  rates: '#257de0',
  spread: '#f47230',
  residual: '#6a4ce2',
  total: '#191919',
} as const

export const COMPONENT_LABELS = {
  carry: 'Carry',
  rates: 'Rates',
  spread: 'Spread',
  residual: 'Residual',
  total: 'Total return',
} as const

export type Component = keyof typeof COMPONENT_LABELS

Highcharts.setOptions({
  chart: { backgroundColor: 'transparent', style: { fontFamily: 'inherit' } },
  credits: { enabled: false },
  time: { timezone: 'UTC' },
  lang: { thousandsSep: ',' },
  xAxis: { lineColor: '#d0d7de', tickColor: '#d0d7de', labels: { style: { color: '#666666' } } },
  yAxis: { gridLineColor: '#eef0f2', labels: { style: { color: '#666666' } }, title: { style: { color: '#666666' } } },
  legend: { itemStyle: { color: '#191919', fontWeight: '500' } },
  plotOptions: { series: { animation: false } },
})

/** Categorical slots (validated order) for compared ETFs; the benchmark is always drawn in ink. */
export const SERIES_SLOTS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
export const BENCH_COLOR = '#191919'

export { Highcharts }
