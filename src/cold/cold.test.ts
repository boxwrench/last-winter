import { describe, expect, it } from 'vitest'
import { blueOpacity, easeCold } from './cold'

describe('the cold', () => {
  it('takes seconds to change and gets there', () => {
    let cold = 0
    cold = easeCold(cold, 1, 1 / 72)
    expect(cold).toBeLessThan(0.02)
    for (let i = 0; i < 72 * 6; i += 1) cold = easeCold(cold, 1, 1 / 72)
    expect(cold).toBe(1)
  })
  it('does not jump after a long pause', () => {
    expect(easeCold(0, 1, 30)).toBeLessThan(0.05)
  })
  it('never hides more than 80% of the room', () => {
    expect(blueOpacity(1)).toBeCloseTo(0.8)
    expect(blueOpacity(5)).toBeCloseTo(0.8)
    expect(blueOpacity(0)).toBe(0)
  })
})
