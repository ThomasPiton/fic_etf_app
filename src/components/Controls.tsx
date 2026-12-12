import { ETFS, type EtfId, type EtfParams } from '../data'

interface Props {
  etf: EtfId
  onEtf: (e: EtfId) => void
  params: EtfParams
  duration: number
  spreadDuration: number
  onDuration: (v: number) => void
  onSpreadDuration: (v: number) => void
  onReset: () => void
}

function NumberField({ label, value, onChange, disabled }: { label: string; value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        step="0.1"
        min="0"
        max="30"
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const v = Number(e.target.value)
          if (Number.isFinite(v) && v >= 0 && v <= 30) onChange(v)
        }}
      />
    </label>
  )
}

export function Controls(p: Props) {
  const isCredit = p.params.spreadSeries !== null
  return (
    <div className="controls">
      <div className="segmented" role="tablist" aria-label="ETF">
        {ETFS.map((e) => (
          <button key={e} role="tab" aria-selected={e === p.etf} className={e === p.etf ? 'active' : ''} onClick={() => p.onEtf(e)}>
            {e}
          </button>
        ))}
      </div>
      <span className="etf-name">{p.params.name}</span>
      <NumberField label="Duration" value={p.duration} onChange={p.onDuration} />
      <NumberField label="Spread duration" value={isCredit ? p.spreadDuration : 0} onChange={p.onSpreadDuration} disabled={!isCredit} />
      <button className="link" onClick={p.onReset}>Reset to factsheet</button>
    </div>
  )
}
