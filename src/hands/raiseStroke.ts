import type { ShapeQueue } from '../snow/ShapeQueue'
import { createShape, type SnowShape } from '../snow/snowShape'

/** Snow that jumps up on the pinch itself, before the hand has moved. */
const FIRST_HEIGHT = 3
export const MAX_LIFT = 14
const LONGEST_RAMP = 34
/** Smaller drags than this are an unsteady hand, not a ramp. */
const DRAG_FROM = 3

/** One pinch: lift to raise a hill, drag to draw it out into a ramp. All in mountain units. */
export class RaiseStroke {
  public shape: SnowShape | null = null
  private startY = 0

  public constructor(private readonly queue: ShapeQueue) {}

  public begin(x: number, z: number, y: number): void {
    this.startY = y
    this.shape = this.queue.add(createShape(x, z, 0, 0, FIRST_HEIGHT + 5, FIRST_HEIGHT))
  }

  /** The hand is now over (x, z) at height y. Snow already raised never sinks back. */
  public move(x: number, z: number, y: number): void {
    const { shape } = this
    if (shape === null || !Number.isFinite(x + z + y)) return
    let grew = false
    const height = Math.min(MAX_LIFT, FIRST_HEIGHT + Math.max(0, y - this.startY))
    if (height > shape.height) {
      shape.height = height
      shape.width = height + 5
      grew = true
    }
    const drag = Math.hypot(x - shape.x, z - shape.z)
    const length = drag < DRAG_FROM ? 0 : Math.min(LONGEST_RAMP, drag)
    if (length > shape.length) {
      shape.length = length
      shape.heading = Math.atan2(x - shape.x, z - shape.z)
      grew = true
    }
    if (grew) this.queue.refresh(shape)
  }

  public end(): void {
    this.shape = null
  }
}
