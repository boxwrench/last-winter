import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { Storm } from './storm'

const still = new THREE.Vector3()
const run = (storm: Storm, seconds: number, reaching: boolean, hand = still) => {
  for (let t = 0; t < seconds; t += 1 / 72) storm.update(1 / 72, reaching, hand)
}

describe('the blizzard', () => {
  it('gathers while a hand reaches up, and not from a passing wave', () => {
    const storm = new Storm()
    run(storm, 0.2, true)
    run(storm, 4, false)
    expect(storm.strength).toBeLessThan(0.05)
    run(storm, 3, true)
    expect(storm.strength).toBe(1)
  })
  it('rages on after the hand comes down, then settles', () => {
    const storm = new Storm()
    run(storm, 3, true)
    run(storm, 10, false)
    expect(storm.strength).toBe(1)
    run(storm, 30, false)
    expect(storm.strength).toBe(0)
  })
  it('blows the way the hand sweeps, within reason', () => {
    const storm = new Storm()
    run(storm, 3, true)
    run(storm, 0.6, true, new THREE.Vector3(2, 0, 0))
    expect(storm.wind.x).toBeGreaterThan(1)
    run(storm, 2, true, new THREE.Vector3(90, 0, 0))
    expect(storm.wind.length()).toBeLessThan(5)
  })
  it('lets a hand stir ordinary falling snow, gently', () => {
    const storm = new Storm()
    run(storm, 1, false, new THREE.Vector3(3, 0, 0))
    expect(storm.wind.x).toBeGreaterThan(0.2)
    expect(storm.wind.x).toBeLessThan(1.5)
    expect(storm.strength).toBe(0)
  })
})
