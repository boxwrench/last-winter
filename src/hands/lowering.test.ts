import { describe, expect, it } from 'vitest'
import { Lowering } from './lowering'

const LIMIT = 0.7
const hold = (lowering: Lowering, y: number | null, seconds: number) => {
  let calls = 0
  for (let t = 0; t < seconds; t += 1 / 72) if (lowering.update(1 / 72, y, LIMIT)) calls += 1
  return calls
}
const fall = (lowering: Lowering, from: number, to: number, seconds: number) => {
  let calls = 0
  for (let t = 0; t < seconds; t += 1 / 72) if (lowering.update(1 / 72, from + (to - from) * (t / seconds), LIMIT)) calls += 1
  return calls
}

describe('letting a hand drop', () => {
  it('calls the ice once for each drop, for a couple of seconds', () => {
    const lowering = new Lowering()
    hold(lowering, 1.1, 0.5)
    fall(lowering, 1.1, 0.5, 0.3)
    expect(hold(lowering, 0.5, 5) / 72).toBeCloseTo(2, 0)
    expect(hold(lowering, 0.5, 5)).toBe(0)
    hold(lowering, 1.1, 0.5)
    expect(hold(lowering, 0.5, 3)).toBeGreaterThan(50)
  })
  it('does nothing for a hand that was low from the start', () => {
    expect(hold(new Lowering(), 0.5, 5)).toBe(0)
  })
  it('still works when the headset loses sight of the falling hand', () => {
    const lowering = new Lowering()
    hold(lowering, 1.1, 0.5)
    fall(lowering, 1.1, 0.8, 0.2)
    expect(hold(lowering, null, 3)).toBeGreaterThan(50)
  })
  it('does nothing when a still hand is lost', () => {
    const lowering = new Lowering()
    hold(lowering, 1.1, 1)
    expect(hold(lowering, null, 3)).toBe(0)
  })
})
