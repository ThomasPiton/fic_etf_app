import { useCallback, useEffect, useMemo, useState } from 'react'
import { SERIES_SLOTS } from '../../chartTheme'
import { loadUniverse, type Range, type Universe } from '../../benchmark/compute'
import type { Frequency } from '../../lib/stats'
import type { ReactNode } from 'react'
import { CalendarReturns, CorrelationHeatmap, CumulativePerf, DistributionCurves, DrawdownChart, RegressionScatter, RollingChart, YearlyBoxPlot } from './Charts'
import { Holdings } from './Holdings'
import { StatsTable } from './StatsTable'

const MAX_SELECTION = SERIES_SLOTS.length
const DEFAULT_WINDOW: Record<Frequency, number> = { daily: 126, weekly: 26, monthly: 24 }
const PRESETS: { id: string; label: string; years: number | null }[] = [
  { id: '1y', label: '1Y', years: 1 },
  { id: '3y', label: '3Y', years: 3 },
  { id: '5y', label: '5Y', years: 5 },
  { id: '10y', label: '10Y', years: 10 },
  { id: 'all', label: 'Since 2007', years: null },
]

function shiftYears(date: string, years: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCFullYear(d.getUTCFullYear() - years)
  return d.toISOString().slice(0, 10)
}

function Card({ title, note, tools, children }: { title: string; note?: string; tools?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <div className="card-head">
        <div><h2>{title}</h2>{note && <p className="muted small">{note}</p>}</div>
        {tools && <div className="card-tools">{tools}</div>}
      </div>
      {children}
    </section>
  )
}

export function BenchmarkPage() {
  const [u, setU] = useState<Universe | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { loadUniverse().then(setU).catch((e: Error) => setError(e.message)) }, [])
  if (error) return <p className="error">Data could not be loaded: {error}</p>
  if (!u) return <p className="muted">Loading data…</p>
  return <Loaded u={u} />
}

