import caretakerUrl from '../assets/caretaker.svg'
import tamagotchiUrl from '../assets/tamagotchi.svg'

type SceneProps = {
  character: { energy: number; hunger: number; sanity: number; hygiene: number }
  pet: { health: number; hunger: number; happiness: number }
}

function moodClassForCharacter(c: SceneProps['character']): string {
  if (c.energy < 30) return 'tired'
  if (c.hunger > 70) return 'hungry'
  if (c.sanity < 35) return 'stressed'
  return 'okay'
}

function moodClassForPet(p: SceneProps['pet']): string {
  if (p.health < 40) return 'unwell'
  if (p.hunger > 70) return 'hungry'
  if (p.happiness < 40) return 'sad'
  return 'happy'
}

export default function Scene({ character, pet }: SceneProps) {
  const cMood = moodClassForCharacter(character)
  const pMood = moodClassForPet(pet)
  return (
    <div className="scene">
      <div className={`sprite carer ${cMood}`}>
        <img src={caretakerUrl} alt="Carer" />
        <div className="label">Carer</div>
      </div>
      <div className={`sprite tama ${pMood}`}>
        <img src={tamagotchiUrl} alt="Tamagotchi" />
        <div className="label">Tamagotchi</div>
      </div>
    </div>
  )
}
