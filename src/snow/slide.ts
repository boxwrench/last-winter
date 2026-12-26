/** Loose snow slides until no face is steeper than 38 degrees. */
export const LOOSE_SNOW_SLOPE = Math.tan((38 * Math.PI) / 180)
/** Above this, exchange between four neighbours could overshoot and ring. */
export const SLIDE_RATE = 0.2
/**
 * Trickles below this, per unit of cell width, stop. The 16-bit snow texture would
 * round them away. Scaling by width makes coarse and fine snow rest at one slope.
 */
export const MIN_FLOW_PER_WIDTH = 0.0171
/** The deepest the powers can pile snow, in units. */
export const MAX_RAISED = 16

/**
 * Moves loose raised snow downhill between neighbouring cells, inside the given
 * rows and columns. What leaves one cell arrives in the next, so none is lost.
 * SnowBuffer's shader applies the same rule; keep the two in step.
 */
export function slideStep(
  raised: Float32Array, scratch: Float32Array, points: number, cell: number,
  firstRow: number, lastRow: number, firstColumn: number, lastColumn: number,
  ice?: Float32Array,
): void {
  const holdable = LOOSE_SNOW_SLOPE * cell
  const least = MIN_FLOW_PER_WIDTH * cell
  const exchange = (a: number, b: number) => {
    const drop = raised[a] - raised[b]
    const excess = Math.abs(drop) - holdable
    if (excess <= 0) return
    const from = drop > 0 ? a : b
    // Frozen snow holds its shape.
    const loose = ice ? 1 - Math.max(ice[a], ice[b]) : 1
    const flow = Math.min(raised[from] * 0.25, SLIDE_RATE * excess) * loose
    if (flow < least) return
    scratch[from] -= flow
    scratch[drop > 0 ? b : a] += flow
  }
  for (let row = firstRow; row <= lastRow; row += 1) {
    scratch.fill(0, row * points + firstColumn, row * points + lastColumn + 1)
  }
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      const i = row * points + column
      if (column < lastColumn) exchange(i, i + 1)
      if (row < lastRow) exchange(i, i + points)
    }
  }
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let i = row * points + firstColumn; i <= row * points + lastColumn; i += 1) raised[i] += scratch[i]
  }
}
