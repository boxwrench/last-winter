import { CELL, crackDepth, crackFilled, edgeHolds, edgeInside, mountainHeight, POINTS, SEGMENTS, SIZE } from '../mountain/mountainMap'
import { slideStep } from './slide'
import { SOFTENS, type Touch, touchFelt } from './touches'
import { shapeHeight, type SnowShape } from './snowShape'

/**
 * Seconds between slides. The drawn snow has cells half as wide and slides 72
 * times a second; at a quarter of that, both settle at the same pace.
 */
const SLIDE_INTERVAL = 4 / 72

/** The snow that game rules read. It follows the same formulas as the drawn snow in SnowBuffer. */
export class SnowField {
  public readonly raised = new Float32Array(POINTS * POINTS)
  /** 0 loose to 1 frozen hard. */
  public readonly ice = new Float32Array(POINTS * POINTS)
  private readonly scratch = new Float32Array(POINTS * POINTS)
  private owed = 0
  // Rows and columns that hold raised snow; empty when first > last.
  private firstRow = POINTS
  private lastRow = -1
  private firstColumn = POINTS
  private lastColumn = -1

  public clear(): void {
    this.raised.fill(0)
    this.ice.fill(0)
    this.owed = 0
    this.firstRow = this.firstColumn = POINTS
    this.lastRow = this.lastColumn = -1
  }

  public apply(shapes: readonly SnowShape[]): void {
    for (const shape of shapes) {
      const reach = Math.ceil((shape.length + shape.width) / CELL) + 1
      const column = Math.round((shape.x + SIZE / 2) / CELL)
      const row = Math.round((SIZE / 2 - shape.z) / CELL)
      const firstRow = Math.max(0, row - reach)
      const lastRow = Math.min(SEGMENTS, row + reach)
      const firstColumn = Math.max(0, column - reach)
      const lastColumn = Math.min(SEGMENTS, column + reach)
      for (let r = firstRow; r <= lastRow; r += 1) {
        for (let c = firstColumn; c <= lastColumn; c += 1) {
          const i = r * POINTS + c
          const wanted = shapeHeight(shape, c * CELL - SIZE / 2, SIZE / 2 - r * CELL)
          if (wanted <= this.raised[i]) continue
          // New snow buries the ice.
          if (wanted > this.raised[i] + 0.05) this.ice[i] = 0
          this.raised[i] = wanted
        }
      }
      this.firstRow = Math.min(this.firstRow, firstRow)
      this.lastRow = Math.max(this.lastRow, lastRow)
      this.firstColumn = Math.min(this.firstColumn, firstColumn)
      this.lastColumn = Math.max(this.lastColumn, lastColumn)
    }
  }

  public slide(dt: number): void {
    this.owed += Math.min(dt, 0.05)
    if (this.owed < SLIDE_INTERVAL || this.lastRow < 0) return
    this.owed -= SLIDE_INTERVAL
    // Snow may spill one cell past where it was.
    this.firstRow = Math.max(0, this.firstRow - 1)
    this.lastRow = Math.min(SEGMENTS, this.lastRow + 1)
    this.firstColumn = Math.max(0, this.firstColumn - 1)
    this.lastColumn = Math.min(SEGMENTS, this.lastColumn + 1)
    slideStep(this.raised, this.scratch, POINTS, CELL, this.firstRow, this.lastRow, this.firstColumn, this.lastColumn, this.ice)
  }

  public touch(touches: readonly Touch[]): void {
    for (const { x, z, radius, blow, freeze } of touches) {
      const reach = Math.ceil(radius / CELL) + 1
      const column = Math.round((x + SIZE / 2) / CELL)
      const row = Math.round((SIZE / 2 - z) / CELL)
      for (let r = Math.max(0, row - reach); r <= Math.min(SEGMENTS, row + reach); r += 1) {
        for (let c = Math.max(0, column - reach); c <= Math.min(SEGMENTS, column + reach); c += 1) {
          const i = r * POINTS + c
          const felt = touchFelt(Math.hypot(c * CELL - SIZE / 2 - x, SIZE / 2 - r * CELL - z), radius)
          this.raised[i] = Math.max(0, this.raised[i] - blow * felt * (1 - this.ice[i]))
          this.ice[i] = Math.max(this.ice[i], freeze * felt)
        }
      }
    }
  }

  /** Spring: everything raised or frozen sinks away. */
  public melt(amount: number): void {
    if (amount <= 0) return
    for (let i = 0; i < this.raised.length; i += 1) {
      if (this.raised[i] > 0) this.raised[i] = Math.max(0, this.raised[i] - amount)
      if (this.ice[i] > 0) this.ice[i] = Math.max(0, this.ice[i] - amount * SOFTENS)
    }
  }

  public getIce(x: number, z: number): number {
    const c = Math.round((x + SIZE / 2) / CELL)
    const r = Math.round((SIZE / 2 - z) / CELL)
    return c >= 0 && c <= SEGMENTS && r >= 0 && r <= SEGMENTS ? this.ice[r * POINTS + c] : 0
  }

  /** Raised snow at a point, between grid points. */
  public getOffset(x: number, z: number): number {
    const gx = (x + SIZE / 2) / CELL
    const gr = (SIZE / 2 - z) / CELL
    if (!(gx >= 0 && gx <= SEGMENTS && gr >= 0 && gr <= SEGMENTS)) return 0
    const c = Math.min(SEGMENTS - 1, Math.floor(gx))
    const r = Math.min(SEGMENTS - 1, Math.floor(gr))
    const fx = gx - c
    const fr = gr - r
    const i = r * POINTS + c
    const near = this.raised[i] * (1 - fx) + this.raised[i + 1] * fx
    const far = this.raised[i + POINTS] * (1 - fx) + this.raised[i + POINTS + 1] * fx
    return near * (1 - fr) + far * fr
  }

  public getHeight(x: number, z: number): number {
    const offset = this.getOffset(x, z)
    if (offset === 0) return mountainHeight(x, z)
    const raised = offset * edgeHolds(edgeInside(x, z))
    return mountainHeight(x, z) + raised + crackDepth(x, z) * crackFilled(raised)
  }
}
