import { describe, expect, it } from 'vitest'
import { mountainHeight } from '../mountain/mountainMap'
import { ShapeQueue } from './ShapeQueue'
import { LOOSE_SNOW_SLOPE, MAX_RAISED } from './slide'
import { SnowField } from './SnowField'
import { createShape, GROW_SECONDS } from './snowShape'

const CELL = 120 / 256
const full = (height = 10, length = 0) => ({ ...createShape(8, 5, 0, length, 12, height), age: GROW_SECONDS })
const total = (field: SnowField) => field.raised.reduce((sum, v) => sum + v, 0)

describe('raised snow', () => {
  it('adds to the mountain where it was cast and nowhere else', () => {
    const field = new SnowField()
    field.apply([full()])
    expect(field.getHeight(8, 5) - mountainHeight(8, 5)).toBeCloseTo(10, 0)
    expect(field.getHeight(-30, 5)).toBeCloseTo(mountainHeight(-30, 5), 5)
  })

  it('gives the same snow however often a shape is applied', () => {
    const field = new SnowField()
    field.apply([full()])
    const once = Float32Array.from(field.raised)
    for (let i = 0; i < 50; i += 1) field.apply([full()])
    expect(field.raised).toEqual(once)
  })

  it('never goes above the cap', () => {
    const field = new SnowField()
    field.apply([full(500)])
    expect(Math.max(...field.raised)).toBeLessThanOrEqual(MAX_RAISED)
  })

  it('climbs along a ramp toward its far end', () => {
    const field = new SnowField()
    field.apply([full(10, 24)])
    const at = (d: number) => field.getOffset(8, 5 + d)
    expect(at(22)).toBeGreaterThan(at(12))
    expect(at(12)).toBeGreaterThan(at(3))
  })

  it('settles to a slope loose snow can hold, losing almost none', () => {
    const field = new SnowField()
    field.apply([{ ...full(14), width: 6 }])
    const before = total(field)
    for (let i = 0; i < 1500; i += 1) field.slide(1 / 72)
    expect(Math.abs(total(field) - before) / before).toBeLessThan(0.001)
    let steepest = 0
    for (let x = -10; x < 26; x += CELL) {
      steepest = Math.max(steepest, Math.abs(field.getOffset(x + CELL, 5) - field.getOffset(x, 5)) / CELL)
    }
    // The least trickle that still moves leaves a hair over the ideal slope.
    expect(steepest).toBeLessThan(LOOSE_SNOW_SLOPE + 0.12)
  })
})

describe('the queue of growing shapes', () => {
  it('finishes a shape whatever the frame rate', () => {
    for (const fps of [20, 72]) {
      const queue = new ShapeQueue()
      const field = new SnowField()
      queue.add(createShape(8, 5, 0, 0, 12, 10))
      while (queue.busy) {
        queue.step(1 / fps)
        field.apply(queue.active)
      }
      expect(field.getOffset(8, 5)).toBeCloseTo(10, 0)
    }
  })
})
