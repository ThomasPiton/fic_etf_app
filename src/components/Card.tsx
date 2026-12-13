import type { ReactNode } from 'react'

export function Card({ title, note, tools, children }: { title: string; note?: ReactNode; tools?: ReactNode; children: ReactNode }) {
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
