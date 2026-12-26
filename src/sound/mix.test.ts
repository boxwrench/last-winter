import { describe, expect, it } from 'vitest'
import { levels } from './mix'

const calm = { cold: 0.3, storm: 0, blowing: 0, pulling: 0, rubbing: 0, frozen: false, awake: 0 }

describe('how loud each sound is', () => {
  it('lets the storm take over from the quiet room and the music', () => {
    const quiet = levels(calm)
    const wild = levels({ ...calm, storm: 1, cold: 1 })
    expect(quiet.blizzard).toBe(0)
    expect(wild.blizzard).toBeGreaterThan(0.5)
    expect(wild['music-winter']).toBeLessThan(quiet['music-winter'])
    expect(quiet['music-winter']).toBeGreaterThan(0)
  })
  it('makes room for the waking tune', () => {
    expect(levels({ ...calm, awake: 1 })['music-winter']).toBeLessThan(0.05)
  })
  it('never goes past full', () => {
    for (const value of Object.values(levels({ cold: 1, storm: 1, blowing: 1, pulling: 1, rubbing: 1, frozen: true, awake: 1 }))) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })
})
