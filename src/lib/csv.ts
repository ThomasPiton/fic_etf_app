import Papa from 'papaparse'

/** Column-oriented table: one date axis, numeric columns with null for missing values. */
export interface Table {
  dates: string[]
  cols: Record<string, (number | null)[]>
}

/** Parse a "date,col1,col2..." CSV. Empty cells and FRED's "." become null. */
export function parseCsv(text: string): Table {
  const { data, errors } = Papa.parse<string[]>(text.trim(), { skipEmptyLines: true })
  if (errors.length) throw new Error(`CSV parse error: ${errors[0].message}`)
  const [header, ...rows] = data
  if (!header || header.length < 2) throw new Error('CSV must have a date column and at least one value column')
  const names = header.slice(1)
  const table: Table = { dates: [], cols: Object.fromEntries(names.map((n) => [n, []])) }
  for (const row of rows) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row[0])) throw new Error(`Invalid date "${row[0]}"`)
    table.dates.push(row[0])
    names.forEach((n, j) => {
      const raw = (row[j + 1] ?? '').trim()
      const v = raw === '' || raw === '.' ? null : Number(raw)
      table.cols[n].push(v === null || Number.isNaN(v) ? null : v)
    })
  }
  return table
}

/**
 * Inner join several tables on date, keeping only dates where every requested column is present.
 * Returns plain number arrays (no nulls) sorted by date.
 */
export function alignTables(tables: Table[], columns: string[]): { dates: string[]; cols: Record<string, number[]> } {
  const lookup = new Map<string, Map<string, number | null>>()
  for (const t of tables) {
    t.dates.forEach((d, i) => {
      const m = lookup.get(d) ?? new Map<string, number | null>()
      for (const [name, values] of Object.entries(t.cols)) m.set(name, values[i])
      lookup.set(d, m)
    })
  }
  const out = { dates: [] as string[], cols: Object.fromEntries(columns.map((c) => [c, [] as number[]])) }
  for (const d of [...lookup.keys()].sort()) {
    const m = lookup.get(d)!
    if (columns.every((c) => m.get(c) != null)) {
      out.dates.push(d)
      columns.forEach((c) => out.cols[c].push(m.get(c) as number))
    }
  }
  return out
}
