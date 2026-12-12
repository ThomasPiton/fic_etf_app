import { useCallback, useEffect, useMemo, useState } from 'react'
import { SERIES_SLOTS } from '../../chartTheme'
import type { Range } from '../../benchmark/compute'
import type { Frequency } from '../../lib/stats'
import { loadRiskData, panel, riskRow, type RiskData, type RiskRow, type Tenor } from '../../risk/compute'
import { Card } from '../Card'
import { CarryMap, CurveExposure, DurationVsYield, HedgeBacktest, RollingDuration, ScenarioCurves, ScenarioGrid, type ConvexitySource, type ScenarioSettings } from './RiskCharts'
import { RiskTable } from './RiskTable'

const MAX_SELECTION = SERIES_SLOTS.length
const DEFAULT_SELECTION = ['LQD', 'HYG', 'TLT', 'IEF', 'MBB', 'EMB']
const TENORS: { id: Tenor; label: string }[] = [
  { id: 'DGS2', label: '2y' }, { id: 'DGS5', label: '5y' }, { id: 'DGS10', label: '10y' }, { id: 'DGS30', label: '30y' },
]
const DEFAULT_WINDOW: Record<'daily' | 'weekly', number> = { daily: 126, weekly: 52 }
const HORIZONS = [{ v: 0, label: 'Instant' }, { v: 0.25, label: '3M' }, { v: 0.5, label: '6M' }, { v: 1, label: '12M' }]
const HEDGES = ['SHY', 'IEF', 'TLT', 'AGG']

function shiftYears(date: string, years: number) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCFullYear(d.getUTCFullYear() - years)
  return d.toISOString().slice(0, 10)
}

export function RiskPage() {
  const [rd, setRd] = useState<RiskData | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { loadRiskData().then(setRd).catch((e: Error) => setError(e.message)) }, [])
  if (error) return <p className="error">Data could not be loaded: {error}</p>
  if (!rd) return <p className="muted">Loading data…</p>
  return <Loaded rd={rd} />
}

