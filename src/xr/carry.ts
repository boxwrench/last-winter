export interface Spot {
  readonly x: number
  readonly y: number
  readonly z: number
}
export interface Standing extends Spot {
  /** Turn about the upright axis, in radians. */
  readonly yaw: number
  /** Metres across. */
  readonly size: number
}

const SMALLEST = 0.45
const LARGEST = 1.6
/** Hands turning the mountain never keep quite the same distance; this much of a change is ignored. */
const SLACK = 0.06
/** How much larger the hands ask for, given how much farther apart they are. */
function growth(ratio: number): number {
  return ratio > 1 + SLACK ? ratio - SLACK : ratio < 1 - SLACK ? ratio + SLACK : 1
}

const middle = (hands: readonly Spot[]) => ({
  x: hands.reduce((sum, hand) => sum + hand.x, 0) / hands.length,
  y: hands.reduce((sum, hand) => sum + hand.y, 0) / hands.length,
  z: hands.reduce((sum, hand) => sum + hand.z, 0) / hands.length,
})
const apart = ([a, b]: readonly Spot[]) => (b === undefined ? 0 : Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z))
const angle = ([a, b]: readonly Spot[]) => (b === undefined ? 0 : Math.atan2(-(b.z - a.z), b.x - a.x))

/** Carries the mountain in one hand; two turn it, and draw it larger or smaller. Begin again whenever a hand joins or leaves. */
export class Carry {
  private from: Standing = { x: 0, y: 0, z: 0, yaw: 0, size: 1 }
  private held: Spot = { x: 0, y: 0, z: 0 }
  private heldAngle = 0
  private heldApart = 0

  public begin(from: Standing, hands: readonly Spot[]): void {
    this.from = { ...from }
    this.held = middle(hands)
    this.heldAngle = angle(hands)
    this.heldApart = apart(hands)
  }

  public move(hands: readonly Spot[]): Standing {
    const now = middle(hands)
    const turn = angle(hands) - this.heldAngle
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)
    const wanted = this.from.size * (this.heldApart > 0.05 ? growth(apart(hands) / this.heldApart) : 1)
    const size = Math.max(SMALLEST, Math.min(LARGEST, wanted))
    // It grows about the point between the hands.
    const grown = size / this.from.size
    const dx = (this.from.x - this.held.x) * grown
    const dz = (this.from.z - this.held.z) * grown
    return {
      x: now.x + dx * cos + dz * sin,
      y: now.y + (this.from.y - this.held.y) * grown,
      z: now.z - dx * sin + dz * cos,
      yaw: this.from.yaw + turn,
      size,
    }
  }
}

/** Metres from a table at which the mountain drops onto it. */
const SETTLES_WITHIN = 0.06

export function settleHeight(y: number, tables: readonly number[]): number {
  const nearest = tables.reduce((best, table) => (Math.abs(table - y) < Math.abs(best - y) ? table : best), Infinity)
  return Math.abs(nearest - y) <= SETTLES_WITHIN ? nearest : y
}
