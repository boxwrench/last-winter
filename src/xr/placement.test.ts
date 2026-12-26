import { describe, expect, it } from 'vitest'
import { insideOutline, mountainWidth } from './placement'

const table = [{ x: -0.6, z: -0.4 }, { x: 0.6, z: -0.4 }, { x: 0.6, z: 0.4 }, { x: -0.6, z: 0.4 }]

describe('placing the mountain', () => {
  it('knows whether a point is on the table', () => {
    expect(insideOutline(table, 0.5, 0.3)).toBe(true)
    expect(insideOutline(table, 0.7, 0)).toBe(false)
    expect(insideOutline([], 0, 0)).toBe(false)
  })
  it('fits the table, between 60 cm and 1 m', () => {
    expect(mountainWidth(table)).toBeCloseTo(0.8)
    expect(mountainWidth(table.map(({ x, z }) => ({ x: x * 0.3, z: z * 0.3 })))).toBe(0.6)
    expect(mountainWidth(table.map(({ x, z }) => ({ x: x * 5, z: z * 5 })))).toBe(1)
  })
})
