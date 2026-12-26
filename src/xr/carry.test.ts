import { describe, expect, it } from 'vitest'
import { Carry, settleHeight } from './carry'

const at = (x: number, y: number, z: number) => ({ x, y, z })
const home = { x: 0, y: 0.74, z: -1, yaw: 0, size: 0.85 }

describe('carrying the mountain', () => {
  it('follows one hand exactly and does not turn', () => {
    const carry = new Carry()
    carry.begin(home, [at(0.4, 0.8, -0.5)])
    const moved = carry.move([at(0.6, 0.7, -0.4)])
    expect(moved.x).toBeCloseTo(0.2)
    expect(moved.y).toBeCloseTo(0.64)
    expect(moved.z).toBeCloseTo(-0.9)
    expect(moved.yaw).toBe(0)
  })

  it('turns with two hands, about the point between them', () => {
    const carry = new Carry()
    carry.begin(home, [at(-0.4, 0.8, 0), at(0.4, 0.8, 0)])
    const turned = carry.move([at(0, 0.8, 0.4), at(0, 0.8, -0.4)])
    expect(turned.yaw).toBeCloseTo(Math.PI / 2)
    // It was 1 m beyond the hands; it still is, a quarter turn round.
    expect(Math.hypot(turned.x, turned.z)).toBeCloseTo(1)
    expect(turned.x).toBeCloseTo(-1)
  })

  it('grows and shrinks as two hands draw apart or together, within reason', () => {
    const carry = new Carry()
    carry.begin(home, [at(-0.3, 0.8, 0), at(0.3, 0.8, 0)])
    expect(carry.move([at(-0.31, 0.8, 0), at(0.31, 0.8, 0)]).size).toBe(0.85)
    const larger = carry.move([at(-0.45, 0.8, 0), at(0.45, 0.8, 0)])
    expect(larger.size).toBeCloseTo(0.85 * 1.44)
    // The rings stay under the hands: it swells away from them, not through them.
    expect(larger.z).toBeCloseTo(-1.44)
    expect(carry.move([at(-3, 0.8, 0), at(3, 0.8, 0)]).size).toBe(1.6)
    expect(carry.move([at(-0.02, 0.8, 0), at(0.02, 0.8, 0)]).size).toBe(0.45)
  })

  it('does not jump when a second hand joins', () => {
    const carry = new Carry()
    carry.begin(home, [at(0.4, 0.8, -0.5)])
    const before = carry.move([at(0.5, 0.8, -0.5)])
    carry.begin(before, [at(0.5, 0.8, -0.5), at(-0.3, 0.8, -0.5)])
    const after = carry.move([at(0.5, 0.8, -0.5), at(-0.3, 0.8, -0.5)])
    expect(after.x).toBeCloseTo(before.x)
    expect(after.z).toBeCloseTo(before.z)
    expect(after.yaw).toBeCloseTo(before.yaw)
  })
})

describe('settling on a table', () => {
  it('drops onto a table that is close, and otherwise stays where it was put', () => {
    expect(settleHeight(0.77, [0.45, 0.74])).toBe(0.74)
    expect(settleHeight(0.9, [0.45, 0.74])).toBe(0.9)
    expect(settleHeight(0.9, [])).toBe(0.9)
  })
})
