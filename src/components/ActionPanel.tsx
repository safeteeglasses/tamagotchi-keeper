import { useState } from 'react'

type ActionPanelProps = {
  onAction: (type: string, payload?: any) => void
  paused?: boolean
  busy?: boolean
  busyHint?: string
}

export default function ActionPanel({ onAction, paused, busy, busyHint }: ActionPanelProps) {
  const actions: { type: string; label: string }[] = [
    { type: 'FEED_CHARACTER', label: 'Feed' },
    { type: 'SHOWER', label: 'Shower' },
    { type: 'RELAX', label: 'Relax' },
    { type: 'COFFEE', label: 'Coffee' },
  ]

  const [sleepHours, setSleepHours] = useState<number>(1)

  return (
    <div className="actions">
      {actions.map((a) => (
        <button key={a.type} onClick={() => onAction(a.type)} disabled={paused || !!busy}>
          {a.label}
        </button>
      ))}
      {/* Sleep duration selector (simulated hours) */}
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
        <span>Sleep:</span>
        <select
          value={sleepHours}
          onChange={(e) => setSleepHours(Number(e.target.value))}
          disabled={paused || !!busy}
        >
          <option value={0.5}>0.5h</option>
          <option value={1}>1h</option>
          <option value={2}>2h</option>
          <option value={4}>4h</option>
          <option value={8}>8h</option>
        </select>
        <button onClick={() => onAction('START_SLEEP', { hours: sleepHours })} disabled={paused || !!busy}>Start</button>
      </label>
      {paused && <div className="hint">Game paused</div>}
      {!paused && busy && <div className="hint">Busy: {busyHint ?? 'in progress'}</div>}
    </div>
  )
}
