import { useReducer, useMemo, useState, useEffect, useRef } from 'react'
import './App.css'
import CharacterStatus from './components/CharacterStatus'
import TamagotchiStatus from './components/TamagotchiStatus'
import ActionPanel from './components/ActionPanel'
import EventLog from './components/EventLog'
import StoryPrompt from './components/StoryPrompt'
import useGameLoop from './hooks/useGameLoop'
import useClock from './hooks/useClock'
import StartScreen from './components/StartScreen'
import caretakerSprite from './assets/caretaker-back.svg'
import tamagotchiSprite from './assets/tamagotchi.svg'

const STORAGE_KEY = 'tamagotchiKeeperState'
const DAY_SECONDS = 240 // simulated seconds/ticks per in-game day
const START_HOUR = 7

type LogEntry = { id: number; text: string }

type Character = {
  name: string
  energy: number
  energyMax?: number
  hunger: number
  sanity: number
  hygiene: number
  health: number
}

type Pet = {
  name: string
  health: number
  hunger: number
  happiness: number
  cleanliness?: number
  discipline?: number
  sick?: boolean
}

type State = {
  character: Character
  pet: Pet
  time: number
  log: LogEntry[]
  started: boolean
  gameOver: boolean
  gameOverReason: 'character' | 'pet' | null
  sleeping?: boolean
  sleepRemaining?: number
  lightsOn?: boolean
  lastEnergyResetDay?: number
  dayTransition?: boolean
  busyUntil?: number
  dailyEvent?: { type: 'badSleep'|'sick'|'overslept'|'greatSleep'|'coffeeCraving'; text: string; suggestion: string; day: number }
}

type Action =
  | { type: 'TICK' }
  | { type: 'FEED_CHARACTER' }
  | { type: 'REST' }
  | { type: 'SHOWER' }
  | { type: 'RELAX' }
  | { type: 'COFFEE' }
  | { type: 'START_SLEEP'; duration: number }
  | { type: 'START_GAME'; carerName: string; petName: string }
  | { type: 'LOAD_GAME'; saved: State }
  | { type: 'RESTART' }

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value))
const toTicks = (hours: number) => Math.max(1, Math.floor(hours * (DAY_SECONDS / 24)))

