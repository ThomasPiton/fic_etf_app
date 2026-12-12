import { useEffect, useMemo, useState } from 'react'
import { BENCH_COLOR, Highcharts } from '../../chartTheme'
import HighchartsReact from '../../HighchartsReact'

interface EtfHoldings {
  name: string
  asOf: string
  securities: number
  duration: number | null
  ytm: number | null
  ytw: number | null
  coupon: number | null
  maturity: number | null
  cashWeight: number
  sectors: [string, number][]
  maturityBuckets: [string, number][]
  locations: [string, number][]
  top10: { name: string; sector: string; w: number; maturityDate: string; coupon: number | null; ytm: number | null; duration: number | null }[]
}

const f = (v: number | null, d = 2, suffix = '') => (v == null ? 'n/a' : `${v.toFixed(d)}${suffix}`)

export function Holdings({ bench, selection, colorOf }: { bench: string; selection: string[]; colorOf: (t: string) => string }) {
  const [data, setData] = useState<Record<string, EtfHoldings> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/holdings.json`)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((j) => setData(j.etfs))
      .catch((e: Error) => setError(e.message))
  }, [])

  const shown = useMemo(() => (data ? [...selection, bench].filter((t) => t in data) : []), [data, selection, bench])
  const color = (t: string) => (t === bench ? BENCH_COLOR : colorOf(t))
  const focus = pick && shown.includes(pick) ? pick : shown[0]

  const maturityOptions = useMemo<Highcharts.Options | null>(() => {
    if (!data || !shown.length) return null
    const buckets = data[shown[0]].maturityBuckets.map(([b]) => b)
    return {
      chart: { type: 'column', height: 360 },
      title: { text: 'Maturity profile', align: 'left' },
      subtitle: { text: '% of market value by years to maturity', align: 'left' },
      xAxis: { categories: buckets },
      yAxis: { title: { text: '% of fund' }, labels: { format: '{value}%' }, max: 100, endOnTick: false },
      tooltip: { shared: true, valueDecimals: 1, valueSuffix: '%' },
      plotOptions: { column: { groupPadding: 0.12, pointPadding: 0.02, borderWidth: 0, borderRadius: 2 } },
      series: shown.map((t) => ({ type: 'column' as const, name: t === bench ? `${t} (benchmark)` : t, color: t === bench ? BENCH_COLOR : colorOf(t), data: data[t].maturityBuckets.map(([, w]) => w) })),
    }
  }, [data, shown, bench, colorOf])

  const sectorOptions = useMemo<Highcharts.Options | null>(() => {
    if (!data || !focus) return null
    const s = data[focus].sectors
    return {
      chart: { type: 'bar', height: 60 + 28 * s.length },
      title: { text: `${focus}: sector breakdown`, align: 'left' },
      xAxis: { categories: s.map(([k]) => k) },
      yAxis: { title: { text: '% of fund' }, labels: { format: '{value}%' } },
      legend: { enabled: false },
      tooltip: { valueDecimals: 1, valueSuffix: '%' },
      plotOptions: { bar: { borderRadius: 2, borderWidth: 0, dataLabels: { enabled: true, format: '{y:.1f}%', style: { textOutline: 'none', fontWeight: '400' } } } },
      series: [{ type: 'bar' as const, name: focus, color: focus === bench ? BENCH_COLOR : colorOf(focus), data: s.map(([, w]) => w) }],
    }
  }, [data, focus, bench, colorOf])

  if (error) return <p className="muted">Holdings data not available ({error}).</p>
  if (!data) return <p className="muted">Loading holdings…</p>
  if (!shown.length) return <p className="muted">Holdings are available for {Object.keys(data).join(', ')}: add one of them to the comparison.</p>

  return (
    <>
      <p className="muted small">Snapshot of fund holdings as of {data[shown[0]].asOf} (iShares). Available for {Object.keys(data).join(', ')}; averages are market-value weighted over bonds, excluding cash.</p>
      <div className="table-scroll">
        <table className="data stats">
          <thead><tr><th>ETF</th><th>Bonds</th><th>Duration</th><th>YTM</th><th>Yield to worst</th><th>Coupon</th><th>Avg maturity</th><th>Cash &amp; other</th></tr></thead>
          <tbody>
            {shown.map((t) => {
              const e = data[t]
              return (
                <tr key={t} className={t === bench ? 'bench' : ''}>
                  <td><i className="swatch" style={{ background: color(t) }} />{t}</td>
                  <td>{e.securities.toLocaleString('en-US')}</td>
                  <td>{f(e.duration)}</td>
                  <td>{f(e.ytm, 2, '%')}</td>
                  <td>{f(e.ytw, 2, '%')}</td>
                  <td>{f(e.coupon, 2, '%')}</td>
                  <td>{f(e.maturity, 1, 'y')}</td>
                  <td>{f(e.cashWeight, 1, '%')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {maturityOptions && <HighchartsReact highcharts={Highcharts} options={maturityOptions} />}
      <label className="field inline">
        <span>Detail for</span>
        <select value={focus} onChange={(e) => setPick(e.target.value)}>
          {shown.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <div className="two-col">
        {sectorOptions && <div><HighchartsReact highcharts={Highcharts} options={sectorOptions} /></div>}
        <div>
          <h3 className="small-title">{focus}: top 10 holdings</h3>
          <table className="data">
            <thead><tr><th>Name</th><th>Weight</th><th>Maturity</th><th>Coupon</th><th>YTM</th><th>Dur.</th></tr></thead>
            <tbody>
              {data[focus].top10.map((h, i) => (
                <tr key={i}><td>{h.name}</td><td>{h.w.toFixed(2)}%</td><td className="nowrap">{h.maturityDate}</td><td>{f(h.coupon)}</td><td>{f(h.ytm)}</td><td>{f(h.duration)}</td></tr>
              ))}
            </tbody>
          </table>
          <h3 className="small-title">Country of risk</h3>
          <table className="data">
            <tbody>{data[focus].locations.map(([k, w]) => <tr key={k}><td>{k}</td><td>{w.toFixed(1)}%</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </>
  )
}
