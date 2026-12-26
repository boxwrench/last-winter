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
