import { settingsStore } from '../state/settings'

export type TapZones = 'sides' | 'forward' | 'off'
export type TapAction = 'back' | 'forward' | 'menu'

/**
 * What a tap at `x` (0 = left edge, 1 = right edge) does.
 * sides: left third back, right third forward (mirrored for right-to-left books); forward: either side goes forward
 * (one-handed reading; swipe or keys to go back); off: taps only show the controls. The middle always shows them.
 */
export function tapAction(x: number, rtl: boolean, zones: TapZones = settingsStore.getState().tapZones, edge = 1 / 3): TapAction {
  if (zones === 'off' || (x >= edge && x <= 1 - edge)) return 'menu'
  if (zones === 'forward') return 'forward'
  const left = x < edge
  return left !== rtl ? 'back' : 'forward'
}
