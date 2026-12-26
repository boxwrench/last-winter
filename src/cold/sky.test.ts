import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { Sky } from './sky'

const head = new THREE.Vector3(0, 1.6, 0)
const hand = (x = -0.2, y = 1.95, z = -0.4) => new THREE.Vector3(x, y, z)
const run = (sky: Sky, seconds: number, tip: THREE.Vector3 | null, reaching = false, pinching = false) => {
  let bursts = 0
  for (let t = 0; t < seconds; t += 1 / 72) if (sky.update(1 / 72, head, tip, reaching, pinching)) bursts += 1
  return bursts
}

describe('a hand in the sky', () => {
  it('draws the clouds to wind around it, and lets them go again', () => {
    const sky = new Sky()
    run(sky, 2, hand(), true)
    expect(sky.touch).toBeGreaterThan(0.9)
    expect(sky.eye.x).toBeCloseTo(-0.2, 1)
    run(sky, 12, hand(-0.2, 1), false)
    expect(sky.touch).toBeLessThan(0.05)
    expect(sky.eye.x).toBeCloseTo(0, 1)
  })
  it('winds faster when the hand stirs', () => {
    const still = new Sky()
    const stirred = new Sky()
    run(still, 2, hand(), true)
    for (let t = 0; t < 2; t += 1 / 72) stirred.update(1 / 72, head, hand(-0.2 + 0.2 * Math.cos(t * 8), 1.95, -0.4 + 0.2 * Math.sin(t * 8)), true, false)
    expect(stirred.turn).toBeGreaterThan(still.turn * 1.4)
  })
  it('can be pinched and pulled down, breaking once for each pull', () => {
    const sky = new Sky()
    run(sky, 1.5, hand(), true)
    run(sky, 0.1, hand(), true, true)
    expect(sky.isHeld).toBe(true)
    // Below the eyes the hand is no longer reaching, but keeps its hold.
    expect(run(sky, 1.5, hand(-0.2, 1.5), false, true)).toBe(1)
    expect(sky.pull).toBeGreaterThan(0.9)
    run(sky, 2, hand(-0.2, 1.5), false, false)
    expect(sky.isHeld).toBe(false)
    expect(sky.pull).toBeLessThan(0.05)
  })
  it('is not caught by a pinch made before reaching up, or by a lost hand', () => {
    const sky = new Sky()
    run(sky, 0.5, hand(-0.2, 1.4), false, true)
    run(sky, 1.5, hand(), true, true)
    expect(sky.isHeld).toBe(false)
    run(sky, 0.1, hand(), true, false)
    run(sky, 0.1, hand(), true, true)
    expect(sky.isHeld).toBe(true)
    run(sky, 0.1, null)
    expect(sky.isHeld).toBe(false)
  })
  it('never brings the clouds down to the eyes', () => {
    const sky = new Sky()
    run(sky, 1.5, hand(), true)
    run(sky, 0.1, hand(), true, true)
    run(sky, 3, hand(-0.2, 0.4), false, true)
    expect(sky.heightAbove(0.68)).toBeGreaterThan(0.4)
  })
})
