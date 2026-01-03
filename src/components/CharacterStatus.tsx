type StatBarProps = {
  label: string
  value: number
  goodIsHigh?: boolean
}

function StatBar({ label, value, goodIsHigh = true }: StatBarProps) {
  const pct = Math.round(Math.max(0, Math.min(100, value)))
  const level = pct < 30 ? 'low' : pct < 60 ? 'mid' : 'high'
  const tone = goodIsHigh ? level : level === 'high' ? 'low' : level === 'low' ? 'high' : 'mid'
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <div className={`bar ${tone}`}>
        <div className="fill" style={{ width: pct + '%' }} />
      </div>
      <span className="stat-value">{pct}</span>
    </div>
  )
}

export type CharacterProps = {
  character: {
    name: string
    energy: number
    hunger: number
    sanity: number
    hygiene: number
  }
}

export default function CharacterStatus({ character }: CharacterProps) {
  return (
    <div className="status">
      <div className="name">{character.name}</div>
      <StatBar label="Energy" value={character.energy} />
      <StatBar label="Hunger" value={100 - character.hunger} goodIsHigh={true} />
      <StatBar label="Sanity" value={character.sanity} />
      <StatBar label="Hygiene" value={character.hygiene} />
    </div>
  )
}
