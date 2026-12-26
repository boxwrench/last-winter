import { describe, expect, it } from 'vitest'
import { MOODS, poseFor } from './mood'

describe('how the auk shows what it feels', () => {
  it('always gives a pose that can be drawn', () => {
    for (const mood of MOODS) {
      for (let t = 0; t < 12; t += 0.13) {
        const pose = poseFor(mood, t)
        for (const [name, value] of Object.entries(pose)) expect(Number.isFinite(value), `${mood} ${name}`).toBe(true)
        expect(pose.lid).toBeGreaterThanOrEqual(0)
        expect(pose.lid).toBeLessThanOrEqual(1)
        expect(pose.squash).toBeGreaterThan(0.7)
      }
    }
  })
  it('blinks now and then', () => {
    let closed = 0
    for (let t = 0; t < 20; t += 0.02) if (poseFor('curious', t).lid > 0.9) closed += 1
    expect(closed).toBeGreaterThan(5)
    expect(closed).toBeLessThan(120)
  })
  it('looks different in every mood', () => {
    const seen = new Set(MOODS.map((mood) => JSON.stringify(poseFor(mood, 1))))
    expect(seen.size).toBe(MOODS.length)
  })
})