const initialState: State = {
  character: {
    name: 'Caretaker',
    energy: 70,
    energyMax: 100,
    hunger: 35,
    sanity: 60,
    hygiene: 65,
    health: 100,
  },
  pet: {
    name: 'Tama',
    health: 80,
    hunger: 30,
    happiness: 60,
    cleanliness: 70,
    discipline: 50,
    sick: false,
  },
  time: 0,
  log: [{ id: 0, text: 'Welcome! Keep the Carer well so they can care for the Tamagotchi.' }],
  started: false,
  gameOver: false,
  gameOverReason: null,
  sleeping: false,
  sleepRemaining: 0,
  lightsOn: true,
  lastEnergyResetDay: 0,
  dayTransition: false,
  busyUntil: 0,
  dailyEvent: undefined,
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'LOAD_GAME': {
      const saved = action.saved
      const continuedLog = [
        ...saved.log,
        { id: saved.time + 0.001, text: 'Continued game.' },
      ].slice(-20)
      return { ...saved, started: true, gameOver: false, gameOverReason: null, log: continuedLog }
    }
    case 'RESTART': {
      const character: Character = { ...state.character, energy: 70, hunger: 35, sanity: 60, hygiene: 65, health: 100 }
      const pet: Pet = { ...state.pet, health: 80, hunger: 30, happiness: 60 }
      const log = [{ id: 0, text: 'Restarted. Choose names to begin a new game.' }]
      return { ...state, character, pet, time: 0, started: false, gameOver: false, gameOverReason: null, log }
    }
    case 'START_GAME': {
      // Fresh start: reset stats, time, and logs
      const character: Character = { name: action.carerName, energy: 100, energyMax: 100, hunger: 35, sanity: 60, hygiene: 65, health: 100 }
      const pet: Pet = { name: action.petName, health: 80, hunger: 30, happiness: 60, cleanliness: 70, discipline: 50, sick: false }
      const log: LogEntry[] = [{ id: 0.001, text: `New game: Carer ${action.carerName} & Tama ${action.petName}.` }]
      return { ...state, character, pet, time: 0, started: true, gameOver: false, gameOverReason: null, log, sleeping: false, sleepRemaining: 0, lightsOn: true, lastEnergyResetDay: 0, dayTransition: false, dailyEvent: undefined }
    }
    case 'TICK': {
      let time = state.time + 1
      let character = { ...state.character }
      let pet = { ...state.pet }
      let lightsOn = state.lightsOn ?? true
      const log = [...state.log]

      // Time-of-day aligned energy: full at 7:00AM, trending low by midnight
      const timeInDayTick = time % DAY_SECONDS
      const ticksPerHour = DAY_SECONDS / 24
      const simHours = ((timeInDayTick / DAY_SECONDS) * 24 + START_HOUR) % 24

      // Auto-sleep at midnight: fast-forward 7 hours, then start fresh morning
      // Use tick-precise midnight detection to avoid float equality edge cases
      const midnightTick = Math.round(((24 - START_HOUR) % 24) * ticksPerHour)
      if (timeInDayTick === midnightTick && !state.sleeping && !state.gameOver) {
        const sleepTicks = Math.round(7 * ticksPerHour)
        for (let i = 0; i < sleepTicks; i++) {
          time += 1
          // Pet baseline decays
          pet.hunger = clamp(pet.hunger + 0.35)
          pet.happiness = clamp(pet.happiness - 0.2)
          pet.cleanliness = clamp((pet.cleanliness ?? 70) - 0.25)
          pet.discipline = clamp((pet.discipline ?? 50) - (pet.happiness < 30 ? 0.15 : 0.05))
          // Non-care penalties
          pet.happiness = clamp(pet.happiness - 0.3)
          pet.health = clamp(pet.health - 0.3)
          // Health penalties
          const hungerPenalty = pet.hunger > 70 ? 0.6 : pet.hunger > 50 ? 0.3 : 0
          const happinessPenalty = pet.happiness < 40 ? 0.5 : pet.happiness < 60 ? 0.2 : 0
          const dirtyPenalty = (pet.cleanliness ?? 70) < 40 ? 0.5 : (pet.cleanliness ?? 70) < 60 ? 0.2 : 0
          const disciplinePenalty = (pet.discipline ?? 50) < 30 ? 0.25 : 0
          const sickPenalty = pet.sick ? 0.8 : 0
          pet.health = clamp(pet.health - (hungerPenalty + happinessPenalty + dirtyPenalty + disciplinePenalty + sickPenalty))
          if (pet.health <= 0) {
            pet.health = 1
          }
          // Caretaker sleep recovery
          character.energy = clamp(character.energy + 1.5)
          character.sanity = clamp(character.sanity + 0.3)
          character.hygiene = clamp(character.hygiene - 0.15)
          // Caretaker health update during auto-sleep
          const charPenalty = (character.hunger > 70 ? 0.6 : character.hunger > 55 ? 0.3 : 0)
            + (character.hygiene < 40 ? 0.45 : character.hygiene < 55 ? 0.22 : 0)
            + (character.energy < 30 ? 0.45 : character.energy < 45 ? 0.22 : 0)
            + (character.sanity < 35 ? 0.5 : character.sanity < 50 ? 0.25 : 0)
          const charRecovery = (character.hunger < 40 && character.hygiene > 60 && character.energy > 55 && character.sanity > 55) ? 0.25 : 0
          character.health = clamp((character.health ?? 100) - charPenalty + charRecovery)
          if (character.health <= 0) {
            character.health = 1
          }
        }
        // Morning reset
        const dayIndex = Math.floor(time / DAY_SECONDS) + 1
        // Morning reset defaults
        let energyMax = 100
        character.energy = 100
        const lastEnergyResetDay = dayIndex
        // Roll a randomized daily event
        let dailyEvent: State['dailyEvent'] | undefined
        const roll = Math.random()
        if (roll < 0.20) {
          // Bad sleep: lower energy/sanity
          character.energy = clamp(character.energy - 20, 0, energyMax)
          character.sanity = clamp(character.sanity - 8)
          dailyEvent = { type: 'badSleep', text: `${character.name} didn't sleep well.`, suggestion: 'Rest', day: dayIndex }
          log.push({ id: time + 0.000015, text: dailyEvent.text })
        } else if (roll < 0.30) {
          // Woke up sick: health penalty
          character.health = clamp(character.health - 20)
          dailyEvent = { type: 'sick', text: `${character.name} woke up feeling sick.`, suggestion: 'Relax', day: dayIndex }
          log.push({ id: time + 0.000016, text: dailyEvent.text })
        } else if (roll < 0.50) {
          // Overslept: hygiene took a hit
          character.hygiene = clamp(character.hygiene - 12)
          dailyEvent = { type: 'overslept', text: `${character.name} overslept and feels a bit unkempt.`, suggestion: 'Shower', day: dayIndex }
          log.push({ id: time + 0.0000165, text: dailyEvent.text })
        } else if (roll < 0.60) {
          // Morning coffee craving: slight jitter/low focus
          character.sanity = clamp(character.sanity - 4)
          dailyEvent = { type: 'coffeeCraving', text: `${character.name} craves coffee this morning.`, suggestion: 'Coffee', day: dayIndex }
          log.push({ id: time + 0.0000167, text: dailyEvent.text })
        } else if (roll < 0.80) {
          // Slept great: temporary energy max bonus
          energyMax = 120
          character.energy = energyMax
          dailyEvent = { type: 'greatSleep', text: `${character.name} slept great! Energy is boosted today.`, suggestion: 'Get moving', day: dayIndex }
          log.push({ id: time + 0.000017, text: dailyEvent.text })
        }
        character.energyMax = energyMax
        log.push({ id: time + 0.00001, text: `${character.name} woke up.` })
        log.push({ id: time + 0.00002, text: `${character.name} feels refreshed.` })
        const trimmedLog = log.slice(-20)
        return { ...state, time, character, pet, log: trimmedLog, sleeping: false, sleepRemaining: 0, lightsOn, lastEnergyResetDay, dayTransition: true, dailyEvent }
      }
      // Reset energy to full once per day exactly at 7:00AM boundary
      const dayIndex = Math.floor(time / DAY_SECONDS) + 1
      let lastEnergyResetDay = state.lastEnergyResetDay ?? 0
      if (timeInDayTick === 0 && lastEnergyResetDay !== dayIndex) {
        character.energy = 100
        lastEnergyResetDay = dayIndex
        log.push({ id: time + 0.00001, text: `${character.name} feels refreshed.` })
      }
      // Daytime constant decay: depletes fully over ~16 hours if unattended
      const decayPerTick = 100 / (16 * ticksPerHour)
      if (simHours >= 7 && simHours < 24) {
        character.energy = clamp(character.energy - decayPerTick, 0, state.character.energyMax ?? 100)
      }
      character.hunger = clamp(character.hunger + 0.5)
      character.hygiene = clamp(character.hygiene - 0.4)
      character.sanity = clamp(character.sanity - 0.25)

      // Slower baseline decay for pet
      pet.hunger = clamp(pet.hunger + 0.35)
      pet.happiness = clamp(pet.happiness - 0.2)
      pet.cleanliness = clamp((pet.cleanliness ?? 70) - 0.25)
      pet.discipline = clamp((pet.discipline ?? 50) - (pet.happiness < 30 ? 0.15 : 0.05))

      // Poop/mess events
      if (time % 30 === 0) {
        pet.cleanliness = clamp((pet.cleanliness ?? 70) - 18)
        log.push({ id: time + 0.0001, text: `${pet.name} made a mess.` })
        if ((pet.happiness ?? 60) < 35) {
          pet.discipline = clamp((pet.discipline ?? 50) - 3)
          log.push({ id: time + 0.0002, text: `${pet.name} misbehaved.` })
        }
      }

      // Softer health penalties
      const hungerPenalty = pet.hunger > 70 ? 0.6 : pet.hunger > 50 ? 0.3 : 0
      const happinessPenalty = pet.happiness < 40 ? 0.5 : pet.happiness < 60 ? 0.2 : 0
      const dirtyPenalty = (pet.cleanliness ?? 70) < 40 ? 0.5 : (pet.cleanliness ?? 70) < 60 ? 0.2 : 0
      const disciplinePenalty = (pet.discipline ?? 50) < 30 ? 0.25 : 0
      const sickPenalty = pet.sick ? 0.8 : 0
      pet.health = clamp(pet.health - (hungerPenalty + happinessPenalty + dirtyPenalty + disciplinePenalty + sickPenalty))

      // Character health changes based on needs
      const charPenalty = (character.hunger > 70 ? 0.6 : character.hunger > 55 ? 0.3 : 0)
        + (character.hygiene < 40 ? 0.45 : character.hygiene < 55 ? 0.22 : 0)
        + (character.energy < 30 ? 0.45 : character.energy < 45 ? 0.22 : 0)
        + (character.sanity < 35 ? 0.5 : character.sanity < 50 ? 0.25 : 0)
      const charRecovery = (character.hunger < 40 && character.hygiene > 60 && character.energy > 55 && character.sanity > 55) ? 0.25 : 0
      character.health = clamp((character.health ?? 100) - charPenalty + charRecovery)

      const canCare = !state.sleeping && (state.busyUntil ?? 0) <= time && character.energy > 40 && character.hunger < 60 && character.sanity > 40
      if (canCare) {
        // Auto-turn off lights at night to help pet sleep
        const timeInDayTick = time % DAY_SECONDS
        const simHours = ((timeInDayTick / DAY_SECONDS) * 24 + START_HOUR) % 24
        const isNight = !(simHours >= 5 && simHours < 21)
        if (isNight && lightsOn) {
          lightsOn = false
          log.push({ id: time + 0.00005, text: `${character.name} turned off the lights.` })
        }
        // Prioritized auto-care actions
        if (pet.health < 20) {
          pet.happiness = clamp(pet.happiness + 12)
          pet.health = clamp(pet.health + 8)
          log.push({ id: time, text: `${character.name} gave attention to ${pet.name}.` })
          character.energy = clamp(character.energy - 1.5)
        } else if (pet.sick) {
          pet.sick = false
          pet.health = clamp(pet.health + 8)
          log.push({ id: time, text: `${character.name} gave ${pet.name} medicine.` })
          character.energy = clamp(character.energy - 2)
        } else if ((pet.cleanliness ?? 70) < 45) {
          pet.cleanliness = clamp((pet.cleanliness ?? 70) + 30)
          log.push({ id: time, text: `${character.name} cleaned ${pet.name}.` })
          character.energy = clamp(character.energy - 1.5)
        } else if (pet.hunger > 55) {
          pet.hunger = clamp(pet.hunger - 15)
          pet.happiness = clamp(pet.happiness + 4)
          log.push({ id: time, text: `${character.name} fed ${pet.name}.` })
          character.energy = clamp(character.energy - 2)
        } else if (pet.happiness < 65) {
          pet.happiness = clamp(pet.happiness + 10)
          log.push({ id: time, text: `${character.name} played with ${pet.name}.` })
          character.energy = clamp(character.energy - 1.5)
          pet.discipline = clamp((pet.discipline ?? 50) + 2)
        } else if (pet.health < 70) {
          pet.health = clamp(pet.health + 6)
          log.push({ id: time, text: `${character.name} cared for ${pet.name}.` })
          character.energy = clamp(character.energy - 1.5)
        }
      } else {
        // Softer penalties when caretaker cannot care
        pet.happiness = clamp(pet.happiness - 0.3)
        pet.health = clamp(pet.health - 0.3)

        // Disturbed sleep if lights are on at night
        const timeInDay = time % DAY_SECONDS
        const simHours2 = ((timeInDay / DAY_SECONDS) * 24 + START_HOUR) % 24
        const isNight2 = !(simHours2 >= 5 && simHours2 < 21)
        if (isNight2 && lightsOn) {
          pet.happiness = clamp(pet.happiness - 0.3)
          pet.health = clamp(pet.health - 0.2)
        }
      }

      // Sleep progression: recover while asleep and count down
      let sleeping = state.sleeping
      let sleepRemaining = state.sleepRemaining || 0
      if (sleeping && sleepRemaining > 0) {
        sleepRemaining = Math.max(0, (sleepRemaining || 0) - 1)
        character.energy = clamp(character.energy + 1.5, 0, state.character.energyMax ?? 100)
        character.sanity = clamp(character.sanity + 0.3)
        character.hygiene = clamp(character.hygiene - 0.15)
        if (sleepRemaining === 0) {
          sleeping = false
          log.push({ id: time + 0.002, text: `${character.name} woke up.` })
        }
      }

      // Check for game over
      const charCritical = (character.energy < 30) && (character.hunger > 70) && (character.hygiene < 40) && (character.sanity < 35)
      if (pet.health <= 0 || (character.health <= 0 && charCritical)) {
        const reason: 'character' | 'pet' = pet.health <= 0 ? 'pet' : 'character'
        const name = reason === 'pet' ? pet.name : character.name
        log.push({ id: time + 0.001, text: `${name} couldn't continue. Game Over.` })
        const trimmedLog = log.slice(-20)
        return { ...state, time, character, pet, log: trimmedLog, gameOver: true, gameOverReason: reason }
      }
      // Guard: if caretaker health hits zero but not all levels are down, keep at 1
      if (character.health <= 0 && !charCritical) {
        character.health = 1
      }

      const trimmedLog = log.slice(-20)
      return { ...state, time, character, pet, log: trimmedLog, sleeping, sleepRemaining, lightsOn, lastEnergyResetDay, dayTransition: false }
    }

    case 'FEED_CHARACTER': {
      const character = { ...state.character }
      const pet = { ...state.pet }
      character.hunger = clamp(character.hunger - 35)
      character.energy = clamp(character.energy + 10, 0, state.character.energyMax ?? 100)
      const log = [...state.log, { id: state.time + 0.01, text: `You fed ${character.name}.` }].slice(-20)
      const halfHourTicks = toTicks(0.5)
      return { ...state, character, pet, log, busyUntil: state.time + halfHourTicks }
    }

    case 'REST': {
      const character = { ...state.character }
      const pet = { ...state.pet }
        character.energy = clamp(character.energy + 40, 0, state.character.energyMax ?? 100)
      character.sanity = clamp(character.sanity + 10)
      character.hygiene = clamp(character.hygiene - 6)
      const log = [...state.log, { id: state.time + 0.02, text: `You let ${character.name} sleep.` }].slice(-20)
      const halfHourTicks = toTicks(0.5)
      return { ...state, character, pet, log, busyUntil: state.time + halfHourTicks }
    }

    case 'START_SLEEP': {
      const duration = Math.max(1, action.duration)
      let time = state.time
      let character = { ...state.character }
      let pet = { ...state.pet }
      const log = [...state.log, { id: time + 0.021, text: `You let ${character.name} sleep for ${duration}s.` }]

      // Fast-forward simulation: apply per-tick changes for duration seconds, caretaker cannot care
      for (let i = 0; i < duration; i++) {
        time += 1
        // Baseline decays
        character.energy = clamp(character.energy - 0.8, 0, state.character.energyMax ?? 100)
        character.hunger = clamp(character.hunger + 0.5)
        character.hygiene = clamp(character.hygiene - 0.4)
        character.sanity = clamp(character.sanity - 0.25)

        pet.hunger = clamp(pet.hunger + 0.35)
        pet.happiness = clamp(pet.happiness - 0.2)

        // No auto-care during sleep; apply non-care penalties
        pet.happiness = clamp(pet.happiness - 0.3)
        pet.health = clamp(pet.health - 0.3)

        // Sleep recovery for the character
        character.energy = clamp(character.energy + 1.5, 0, state.character.energyMax ?? 100)
        character.sanity = clamp(character.sanity + 0.3)
        character.hygiene = clamp(character.hygiene - 0.15)

        // Health penalties/recovery
        const hungerPenalty = pet.hunger > 70 ? 0.6 : pet.hunger > 50 ? 0.3 : 0
        const happinessPenalty = pet.happiness < 40 ? 0.5 : pet.happiness < 60 ? 0.2 : 0
        pet.health = clamp(pet.health - (hungerPenalty + happinessPenalty))

        const charPenalty = (character.hunger > 70 ? 0.6 : character.hunger > 55 ? 0.3 : 0)
          + (character.hygiene < 40 ? 0.45 : character.hygiene < 55 ? 0.22 : 0)
          + (character.energy < 30 ? 0.45 : character.energy < 45 ? 0.22 : 0)
          + (character.sanity < 35 ? 0.5 : character.sanity < 50 ? 0.25 : 0)
        const charRecovery = (character.hunger < 40 && character.hygiene > 60 && character.energy > 55 && character.sanity > 55) ? 0.25 : 0
        character.health = clamp((character.health ?? 100) - charPenalty + charRecovery)

        // Early exit if game over occurs during sleep
        const charCritical = (character.energy < 30) && (character.hunger > 70) && (character.hygiene < 40) && (character.sanity < 35)
        if (pet.health <= 0 || (character.health <= 0 && charCritical)) {
          const reason: 'character' | 'pet' = pet.health <= 0 ? 'pet' : 'character'
          const name = reason === 'pet' ? pet.name : character.name
          log.push({ id: time + 0.001, text: `${name} couldn't continue. Game Over.` })
          const trimmedLog = log.slice(-20)
          return { ...state, time, character, pet, log: trimmedLog, gameOver: true, gameOverReason: reason, sleeping: false, sleepRemaining: 0 }
        }
        if (character.health <= 0 && !charCritical) {
          character.health = 1
        }
      }

      // Wake-up log at end of sleep
      log.push({ id: time + 0.022, text: `${character.name} woke up.` })
      const trimmedLog = log.slice(-20)
      return { ...state, time, character, pet, log: trimmedLog, sleeping: false, sleepRemaining: 0 }
    }

    case 'SHOWER': {
      const character = { ...state.character }
      const pet = { ...state.pet }
      character.hygiene = 100
      character.energy = clamp(character.energy - 3, 0, state.character.energyMax ?? 100)
      const log = [...state.log, { id: state.time + 0.03, text: `You had ${character.name} shower.` }].slice(-20)
      const halfHourTicks = toTicks(0.5)
      return { ...state, character, pet, log, busyUntil: state.time + halfHourTicks }
    }

    case 'RELAX': {
      const character = { ...state.character }
      const pet = { ...state.pet }
      character.sanity = clamp(character.sanity + 28)
      character.energy = clamp(character.energy + 6, 0, state.character.energyMax ?? 100)
      const log = [...state.log, { id: state.time + 0.04, text: `You helped ${character.name} relax.` }].slice(-20)
      const halfHourTicks = toTicks(0.5)
      return { ...state, character, pet, log, busyUntil: state.time + halfHourTicks }
    }

    case 'COFFEE': {
      const character = { ...state.character }
      const pet = { ...state.pet }
      character.energy = clamp(character.energy + 18, 0, state.character.energyMax ?? 100)
      character.sanity = clamp(character.sanity - 8)
      const log = [...state.log, { id: state.time + 0.05, text: `You gave ${character.name} coffee (energized but jittery).` }].slice(-20)
      return { ...state, character, pet, log, busyUntil: state.time + 1 }
    }

    // Pet control actions removed: player only impacts caretaker

    default:
      return state
  }
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [paused, setPaused] = useState(false)
  const [anim, setAnim] = useState<{ caretaker?: 'feed'|'play'|'rest'|'death'; pet?: 'feed'|'play'|'rest'|'death' }>({})
  const [hasSavedGame, setHasSavedGame] = useState(false)
  const { day, timeOfDay, formatted, timeInDay } = useClock(state.time, DAY_SECONDS, 7)
  const dayStartShown = useRef<number | null>(null)
  const [dayTransitioning, setDayTransitioning] = useState(false)
  const prevPausedRef = useRef(false)
 
  useGameLoop(() => dispatch({ type: 'TICK' }), paused || !state.started || state.gameOver, 1000)

  const characterStatus = useMemo(() => state.character, [state.character])
  const petStatus = useMemo(() => state.pet, [state.pet])

  const ticksPerHour = DAY_SECONDS / 24
  const busyTicksRemaining = Math.max(0, (state.busyUntil ?? 0) - state.time)
  const busyMinutes = Math.max(0, Math.ceil((busyTicksRemaining / (ticksPerHour)) * 60))
  const busy = busyTicksRemaining > 0
  const busyHint = busy ? `${busyMinutes} min left` : undefined

  const handleAction = (type: Action['type'], payload?: any) => {
    // Trigger simple animations based on action
    if (type === 'FEED_CHARACTER') {
      setAnim({ caretaker: 'feed' })
    } else if (type === 'RELAX') {
      setAnim({ caretaker: 'rest' })
    } else if (type === 'REST') {
      setAnim({ caretaker: 'rest' })
    } else if (type === 'SHOWER') {
      setAnim({ caretaker: 'rest' })
    } else if (type === 'COFFEE') {
      setAnim({ caretaker: 'play' })
    } else if (type === 'START_SLEEP') {
      setAnim({ caretaker: 'rest' })
    }
    setTimeout(() => setAnim({}), 700)
    if (type === 'START_SLEEP') {
      // Convert requested hours to ticks based on day length
      const hours = payload?.hours
      let duration = payload?.duration
      if (typeof hours === 'number') {
        const ticksPerHour = DAY_SECONDS / 24
        duration = Math.max(1, Math.round(hours * ticksPerHour))
      }
      duration = Math.max(1, duration ?? 10)
      dispatch({ type: 'START_SLEEP', duration })
    } else {
      dispatch({ type } as Action)
    }
  }

  // Animate pet when caretaker auto-cares for it during ticks
  useEffect(() => {
    if (!state.started || state.gameOver) return
    const last = state.log[state.log.length - 1]
    if (!last) return
    // Avoid re-triggering on unchanged last log entries across ticks
    const lastAnimatedIdRef = (useRef as any).lastAnimatedIdRef || (useRef as any)
    // Fallback: maintain a component-scoped ref
  }, [])
  const lastAnimatedLogId = useRef<number | null>(null)
  useEffect(() => {
    if (!state.started || state.gameOver) return
    const last = state.log[state.log.length - 1]
    if (!last) return
    if (lastAnimatedLogId.current === last.id) return
    const fed = `${state.character.name} fed ${state.pet.name}.`
    const played = `${state.character.name} played with ${state.pet.name}.`
    const cared = `${state.character.name} cared for ${state.pet.name}.`
    const attention = `${state.character.name} gave attention to ${state.pet.name}.`
    if (last.text === fed) {
      setAnim({ pet: 'feed' })
      setTimeout(() => setAnim({}), 700)
      lastAnimatedLogId.current = last.id
    } else if (last.text === played) {
      setAnim({ pet: 'play' })
      setTimeout(() => setAnim({}), 700)
      lastAnimatedLogId.current = last.id
    } else if (last.text === cared) {
      setAnim({ pet: 'rest' })
      setTimeout(() => setAnim({}), 700)
      lastAnimatedLogId.current = last.id
    } else if (last.text === attention) {
      setAnim({ pet: 'play' })
      setTimeout(() => setAnim({}), 700)
      lastAnimatedLogId.current = last.id
    }
  }, [state.log, state.started, state.gameOver, state.character.name, state.pet.name])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      setHasSavedGame(!!raw)
    } catch {}
  }, [])

  // Mark day-start prompt as shown once per simulated day
  useEffect(() => {
    const threshold = 3 // first few seconds of the simulated day
    if (timeInDay < threshold && dayStartShown.current !== day) {
      dayStartShown.current = day
    }
  }, [timeInDay, day])

  useEffect(() => {
    if (!state.started || state.gameOver) return
    try {
      const toSave: State = { ...state, log: state.log.slice(-20) }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave))
      setHasSavedGame(true)
    } catch {}
  }, [state])

  // Handle visual day transition fade
  useEffect(() => {
    if (state.dayTransition) {
      // Ensure blackout is visible by pausing ticks during fade
      prevPausedRef.current = paused
      setPaused(true)
      setDayTransitioning(true)
      const t = setTimeout(() => {
        setDayTransitioning(false)
        if (!prevPausedRef.current) setPaused(false)
      }, 6000)
      return () => clearTimeout(t)
    }
  }, [state.dayTransition])

  useEffect(() => {
    if (!state.gameOver) return
    setAnim(state.gameOverReason === 'character' ? { caretaker: 'death' } : { pet: 'death' })
    const t = setTimeout(() => setAnim({}), 1200)
    return () => clearTimeout(t)
  }, [state.gameOver, state.gameOverReason])

  const handleContinue = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const saved = JSON.parse(raw) as State
      dispatch({ type: 'LOAD_GAME', saved })
    } catch {}
  }

  const caretakerMood = state.character.energy < 35 || state.character.hunger > 65
    ? 'mood-tired'
    : state.character.sanity < 45
    ? 'mood-hungry'
    : 'mood-happy'

  const petMood = state.pet.health < 50
    ? 'mood-tired'
    : state.pet.hunger > 60
    ? 'mood-hungry'
    : state.pet.happiness > 70
    ? 'mood-happy'
    : ''

  const story = useMemo(() => {
    const c = state.character
    const p = state.pet
    // Show the morning start prompt only once per day at 7:00 AM
    if (timeInDay < 3 && dayStartShown.current !== day) {
      return { text: 'Morning light filters in. Caretaker plans the day.', suggestion: 'Coffee' }
    }
    // Needs have priority over ambient
    if (c.hunger > 70) return { text: `${c.name}'s stomach growls. A snack might help.`, suggestion: 'Feed' }
    if (c.energy < 35) return { text: `${c.name} fights yawns. A quick rest could help.`, suggestion: 'Sleep' }
    if (c.hygiene < 40) return { text: `${c.name} feels grimy after a long stretch.`, suggestion: 'Shower' }
    if (c.sanity < 45) return { text: `${c.name} feels stressed. A moment to unwind?`, suggestion: 'Relax' }
    if (p.hunger > 60) return { text: `${p.name} looks a bit hungry. Keep yourself well to help them.`, suggestion: 'Feed' }
    if (p.health < 55) return { text: `${p.name} seems under the weather. Stay energized to care for them.`, suggestion: 'Sleep' }
    // Ambient vignette by time of day
    if (timeOfDay === 'morning') return { text: `Morning light filters in. ${c.name} plans the day.`, suggestion: 'Coffee' }
    if (timeOfDay === 'afternoon') return { text: `Midday bustle. ${c.name} could use a breather.`, suggestion: 'Relax' }
    if (timeOfDay === 'evening') return { text: `Afternoon slump hits. ${c.name} feels drowsy.`, suggestion: 'Sleep' }
    return { text: `Evening calm deepens into night. ${c.name} winds down while ${p.name} rests.`, suggestion: 'Relax' }
  }, [state.character, state.pet, timeOfDay, timeInDay])

  const actionResult = useMemo(() => {
    const last = state.log[state.log.length - 1]
    if (!last) return undefined
    const txt = last.text
    // Only synthesize results for player actions
    if (!txt.startsWith('You ')) return undefined
    const c = state.character.name
    const p = state.pet.name
    const pick = (arr: string[]) => arr[Math.abs(Math.floor(last.id * 1000)) % arr.length]

    const feedLines = [
      `${c} savors a quick bite and perks up. Caring for ${p} feels easier now.`,
      `A small meal hits the spot—${c}'s energy steadies.`,
      `${c} snacks with a smile; focus returns.`
    ]
    const sleepLines = [
      `${c} drifts into a short nap—soft snores and steadier steps.`,
      `Power-nap engaged. ${c} wakes clearer and calmer.`,
      `Eyes closed, worries fade—${c} feels restored.`
    ]
    const showerLines = [
      `Steam clears the mind—${c} feels fresh and reset.`,
      `Warm water and quiet—${c} scrubs away the day.`,
      `${c} steps out refreshed, spirits lifted.`
    ]
    const relaxLines = [
      `${c} takes a mindful pause; shoulders drop, thoughts settle.`,
      `Breath in, breath out—${c} finds a calmer rhythm.`,
      `${c} stretches and resets—tension eases.`
    ]
    const coffeeLines = [
      `A bold sip hits—${c} is alert (and a touch jittery).`,
      `Caffeine kicks in; ${c}'s eyes brighten.`,
      `${c} feels sparked and ready to move.`
    ]

    if (txt.startsWith(`You fed ${c}`)) return pick(feedLines)
    if (txt.includes('sleep')) return pick(sleepLines)
    if (txt.includes('shower')) return pick(showerLines)
    if (txt.includes('relax')) return pick(relaxLines)
    if (txt.includes('coffee')) return pick(coffeeLines)
    return undefined
  }, [state.log, state.character.name, state.pet.name])

  const eventResult = useMemo(() => {
    if (timeOfDay !== 'morning') return undefined
    if (!state.dailyEvent) return undefined
    if (state.dailyEvent.day !== day) return undefined
    return state.dailyEvent.text
  }, [state.dailyEvent, timeOfDay, day])

  return (
    <div className="gameboy">
      <div className="screen">
        <div className={`screen-inner time-${timeOfDay}`}>
          {dayTransitioning && (
            <div className="fade-overlay">
              <div className="fade-day-label">Day {day}</div>
            </div>
          )}
          {!state.started && (
            <StartScreen
              hasSavedGame={hasSavedGame}
              onContinue={handleContinue}
              onStart={(carerName, petName) => dispatch({ type: 'START_GAME', carerName, petName })}
            />
          )}
          {state.gameOver && (
            // Lightweight inline Game Over UI to avoid extra file if preferred
            <div className="overlay">
              <div className="start-box gameover-box">
                <div className="start-title gameover-title">Game Over</div>
                <div className="fields">
                  <div className="log-empty">
                    {state.gameOverReason === 'pet' ? `${state.pet.name} has passed out.` : `${state.character.name} has collapsed.`}
                  </div>
                </div>
                <button className="primary" onClick={() => dispatch({ type: 'RESTART' })}>Start Over</button>
              </div>
            </div>
          )}
          <div className="hud">
            <div>
              <div className="panel-title">Carer — {state.character.name}</div>
              <CharacterStatus character={characterStatus} />
            </div>
            <div>
              <div className="panel-title">Tamagotchi — {state.pet.name}</div>
              <TamagotchiStatus pet={petStatus} />
            </div>
          </div>

          <div className="stage">
            <div className="arena arena-battle">
              <div className="slot caretaker-slot">
                <img
                  src={caretakerSprite}
                  alt="Carer"
                  className={`sprite caretaker ${caretakerMood} ${anim.caretaker ? 'anim-' + anim.caretaker : ''}`}
                  onAnimationEnd={() => setAnim((prev) => ({ ...prev, caretaker: undefined }))}
                />
                <div className="name-tag">{state.character.name}</div>
              </div>
              <div className="slot pet-slot">
                <img
                  src={tamagotchiSprite}
                  alt="Tamagotchi"
                  className={`sprite ${petMood} ${anim.pet ? 'anim-' + anim.pet : ''}`}
                  onAnimationEnd={() => setAnim((prev) => ({ ...prev, pet: undefined }))}
                />
                <div className="name-tag">{state.pet.name}</div>
              </div>
            </div>
          </div>

          <div className="story-box">
            <StoryPrompt text={story.text} suggestion={state.dailyEvent?.suggestion ?? story.suggestion} result={actionResult ?? eventResult} />
          </div>

          <div className="text-box">
            <EventLog entries={state.log} />
          </div>

          <div className="actions">
            <button className="secondary" onClick={() => setPaused((p) => !p)}>
              {paused ? 'Resume' : 'Pause'}
            </button>
              <ActionPanel onAction={(type, payload) => handleAction(type as Action['type'], payload)} paused={paused || !state.started || state.gameOver} busy={busy} busyHint={busyHint} />
            <span className="hint">Day {day} · {formatted} · {timeOfDay[0].toUpperCase() + timeOfDay.slice(1)}{state.sleeping && state.sleepRemaining ? ` · Sleeping (${state.sleepRemaining}s left)` : ''}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
