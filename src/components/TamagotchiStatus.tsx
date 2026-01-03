type StatBarProps = { label: string; value: number }

function StatBar({ label, value }: StatBarProps) {
  const pct = Math.round(Math.max(0, Math.min(100, value)))
  const level = pct < 30 ? 'low' : pct < 60 ? 'mid' : 'high'
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <div className={`bar ${level}`}>
        <div className="fill" style={{ width: pct + '%' }} />
      </div>
      <span className="stat-value">{pct}</span>
    </div>
  )
}

export type PetProps = {
  pet: { health: number; hunger: number; happiness: number }
}

export default function TamagotchiStatus({ pet }: PetProps) {
  return (
    <div className="status">
      <StatBar label="Health" value={pet.health} />
      <StatBar label="Hunger" value={100 - pet.hunger} />
      <StatBar label="Happiness" value={pet.happiness} />
    </div>
  )
}
