import { parseCsv, type Table } from './lib/csv'

export type EtfId = 'LQD' | 'HYG' | 'TLT' | 'IEF'
export const ETFS: EtfId[] = ['LQD', 'HYG', 'TLT', 'IEF']

export interface EtfParams {
  name: string
  duration: number
  spreadDuration: number
  /** column of spreads.csv used as this ETF's credit spread, null for Treasury ETFs */
  spreadSeries: string | null
}

export interface Dataset {
  prices: Table
  rates: Table
  spreads: Table
  params: Record<EtfId, EtfParams>
  spreadsNote: string
}

async function fetchText(file: string): Promise<string> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${file}`)
  if (!res.ok) throw new Error(`Could not load data/${file} (HTTP ${res.status})`)
  return res.text()
}

export async function loadDataset(): Promise<Dataset> {
  const [prices, rates, spreads, params] = await Promise.all([
    fetchText('prices.csv').then(parseCsv),
    fetchText('rates.csv').then(parseCsv),
    fetchText('spreads.csv').then(parseCsv),
    fetchText('etf_params.json').then((t) => JSON.parse(t)),
  ])
  return { prices, rates, spreads, params: params.etfs, spreadsNote: params.spreadsNote ?? '' }
}