function Loaded({ rd }: { rd: RiskData }) {
  const u = rd.u
  const last = rd.rates.dates[rd.rates.dates.length - 1] < u.lastDate ? rd.rates.dates[rd.rates.dates.length - 1] : u.lastDate
  const presets: { id: string; label: string; range: Range }[] = useMemo(() => [
    { id: 'all', label: 'Since 2019', range: { from: rd.firstDate, to: last } },
    { id: '3y', label: '3Y', range: { from: shiftYears(last, 3), to: last } },
    { id: '2022', label: '2022 hikes', range: { from: '2022-01-01', to: '2022-12-31' } },
    { id: 'ice', label: 'Since Dec 2023', range: { from: '2023-12-12', to: last } },
  ], [rd.firstDate, last])
  const [preset, setPreset] = useState('all')
  const range = presets.find((p) => p.id === preset)!.range
  const [freq, setFreqState] = useState<'daily' | 'weekly'>('weekly')
  const [window, setWindow] = useState(DEFAULT_WINDOW.weekly)
  const setFreq = (f: 'daily' | 'weekly') => { setFreqState(f); setWindow(DEFAULT_WINDOW[f]) }
  const [tenor, setTenor] = useState<Tenor>('DGS10')
  const tenorLabel = TENORS.find((t) => t.id === tenor)!.label
  const [slots, setSlots] = useState<Record<string, number>>(() => Object.fromEntries(DEFAULT_SELECTION.map((t, i) => [t, i])))
  const selection = useMemo(() => Object.keys(slots).sort((a, b) => slots[a] - slots[b]), [slots])
  const colorOf = useCallback((t: string) => SERIES_SLOTS[slots[t] ?? 0], [slots])
  const [message, setMessage] = useState<string | null>(null)
  const [measure, setMeasure] = useState<'duration' | 'spread'>('duration')
  const [settings, setSettings] = useState<ScenarioSettings>({ horizon: 0, relSpread: 0, convexity: 'drift' })
  const [focus, setFocus] = useState('LQD')
  const [target, setTarget] = useState('LQD')
  const [hedge, setHedge] = useState('IEF')
  const [notional, setNotional] = useState(10_000_000)

  const p = useMemo(() => panel(rd, u.tickers, range, freq as Frequency, tenor), [rd, u.tickers, range, freq, tenor])
  const allRows = useMemo(() => u.tickers.map((_, i) => riskRow(rd, p, i, freq, window)).filter((r): r is RiskRow => r != null), [rd, p, u.tickers, freq, window])
  const rows = useMemo(() => selection.map((t) => allRows.find((r) => r.ticker === t)).filter((r): r is RiskRow => r != null), [selection, allRows])
  const rowOf = (t: string) => allRows.find((r) => r.ticker === t)

  const toggle = (t: string) => {
    setMessage(null)
    if (t in slots) {
      const rest = { ...slots }
      delete rest[t]
      setSlots(rest)
      return
    }
    if (selection.length >= MAX_SELECTION) { setMessage(`At most ${MAX_SELECTION} ETFs at a time: remove one first.`); return }
    const used = new Set(selection.map((x) => slots[x]))
    const free = SERIES_SLOTS.findIndex((_, i) => !used.has(i))
    setSlots({ ...slots, [t]: free < 0 ? 0 : free })
  }
  const focusRow = rowOf(selection.includes(focus) ? focus : selection[0] ?? 'LQD')
  const rowT = rowOf(target), rowH = rowOf(hedge)
  const base = { rd, p, rows, colorOf }
  const periods = freq === 'daily' ? 'days' : 'weeks'

  return (
    <div className="bench-page">
      <section className="panel controls-grid sticky">
        <div className="field">
          <span>Period</span>
          <div className="segmented">{presets.map((x) => <button key={x.id} className={preset === x.id ? 'active' : ''} onClick={() => setPreset(x.id)}>{x.label}</button>)}</div>
        </div>
        <div className="field">
          <span>Returns</span>
          <div className="segmented">{(['daily', 'weekly'] as const).map((f) => <button key={f} className={freq === f ? 'active' : ''} onClick={() => setFreq(f)}>{f === 'daily' ? 'Daily' : 'Weekly'}</button>)}</div>
        </div>
        <div className="field">
          <span>Rate factor (Treasury)</span>
          <div className="segmented">{TENORS.map((t) => <button key={t.id} className={tenor === t.id ? 'active' : ''} onClick={() => setTenor(t.id)}>{t.label}</button>)}</div>
        </div>
        <label className="field slider">
          <span>Rolling window: {window} {periods}</span>
          <input type="range" min={freq === 'daily' ? 40 : 13} max={freq === 'daily' ? 504 : 156} value={window} onChange={(e) => setWindow(Number(e.target.value))} />
        </label>
      </section>

      <section className="panel">
        <div className="field"><span>ETFs ({selection.length}/{MAX_SELECTION})</span></div>
        <div className="chips">
          {u.tickers.map((t) => {
            const on = selection.includes(t)
            return (
              <button key={t} className={`chip ${on ? 'on' : ''}`} style={on ? { borderColor: colorOf(t), boxShadow: `inset 4px 0 0 ${colorOf(t)}` } : undefined} title={u.meta.etfs[t].name} onClick={() => toggle(t)}>
                {t}<small>{u.meta.etfs[t].category}</small>
              </button>
            )
          })}
        </div>
        {message && <p className="error small">{message}</p>}
        <p className="muted small">Period: {p.dates[0]} → {p.dates[p.dates.length - 1]}, {p.dy.length} {freq} observations. Treasury yields: FRED constant maturity. Spreads: ICE BofA OAS (Moody's proxy before Dec 2023).</p>
      </section>

      {rows.length === 0 ? <p className="muted">Select at least one ETF.</p> : (
        <>
          <Card title="Risk summary" note="Everything a trader needs to size and hedge a position: rate and spread sensitivities, carry, and return per unit of risk. Click a header to sort.">
            <RiskTable rows={rows} colorOf={colorOf} tenorLabel={tenorLabel} />
          </Card>

          <Card
            title={measure === 'duration' ? 'Rolling empirical duration' : 'Rolling empirical spread duration'}
            note={`Regression on the last ${window} ${periods}. Durations are not constant: they move with the level of rates, prepayments, calls and index rebalancing.`}
            tools={<div className="segmented"><button className={measure === 'duration' ? 'active' : ''} onClick={() => setMeasure('duration')}>Rate</button><button className={measure === 'spread' ? 'active' : ''} onClick={() => setMeasure('spread')}>Spread (credit ETFs)</button></div>}
          >
            <RollingDuration {...base} window={window} measure={measure} />
          </Card>

          <div className="two-col">
            <Card title="Convexity: duration vs yield level" note={<>Each dot is a rolling window. A rising line means duration <b>extends</b> when yields rise: negative convexity (mortgage prepayments slow down, high-yield calls go away). A falling line is the positive convexity of plain Treasuries. Label: years of duration per +1% of yield.</>}>
              <DurationVsYield {...base} window={window} tenorLabel={tenorLabel} />
            </Card>
            <Card title="Carry vs rate risk" note="TTM yield against duration. Dashed lines: carry cushion, the yearly yield rise the carry absorbs (yield / duration). Above a line = more carry per unit of duration. Grey: ETFs not selected.">
              <CarryMap rows={rows} allRows={allRows} colorOf={colorOf} />
            </Card>
          </div>

          <Card
            title="Shock scenarios"
            note="Total return = −D·Δy + ½·C·Δy² − SD·Δspread + carry × horizon. The spread move is relative to today's OAS (DTS logic): +25% is +24bp for IG but +94bp for HY. Treasuries, MBS, TIPS and munis get no spread shock."
            tools={
              <div className="row">
                <div className="field"><span>Horizon (carry)</span><div className="segmented">{HORIZONS.map((h) => <button key={h.v} className={settings.horizon === h.v ? 'active' : ''} onClick={() => setSettings((s) => ({ ...s, horizon: h.v }))}>{h.label}</button>)}</div></div>
                <label className="field slider"><span>Spread change: {settings.relSpread >= 0 ? '+' : ''}{(settings.relSpread * 100).toFixed(0)}% of OAS</span><input type="range" min={-50} max={150} step={5} value={settings.relSpread * 100} onChange={(e) => setSettings((s) => ({ ...s, relSpread: Number(e.target.value) / 100 }))} /></label>
                <div className="field"><span>Convexity</span><div className="segmented">{([['drift', 'Drift-implied'], ['regression', 'Regression'], ['none', 'None']] as [ConvexitySource, string][]).map(([v, l]) => <button key={v} className={settings.convexity === v ? 'active' : ''} onClick={() => setSettings((s) => ({ ...s, convexity: v }))}>{l}</button>)}</div></div>
              </div>
            }
          >
            <ScenarioCurves rows={rows} colorOf={colorOf} settings={settings} />
            {focusRow && (
              <>
                <div className="row">
                  <h3 className="small-title">Scenario grid, {settings.horizon ? `${HORIZONS.find((h) => h.v === settings.horizon)!.label} horizon` : 'instant'}</h3>
                  <select value={focusRow.ticker} onChange={(e) => setFocus(e.target.value)}>{rows.map((r) => <option key={r.ticker} value={r.ticker}>{r.ticker}</option>)}</select>
                </div>
                <ScenarioGrid row={focusRow} settings={settings} />
              </>
            )}
          </Card>

          <Card title="Curve exposure" note={`Price change for a parallel +10bp move against a 10bp 2s10s steepening that leaves the ${tenorLabel} unchanged (the 2y falls). Short-dated funds gain from a steepener, long-dated ones barely notice or lose. From r = a + bL·Δy${tenorLabel} + bS·Δ(10y − 2y).`}>
            <CurveExposure rows={rows} colorOf={colorOf} tenorLabel={tenorLabel} />
          </Card>

          <Card
            title="Hedge calculator"
            note="How much of a Treasury (or aggregate) ETF to short against a long position, and how well it would have worked. Rate hedges work for rate risk only: a credit ETF keeps its spread risk."
            tools={
              <div className="row">
                <label className="field"><span>Long</span><select value={target} onChange={(e) => setTarget(e.target.value)}>{u.tickers.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
                <label className="field"><span>Hedge with</span><select value={hedge} onChange={(e) => setHedge(e.target.value)}>{HEDGES.filter((t) => t !== target).map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
                <label className="field"><span>Notional, $</span><input type="number" min={0} step={1_000_000} value={notional} onChange={(e) => setNotional(Math.max(0, Number(e.target.value)))} /></label>
              </div>
            }
          >
            {rowT && rowH && hedge !== target
              ? (
                <>
                  <p className="small">
                    Long ${notional.toLocaleString('en-US')} of {target}: DV01 ${Math.round(rowT.dv01 * notional / 1e6).toLocaleString('en-US')} per bp.
                    {' '}{hedge} DV01 is ${Math.round(rowH.dv01 * notional / 1e6).toLocaleString('en-US')} for the same notional, so a duration-neutral hedge sells {(rowT.duration / rowH.duration).toFixed(2)}× the notional.
                  </p>
                  <HedgeBacktest p={p} target={target} hedge={hedge} rowT={rowT} rowH={rowH} window={window} freq={freq} notional={notional} />
                </>
              )
              : <p className="muted">Choose a hedge different from the position.</p>}
          </Card>
        </>
      )}
    </div>
  )
}
