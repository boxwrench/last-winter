import { describe, expect, it } from 'vitest'
import { World } from '../world'
import { AukMind, type Surroundings } from './mind'

const flat = () => 5
const quiet: Surroundings = { hands: [], storm: 0, cold: 0.3, heightAt: flat, isWater: () => false }
const live = (mind: AukMind, seconds: number, around: Partial<Surroundings>) => {
  for (let t = 0; t < seconds; t += 1 / 60) mind.update(1 / 60, { ...quiet, ...around })
}

describe('what the auk feels', () => {
  it('finds a level place on the front of the mountain', () => {
    const { field } = new World()
    const mind = new AukMind((x, z) => field.getHeight(x, z))
    expect(mind.z).toBeGreaterThan(10)
    for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) {
      expect(Math.abs(field.getHeight(mind.x + dx, mind.z + dz) - field.getHeight(mind.x, mind.z))).toBeLessThan(2.5)
    }
  })
  it('flinches from a fast hand and gets over it', () => {
    const mind = new AukMind(flat)
    live(mind, 0.2, { hands: [{ x: mind.x + 8, y: 10, z: mind.z, speed: 200 }] })
    expect(mind.mood).toBe('scared')
    live(mind, 4, {})
    expect(mind.mood).not.toBe('scared')
  })
  it('loves a still hand close by', () => {
    const mind = new AukMind(flat)
    live(mind, 2, { hands: [{ x: mind.x + 5, y: 10, z: mind.z, speed: 2 }] })
    expect(mind.mood).toBe('joyful')
  })
  it('waddles to a patient hand and stops beside it', () => {
    const mind = new AukMind(flat)
    const target = { x: mind.x + 25, y: 10, z: mind.z, speed: 0 }
    live(mind, 12, { hands: [target] })
    expect(Math.hypot(mind.x - target.x, mind.z - target.z)).toBeLessThan(12)
  })
  it('follows a moving hand all the way, round whatever is in between', () => {
    const mind = new AukMind(flat)
    const hand = { x: mind.x, y: 25, z: 30, speed: 20 }
    // A wall across the straight line, open toward the front.
    const heightAt = (x: number, z: number) => 5 + 15 * Math.max(0, Math.min(1, (6 - Math.abs(x)) / 4)) * Math.max(0, Math.min(1, (32 - z) / 4))
    for (let t = 0; t < 12; t += 1 / 60) {
      hand.x = Math.min(24, hand.x + 8 / 60)
      hand.z = 22
      mind.update(1 / 60, { ...quiet, hands: [hand], heightAt })
    }
    expect(Math.hypot(mind.x - 24, mind.z - 22)).toBeLessThan(9)
  })
  it('follows on its way home too, but not a busy or forgotten hand', () => {
    const start = new AukMind(flat)
    const beside = (busy: boolean) => [{ x: start.x - 2, y: 10, z: 40, speed: 0, busy }]
    const led = new AukMind(flat)
    live(led, 3, { leg: 'gap', hands: beside(false) })
    expect(led.z).toBeGreaterThan(30)
    const busy = new AukMind(flat)
    live(busy, 3, { leg: 'gap', hands: beside(true) })
    expect(busy.x).toBeGreaterThan(start.x + 10)
    live(led, 12, { leg: 'gap', hands: beside(false) })
    expect(led.arrived).toBe(true)
  })
  it('can be led about on the real mountain', () => {
    const world = new World()
    const { mind, field } = world
    const heightAt = (x: number, z: number) => field.getHeight(x, z)
    const hand = { x: mind.x, y: 0, z: mind.z, speed: 15 }
    for (const [x, z] of [[-38, 20], [-34, 32], [-24, 34], [-22, 20], [-30, 24]]) {
      for (let t = 0; t < 5; t += 1 / 60) {
        const far = Math.hypot(x - hand.x, z - hand.z)
        const step = Math.min(far, 8 / 60)
        if (far > 0.01) {
          hand.x += ((x - hand.x) / far) * step
          hand.z += ((z - hand.z) / far) * step
        }
        hand.y = heightAt(hand.x, hand.z) + 12
        mind.update(1 / 60, { ...quiet, hands: [hand], heightAt, isWater: (a, b) => world.isWater(a, b) })
      }
      expect(Math.hypot(mind.x - x, mind.z - z)).toBeLessThan(10)
    }
  })
  it('is not frightened by an ordinary moving hand', () => {
    const mind = new AukMind(flat)
    live(mind, 1, { hands: [{ x: mind.x + 14, y: 12, z: mind.z, speed: 110 }] })
    expect(mind.mood).not.toBe('scared')
  })
  it('stops at a wall of snow and asks for help', () => {
    const mind = new AukMind(flat)
    const wall = mind.x + 8
    live(mind, 6, { hands: [{ x: mind.x + 25, y: 10, z: mind.z, speed: 0 }], heightAt: (x) => (x > wall ? 20 : 5) })
    expect(mind.x).toBeLessThan(wall)
    expect(mind.mood).toBe('stuck')
  })
  it('is frightened by the blizzard', () => {
    const mind = new AukMind(flat)
    live(mind, 1, { storm: 1, cold: 1 })
    expect(mind.mood).toBe('scared')
    live(mind, 8, { storm: 1, cold: 1 })
    expect(mind.mood).toBe('cold')
  })
})
