import { describe, it, expect } from 'vitest'
import { tapAction } from '../../src/reader/tapZones'
describe('tap zones', () => {
  it('sides: left back, right forward; mirrored for right-to-left', () => {
    expect([tapAction(0.1, false, 'sides'), tapAction(0.9, false, 'sides'), tapAction(0.5, false, 'sides')]).toEqual(['back', 'forward', 'menu'])
    expect([tapAction(0.1, true, 'sides'), tapAction(0.9, true, 'sides')]).toEqual(['forward', 'back'])
  })
  it('forward: either side goes forward; off: only the menu', () => {
    expect([tapAction(0.1, false, 'forward'), tapAction(0.9, true, 'forward'), tapAction(0.5, false, 'forward')]).toEqual(['forward', 'forward', 'menu'])
    expect([tapAction(0.1, false, 'off'), tapAction(0.9, false, 'off')]).toEqual(['menu', 'menu'])
  })
})
