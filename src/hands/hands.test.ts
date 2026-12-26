import { describe, expect, it } from 'vitest'
import { ShapeQueue } from '../snow/ShapeQueue'
import { isPinching } from './pinch'
import { MAX_LIFT, RaiseStroke } from './raiseStroke'

describe('pinching', () => {
  it('closes at 2 cm and only opens past 3.5 cm', () => {
    expect(isPinching(false, 0.021)).toBe(false)
    expect(isPinching(false, 0.019)).toBe(true)
    expect(isPinching(true, 0.03)).toBe(true)
    expect(isPinching(true, 0.036)).toBe(false)
  })
})

describe('raising snow', () => {
  const start = () => {
    const queue = new ShapeQueue()
    const stroke = new RaiseStroke(queue)
    stroke.begin(0, 0, 10)
    return { queue, stroke }
  }

  it('answers on the pinch itself', () => {
    const { queue, stroke } = start()
    expect(queue.busy).toBe(true)
    expect(stroke.shape!.height).toBeGreaterThan(1)
  })

  it('grows taller as the hand lifts, up to a limit, and never shrinks', () => {
    const { stroke } = start()
    const first = stroke.shape!.height
    stroke.move(0, 0, 18)
    const lifted = stroke.shape!.height
    expect(lifted).toBeGreaterThan(first)
    stroke.move(0, 0, 11)
    expect(stroke.shape!.height).toBe(lifted)
    stroke.move(0, 0, 900)
    expect(stroke.shape!.height).toBe(MAX_LIFT)
  })

  it('becomes a ramp toward the hand when dragged', () => {
    const { stroke } = start()
    stroke.move(12, 0, 14)
    expect(stroke.shape!.length).toBeCloseTo(12)
    expect(stroke.shape!.heading).toBeCloseTo(Math.PI / 2)
  })

  it('does nothing after the hand is lost', () => {
    const { stroke } = start()
    stroke.end()
    stroke.move(20, 20, 30)
    expect(stroke.shape).toBeNull()
  })

  it('ignores positions that are not numbers', () => {
    const { stroke } = start()
    stroke.move(NaN, 0, 12)
    expect(stroke.shape!.length).toBe(0)
  })
})
