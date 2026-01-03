import { useEffect, useRef } from 'react'

export default function useGameLoop(callback, paused = false, intervalMs = 1000) {
  const savedCb = useRef(callback)
  useEffect(() => {
    savedCb.current = callback
  }, [callback])

  useEffect(() => {
    if (paused) return
    const id = setInterval(() => {
      savedCb.current?.()
    }, intervalMs)
    return () => clearInterval(id)
  }, [paused, intervalMs])
}
