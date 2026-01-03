import { useState } from 'react'

type StartScreenProps = {
  onStart: (carerName: string, petName: string) => void
  hasSavedGame?: boolean
  onContinue?: () => void
}

export default function StartScreen({ onStart, hasSavedGame = false, onContinue }: StartScreenProps) {
  const [carer, setCarer] = useState('Caretaker')
  const [pet, setPet] = useState('Tama')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const carerName = carer.trim() || 'Caretaker'
    const petName = pet.trim() || 'Tama'
    onStart(carerName, petName)
  }

  return (
    <div className="overlay">
      <form className="start-box" onSubmit={submit}>
        <div className="start-title">Tamagotchi Keeper</div>
        <div className="fields">
          <label>
            Carer Name
            <input value={carer} onChange={(e) => setCarer(e.target.value)} maxLength={16} />
          </label>
          <label>
            Tamagotchi Name
            <input value={pet} onChange={(e) => setPet(e.target.value)} maxLength={16} />
          </label>
        </div>
        <button type="submit" className="primary">New Game</button>
        {hasSavedGame && onContinue && (
          <button type="button" className="secondary" onClick={onContinue}>Continue</button>
        )}
        <div className="hint">Press Enter to begin</div>
      </form>
    </div>
  )
}
