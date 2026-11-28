import { useReducedMotion } from 'framer-motion'
import { useSettings } from '../state/settings'

/** Playful extras (tumbling shapes, tilts, bursts) only in Playful, and never when the device asks for less motion. */
export function usePlayful(): boolean {
  const reduce = useReducedMotion()
  const level = useSettings((s) => s.motion)
  return !reduce && level === 'playful'
}
/** Minimal: simple fades only (also when the device asks for reduced motion). */
export function useMinimalMotion(): boolean {
  const reduce = useReducedMotion()
  const level = useSettings((s) => s.motion)
  return !!reduce || level === 'minimal'
}
