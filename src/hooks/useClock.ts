import { useMemo } from 'react'

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night'

export default function useClock(gameTime: number, secondsPerDay: number = 240, startHour: number = 7) {
  // gameTime increases by 1 each tick (per second). Map to a 24h simulated day.
  const day = useMemo(() => Math.floor(gameTime / secondsPerDay) + 1, [gameTime, secondsPerDay])
  const timeInDay = useMemo(() => gameTime % secondsPerDay, [gameTime, secondsPerDay])

  const timeOfDay: TimeOfDay = useMemo(() => {
    const ratio = 86400 / secondsPerDay
    const simSeconds = Math.floor(timeInDay * ratio)
    const hours = Math.floor(simSeconds / 3600)
    const hoursOffset = (hours + startHour) % 24
    if (hoursOffset >= 5 && hoursOffset < 12) return 'morning'
    if (hoursOffset >= 12 && hoursOffset < 17) return 'afternoon'
    if (hoursOffset >= 17 && hoursOffset < 21) return 'evening'
    return 'night'
  }, [timeInDay, secondsPerDay, startHour])

  const formatted = useMemo(() => {
    // Scale timeInDay (0..secondsPerDay) to 0..86400 simulated seconds
    const ratio = 86400 / secondsPerDay
    const simSeconds = Math.floor(timeInDay * ratio)
    const hours = Math.floor(simSeconds / 3600)
    const minutes = Math.floor((simSeconds % 3600) / 60)
    const hoursOffset = (hours + startHour) % 24
    const displayHour = hoursOffset % 12 || 12
    const ampm = hoursOffset < 12 ? 'AM' : 'PM'
    const mm = String(minutes).padStart(2, '0')
    return `${displayHour}:${mm} ${ampm}`
  }, [timeInDay, secondsPerDay, startHour])

  return { day, timeOfDay, formatted, timeInDay }
}
