import { useMemo } from 'react'
import { COMPONENT_COLORS, Highcharts } from '../chartTheme'
import HighchartsReact from '../HighchartsReact'
import { regress } from '../lib/stats'
import { toMs, type PremiumAnalysis } from '../model'

const STRESS = { from: '2020-02-18', to: '2020-03-20' }
const PREMIUM_COLOR = '#f2a600'

export function PremiumView({ p, etf }: { p: PremiumAnalysis; etf: string }) {
  const stats = useMemo(() => {
    const idx = p.dates.flatMap((x, i) => (x >= STRESS.from && x <= STRESS.to ? [i] : []))
    const sum = (a: number[], ids: number[]) => ids.reduce((s, i) => s + a[i], 0)
    const all = p.dates.map((_, i) => i)
    return {
      corrAll: regress(p.residual, p.dPremium).corr,
      corrStress: idx.length > 3 ? regress(idx.map((i) => p.residual[i]), idx.map((i) => p.dPremium[i])).corr : NaN,
      res: sum(p.residual, idx),
      dp: sum(p.dPremium, idx),
      miss: sum(p.navResidual, idx),
      medianAbs: [...p.level].map(Math.abs).sort((a, b) => a - b)[Math.floor(p.level.length / 2)],
      allRes: sum(p.residual, all),
    }
  }, [p])

  const levelOptions = useMemo<Highcharts.Options>(() => ({
    title: { text: `${etf}: premium / discount to NAV`, align: 'left' },
    subtitle: { text: 'Closing price / NAV − 1, in %', align: 'left' },
    rangeSelector: { selected: 5 },
    yAxis: { labels: { format: '{value:.1f}%' }, opposite: false, title: { text: '%' }, plotLines: [{ value: 0, color: '#8c959f', width: 1 }] },
    tooltip: { valueDecimals: 2, valueSuffix: '%' },
    series: [{ type: 'area' as const, name: 'Premium', color: PREMIUM_COLOR, fillOpacity: 0.25, negativeColor: '#ec4647', threshold: 0, data: p.levelDates.map((x, i) => [toMs(x), p.level[i] * 100]) }],
  }), [p, etf])

  const cumOptions = useMemo<Highcharts.Options>(() => {
    let a = 0, b = 0, c = 0
    const x = p.dates.map(toMs)
    const cr = p.residual.map((v) => (a += v) * 100)
    const cp = p.dPremium.map((v) => (b += v) * 100)
    const cm = p.navResidual.map((v) => (c += v) * 100)
    return {
      title: { text: `${etf}: residual vs change in premium (cumulative)`, align: 'left' },
      subtitle: { text: 'Rebased to 0 at the start of the visible period; defaults to the March 2020 stress', align: 'left' },
      rangeSelector: { enabled: false },
      legend: { enabled: true },
      xAxis: { min: toMs('2020-02-14'), max: toMs('2020-04-30') },
      yAxis: { labels: { format: '{value:.0f}%' }, opposite: false, title: { text: '%' } },
      plotOptions: { series: { compare: 'value', compareStart: true } },
      tooltip: { shared: true, split: false, pointFormat: '<span style="color:{series.color}">●</span> {series.name}: <b>{point.change:.2f}%</b><br/>' },
      series: [
        { type: 'line' as const, name: 'Decomposition residual', color: COMPONENT_COLORS.residual, lineWidth: 2.5, data: x.map((t, i) => [t, cr[i]]) },
        { type: 'line' as const, name: 'Change in premium to NAV', color: PREMIUM_COLOR, data: x.map((t, i) => [t, cp[i]]) },
        { type: 'line' as const, name: 'Model miss vs NAV (residual − Δpremium)', color: '#8c959f', dashStyle: 'Dash' as const, data: x.map((t, i) => [t, cm[i]]) },
      ],
    }
  }, [p, etf])

  const pct = (v: number) => `${(v * 100).toFixed(2)}%`
  return (
    <section>
      <div className="tiles">
        <div className="tile"><span className="tile-label">Corr. daily residual vs Δpremium, all</span><span className="tile-value">{stats.corrAll.toFixed(2)}</span></div>
        <div className="tile"><span className="tile-label">Same, 18 Feb – 20 Mar 2020</span><span className="tile-value">{stats.corrStress.toFixed(2)}</span></div>
        <div className="tile"><span className="tile-label">Residual, 18 Feb – 20 Mar 2020</span><span className="tile-value">{pct(stats.res)}</span></div>
        <div className="tile"><span className="tile-label">of which Δpremium</span><span className="tile-value">{pct(stats.dp)}</span></div>
        <div className="tile"><span className="tile-label">of which model miss</span><span className="tile-value">{pct(stats.miss)}</span></div>
        <div className="tile"><span className="tile-label">Median |premium|</span><span className="tile-value">{(stats.medianAbs * 1e4).toFixed(0)} bp</span></div>
      </div>
      <p className="muted">
        If the ETF price moves away from its NAV, that move shows up in the residual: daily, residual ≈ change in premium + model error.
        The dashed line is what the rates / spread / carry model misses against NAV itself (e.g. spread moves the proxy does not capture).
      </p>
      <HighchartsReact highcharts={Highcharts} constructorType="stockChart" options={cumOptions} />
      <HighchartsReact highcharts={Highcharts} constructorType="stockChart" options={levelOptions} />
      <p className="muted small">NAV: iShares daily NAV history; price: Yahoo Finance unadjusted close. Premium in `public/data/premium.csv`.</p>
    </section>
  )
}
