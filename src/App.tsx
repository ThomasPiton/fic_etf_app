import { useEffect, useMemo, useState } from 'react'
import { Controls } from './components/Controls'
import { CumulativeChart } from './components/CumulativeChart'
import { DailyChart, type MarketEvent } from './components/DailyChart'
import { DurationsChart } from './components/DurationsChart'
import { Analysis } from './components/Analysis'
import { BenchmarkPage } from './components/benchmark/BenchmarkPage'
import { RiskPage } from './components/risk/RiskPage'
import { Methodology } from './components/Methodology'
import { PremiumView } from './components/PremiumView'
import { loadDataset, type Dataset, type EtfId } from './data'
import { alignEtf, empiricalDurations, premiumAnalysis, runDecomposition } from './model'

type Tab = 'overview' | 'covid' | 'hikes' | 'durations' | 'premium' | 'analysis' | 'method'
type Page = 'decomposer' | 'benchmark' | 'risk'
const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'covid', label: 'March 2020 stress' },
  { id: 'hikes', label: '2022 rate shock' },
  { id: 'durations', label: 'Empirical durations' },
  { id: 'premium', label: 'Premium / discount' },
  { id: 'analysis', label: 'Analysis note' },
  { id: 'method', label: 'Methodology' },
]

const COVID_EVENTS: MarketEvent[] = [
  { date: '2020-03-03', label: 'Fed −50bp' },
  { date: '2020-03-15', label: 'Fed to zero + QE' },
  { date: '2020-03-23', label: 'Fed credit facilities (ETF buying)' },
  { date: '2020-04-09', label: 'Facilities extended to HY' },
]
const HIKE_EVENTS: MarketEvent[] = [
  { date: '2022-03-16', label: 'First hike' },
  { date: '2022-06-15', label: '+75bp' },
  { date: '2022-09-21', label: '+75bp' },
  { date: '2022-11-02', label: '+75bp' },
]

export default function App() {
  const [data, setData] = useState<Dataset | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [page, setPageState] = useState<Page>(() => (window.location.hash === '#benchmark' ? 'benchmark' : window.location.hash === '#risk' ? 'risk' : 'decomposer'))
  const [tab, setTabState] = useState<Tab>(() => {
    const h = window.location.hash.slice(1)
    return TABS.some((t) => t.id === h) ? (h as Tab) : 'overview'
  })
  const setTab = (t: Tab) => {
    setTabState(t)
    history.replaceState(null, '', `#${t}`)
  }
  const setPage = (p: Page) => {
    setPageState(p)
    history.replaceState(null, '', p === 'decomposer' ? `#${tab}` : `#${p}`)
  }
  const [etf, setEtf] = useState<EtfId>('LQD')
  const [overrides, setOverrides] = useState<Partial<Record<EtfId, { d?: number; sd?: number }>>>({})
  const [regWindow, setRegWindow] = useState(60)

  useEffect(() => {
    loadDataset().then(setData).catch((e: Error) => setError(e.message))
  }, [])

  const aligned = useMemo(() => (data ? alignEtf(data, etf) : null), [data, etf])
  const params = data?.params[etf]
  const duration = overrides[etf]?.d ?? params?.duration ?? 0
  const spreadDuration = overrides[etf]?.sd ?? params?.spreadDuration ?? 0
  const hasSpread = !!aligned?.oas
  const d = useMemo(() => (aligned ? runDecomposition(aligned, duration, spreadDuration) : null), [aligned, duration, spreadDuration])
  const prem = useMemo(() => (data && d && tab === 'premium' ? premiumAnalysis(data, etf, d) : null), [data, d, etf, tab])
  const emp = useMemo(() => (d && tab === 'durations' ? empiricalDurations(d, hasSpread, regWindow) : null), [d, hasSpread, regWindow, tab])

  const header = (
    <header>
      <h1>Bond ETF Lab</h1>
      <p className="muted">
        {page === 'decomposer'
          ? "Where does a bond ETF's daily return come from? Rates, credit spread, carry, and what is left: liquidity and premium / discount to NAV."
          : page === 'benchmark'
            ? 'Risk and return of 14 US bond ETFs against a benchmark of your choice, since 2007.'
            : 'Duration, convexity, spread and curve risk measured from market data, with shock scenarios and hedge ratios.'}
      </p>
      <nav className="pages">
        <button className={page === 'decomposer' ? 'active' : ''} onClick={() => setPage('decomposer')}>Performance decomposer</button>
        <button className={page === 'benchmark' ? 'active' : ''} onClick={() => setPage('benchmark')}>ETF vs benchmark</button>
        <button className={page === 'risk' ? 'active' : ''} onClick={() => setPage('risk')}>Rates &amp; credit risk</button>
      </nav>
    </header>
  )
  if (page === 'risk') return <main>{header}<RiskPage /><footer className="muted">Prices: Yahoo Finance adjusted closes. Yields: FRED. Spreads: ICE BofA via FRED. All frozen in the repository. Not investment advice.</footer></main>
  if (page === 'benchmark') return <main>{header}<BenchmarkPage /><footer className="muted">Prices: Yahoo Finance adjusted closes, frozen in the repository. Not investment advice.</footer></main>

  if (error) return <main><h1>Bond ETF Performance Decomposer</h1><p className="error">Data could not be loaded: {error}</p></main>
  if (!data || !params || !d) return <main><p className="muted">Loading data…</p></main>

  const setOverride = (patch: { d?: number; sd?: number }) => setOverrides((o) => ({ ...o, [etf]: { ...o[etf], ...patch } }))

  return (
    <main>
      {header}
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'active' : ''} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </nav>
      {tab !== 'method' && tab !== 'analysis' && (
        <Controls
          etf={etf}
          onEtf={setEtf}
          params={params}
          duration={duration}
          spreadDuration={spreadDuration}
          onDuration={(v) => setOverride({ d: v })}
          onSpreadDuration={(v) => setOverride({ sd: v })}
          onReset={() => setOverrides((o) => ({ ...o, [etf]: {} }))}
        />
      )}
      {d.dates.length < 2 && tab !== 'method' && tab !== 'analysis' && <p className="error">Not enough overlapping data for {etf}.</p>}
      {tab === 'overview' && <CumulativeChart d={d} etf={etf} hasSpread={hasSpread} />}
      {tab === 'covid' && <DailyChart d={d} etf={etf} from="2020-02-14" to="2020-04-30" title="March 2020 stress" events={COVID_EVENTS} hasSpread={hasSpread} />}
      {tab === 'hikes' && <DailyChart d={d} etf={etf} from="2022-01-03" to="2022-12-30" title="2022 rate shock" events={HIKE_EVENTS} hasSpread={hasSpread} />}
      {tab === 'durations' && emp && (
        <>
          <label className="field slider">
            <span>Regression window: {regWindow} days</span>
            <input type="range" min={20} max={250} step={5} value={regWindow} onChange={(e) => setRegWindow(Number(e.target.value))} />
          </label>
          <DurationsChart e={emp} etf={etf} duration={duration} spreadDuration={spreadDuration} window={regWindow} />
        </>
      )}
      {tab === 'premium' && (prem ? <PremiumView p={prem} etf={etf} /> : <p className="muted">No NAV history for {etf}: premium data is available for LQD, HYG and TLT.</p>)}
      {tab === 'analysis' && <Analysis />}
      {tab === 'method' && <Methodology spreadsNote={data.spreadsNote} />}
      <footer className="muted">Data frozen as of {data.prices.dates[data.prices.dates.length - 1]}. Not investment advice.</footer>
    </main>
  )
}