function Loaded({ u }: { u: Universe }) {
  const [bench, setBench] = useState(u.meta.defaultBenchmark)
  // slot map keeps each ETF's colour stable while the selection changes
  const [slots, setSlots] = useState<Record<string, number>>(() => Object.fromEntries(u.meta.defaultSelection.map((t, i) => [t, i])))
  const selection = useMemo(() => Object.keys(slots).filter((t) => t !== bench).sort((a, b) => slots[a] - slots[b]), [slots, bench])
  const [preset, setPreset] = useState('10y')
  const [custom, setCustom] = useState<Range>({ from: '2007-01-03', to: u.lastDate })
  const [freq, setFreqState] = useState<Frequency>('monthly')
  const [window, setWindow] = useState(DEFAULT_WINDOW.monthly)
  const [metric, setMetric] = useState<'beta' | 'corr'>('beta')
  const [focus, setFocus] = useState<string>(u.meta.defaultSelection[0])
  const [lastYears, setLastYears] = useState<number | null>(8)
  const [distYear, setDistYear] = useState<number | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const range: Range = useMemo(() => {
    const p = PRESETS.find((x) => x.id === preset)
    if (!p) return custom
    return { from: p.years ? shiftYears(u.lastDate, p.years) : u.table.dates[0], to: u.lastDate }
  }, [preset, custom, u])

  const colorOf = useCallback((t: string) => SERIES_SLOTS[slots[t] ?? 0], [slots])
  const setFreq = (f: Frequency) => { setFreqState(f); setWindow(DEFAULT_WINDOW[f]) }
  const hasData = (t: string) => u.firstDate[t] <= range.to

  const toggle = (t: string) => {
    setMessage(null)
    if (t in slots) {
      const rest = { ...slots }
      delete rest[t]
      setSlots(rest)
      return
    }
    if (selection.length >= MAX_SELECTION) {
      setMessage(`At most ${MAX_SELECTION} ETFs at a time: remove one first.`)
      return
    }
    const used = new Set(selection.map((x) => slots[x]))
    const free = SERIES_SLOTS.findIndex((_, i) => !used.has(i))
    setSlots({ ...slots, [t]: free < 0 ? 0 : free })
  }
  const focusTicker = selection.includes(focus) ? focus : selection[0]
  const yearsInRange = useMemo(() => {
    const out: number[] = []
    for (let y = Number(range.from.slice(0, 4)); y <= Number(range.to.slice(0, 4)); y++) out.push(y)
    return out.reverse()
  }, [range])
  const props = { u, bench, selection, colorOf, range, freq }

  return (
    <div className="bench-page">
      <section className="panel controls-grid sticky">
        <label className="field">
          <span>Benchmark</span>
          <select value={bench} onChange={(e) => setBench(e.target.value)}>
            {u.tickers.map((t) => <option key={t} value={t}>{t} · {u.meta.etfs[t].name}</option>)}
          </select>
        </label>
        <div className="field">
          <span>Period</span>
          <div className="segmented">
            {PRESETS.map((p) => <button key={p.id} className={preset === p.id ? 'active' : ''} onClick={() => setPreset(p.id)}>{p.label}</button>)}
            <button className={preset === 'custom' ? 'active' : ''} onClick={() => setPreset('custom')}>Custom</button>
          </div>
          {preset === 'custom' && (
            <div className="dates">
              <input type="date" value={custom.from} min="2007-01-03" max={custom.to} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, from: e.target.value }))} />
              <span>→</span>
              <input type="date" value={custom.to} min={custom.from} max={u.lastDate} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, to: e.target.value }))} />
            </div>
          )}
        </div>
        <div className="field">
          <span>Return frequency</span>
          <div className="segmented">
            {(['daily', 'weekly', 'monthly'] as Frequency[]).map((f) => <button key={f} className={freq === f ? 'active' : ''} onClick={() => setFreq(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="field"><span>Compare ({selection.length}/{MAX_SELECTION})</span></div>
        <div className="chips">
          {u.tickers.filter((t) => t !== bench).map((t) => {
            const on = selection.includes(t)
            return (
              <button
                key={t}
                className={`chip ${on ? 'on' : ''}`}
                style={on ? { borderColor: colorOf(t), boxShadow: `inset 4px 0 0 ${colorOf(t)}` } : undefined}
                disabled={!hasData(t)}
                title={hasData(t) ? `${u.meta.etfs[t].name} (${u.meta.etfs[t].category}), since ${u.firstDate[t]}` : `No data before ${u.firstDate[t]}`}
                onClick={() => toggle(t)}
              >
                {t}<small>{u.meta.etfs[t].category}</small>
              </button>
            )
          })}
        </div>
        {message && <p className="error small">{message}</p>}
        <p className="muted small">Period: {range.from} → {range.to}. ETFs launched later start at their first trading day.</p>
      </section>

      {selection.length === 0 ? <p className="muted">Select at least one ETF to compare.</p> : (
        <>
          <Card title="Risk and return" note="Click a column to sort. Returns, volatility, correlation and capture ratios in %.">
            <StatsTable {...props} />
          </Card>
          <Card title="Performance" note="Cumulative total return, rebased to 0% at the start of the visible window (use the navigator to zoom)."><CumulativePerf {...props} /></Card>
          <Card title="Calendar-year returns" note="* partial year: fund launch, period start or year to date."><CalendarReturns {...props} /></Card>
          <Card
            title="Return distribution"
            note="Kernel density of daily returns (x axis clipped to the 0.5–99.5 percentiles). Fat tails and skew matter more than volatility in a stress."
            tools={
              <label className="field inline">
                <span>Year</span>
                <select value={distYear ?? ''} onChange={(e) => setDistYear(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">Whole period</option>
                  {yearsInRange.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </label>
            }
          >
            <DistributionCurves {...props} year={distYear && yearsInRange.includes(distYear) ? distYear : null} />
          </Card>
          <Card
            title="Daily returns by year"
            tools={
              <div className="segmented">
                {[5, 8, null].map((n) => <button key={String(n)} className={lastYears === n ? 'active' : ''} onClick={() => setLastYears(n)}>{n ? `Last ${n}` : 'All'}</button>)}
              </div>
            }
          >
            <YearlyBoxPlot {...props} lastYears={lastYears} />
          </Card>
          <Card title="Drawdowns" note="Loss from the running peak of total return."><DrawdownChart {...props} /></Card>
          <Card
            title={`Rolling ${metric === 'beta' ? 'beta' : 'correlation'} vs ${bench}`}
            tools={
              <div className="row">
                <div className="segmented">
                  <button className={metric === 'beta' ? 'active' : ''} onClick={() => setMetric('beta')}>Beta</button>
                  <button className={metric === 'corr' ? 'active' : ''} onClick={() => setMetric('corr')}>Correlation</button>
                </div>
                <label className="field slider">
                  <span>Window: {window} {freq === 'daily' ? 'days' : freq === 'weekly' ? 'weeks' : 'months'}</span>
                  <input type="range" min={freq === 'monthly' ? 6 : 10} max={freq === 'daily' ? 504 : freq === 'weekly' ? 104 : 60} value={window} onChange={(e) => setWindow(Number(e.target.value))} />
                </label>
              </div>
            }
          >
            <RollingChart {...props} window={window} metric={metric} />
          </Card>
          <div className="two-col">
            <Card title="Correlation matrix" note="Red: negative, grey: none, blue: positive."><CorrelationHeatmap {...props} /></Card>
            <Card
              title="Regression vs benchmark"
              tools={
                <select value={focusTicker} onChange={(e) => setFocus(e.target.value)}>
                  {selection.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              }
            >
              <RegressionScatter {...props} focus={focusTicker} />
            </Card>
          </div>
          <Card title="Portfolio composition"><Holdings bench={bench} selection={selection} colorOf={colorOf} /></Card>
        </>
      )}
    </div>
  )
}
