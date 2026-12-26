import { describe, expect, it } from 'vitest'
import { insideEdge, mountainHeight, MOUNTAIN_MAP, seaAt } from './mountainMap'

describe('the mountain', () => {
  it('has a peak 48 to 58 units high', () => {
    let peak = 0
    for (let i = 0; i < MOUNTAIN_MAP.length; i += 4) peak = Math.max(peak, MOUNTAIN_MAP[i])
    expect(peak).toBeGreaterThan(48)
    expect(peak).toBeLessThan(58)
  })

  it('meets the table at an uneven edge inside the square', () => {
    const reach: number[] = []
    for (let i = 0; i < 48; i += 1) {
      const a = (i / 48) * Math.PI * 2
      let r = 0
      while (insideEdge(Math.cos(a) * r, Math.sin(a) * r) > 0) r += 0.25
      reach.push(r)
      expect(mountainHeight(Math.cos(a) * (r + 1), Math.sin(a) * (r + 1))).toBeLessThan(0.05)
    }
    expect(Math.max(...reach)).toBeLessThan(59)
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(3)
  })

  it('has a flat sea at the front', () => {
    expect(seaAt(0, 42)).toBe(1)
    expect(seaAt(0, -42)).toBe(0)
    expect(Math.abs(mountainHeight(-6, 42) - mountainHeight(6, 42))).toBeLessThan(0.05)
  })
})
