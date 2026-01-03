export type EventLogProps = {
  entries: { id: number; text: string }[]
}

export default function EventLog({ entries }: EventLogProps) {
  const last = entries.slice(-20).reverse()
  return (
    <div className="log">
      {last.length === 0 && <div className="log-empty">No events yet.</div>}
      {last.map((e) => (
        <div key={e.id} className="log-entry">• {e.text}</div>
      ))}
    </div>
  )
}
