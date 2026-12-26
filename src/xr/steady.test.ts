import { describe, expect, it } from 'vitest'
import { StonePress } from '../room/stonePress'
import { landingSpot } from './placement'
import { Whereabouts } from './whereabouts'

const slab = (halfX: number, halfZ: number) => ({ holds: (x: number, z: number) => Math.abs(x) <= halfX && Math.abs(z) <= halfZ, centre: { x: 0, z: 0 } })

describe('where the mountain lands', () => {
  it('stays in front of you on a long surface, not at its far middle', () => {
    const at = landingSpot(slab(12, 1), { x: 10, z: 0.2 }, 0.45)
    expect(Math.hypot(at.x - 10, at.z - 0.2)).toBeLessThan(0.4)
  })
  it('moves in from the edge until it fits', () => {
    const at = landingSpot(slab(2, 0.6), { x: 1.95, z: 0.55 }, 0.45)
    expect(at.x).toBeLessThan(1.65)
    expect(at.z).toBeLessThan(0.25)
  })
  it('sits in the middle of a table too small for it', () => {
    expect(landingSpot(slab(0.3, 0.3), { x: 0.2, z: 0.1 }, 0.45)).toEqual({ x: 0, z: 0 })
  })
})

describe('a mountain that wanders off', () => {
  const watch = (w: Whereabouts, seconds: number, x: number, away: number) => {
    let lost = false
    for (let t = 0; t < seconds; t += 1 / 72) lost = w.isLost(1 / 72, { x, y: 0.7, z: 0 }, away) || lost
    return lost
  }
  it('is called back when tracking throws it across the house', () => {
    const w = new Whereabouts()
    expect(watch(w, 1, 0, 1)).toBe(false)
    expect(watch(w, 0.2, 11, 11)).toBe(true)
  })
  it('puts up with small corrections, and with being carried', () => {
    const w = new Whereabouts()
    watch(w, 1, 0, 1)
    expect(watch(w, 1, 0.3, 1.2)).toBe(false)
    w.forget()
    expect(watch(w, 1, 2, 1)).toBe(false)
  })
  it('follows when you have clearly gone elsewhere', () => {
    const w = new Whereabouts()
    expect(watch(w, 1.5, 0, 6)).toBe(false)
    expect(watch(w, 3, 0, 6)).toBe(true)
  })
})

describe('pressing a stone', () => {
  const press = (p: StonePress, stone: 'here' | 'colder' | null, seconds: number) => {
    const said: string[] = []
    for (let t = 0; t < seconds; t += 1 / 72) {
      const id = p.update(1 / 72, stone)
      if (id) said.push(id)
    }
    return said
  }
  it('ignores a hand brushing past, and answers a held touch once', () => {
    const p = new StonePress()
    expect(press(p, 'here', 0.3)).toEqual([])
    press(p, null, 0.1)
    expect(press(p, 'here', 3)).toEqual(['here'])
    press(p, null, 0.1)
    expect(press(p, 'colder', 0.5)).toEqual(['colder'])
  })
})
