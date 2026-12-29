import { expect, it } from 'vitest'
import { GRUMBLES, poseForGrumble } from './grumble'

it('gives Skeggi a pose that can be drawn, whatever it pretends', () => {
  for (const grumble of GRUMBLES) {
    for (let t = 0; t < 15; t += 0.11) {
      const pose = poseForGrumble(grumble, t)
      for (const value of Object.values(pose)) expect(Number.isFinite(value)).toBe(true)
      expect(pose.lid).toBeGreaterThanOrEqual(0)
      expect(pose.lid).toBeLessThanOrEqual(1)
      expect(pose.squash).toBeGreaterThan(0.7)
    }
  }
  expect(new Set(GRUMBLES.map((grumble) => JSON.stringify(poseForGrumble(grumble, 1)))).size).toBe(GRUMBLES.length)
})
