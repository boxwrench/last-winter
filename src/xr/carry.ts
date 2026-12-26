export interface Spot {
  readonly x: number
  readonly y: number
  readonly z: number
}
export interface Standing extends Spot {
  /** Turn about the upright axis, in radians. */
  readonly yaw: number
}

const middle = (hands: readonly Spot[]) => ({
  x: hands.reduce((sum, hand) => sum + hand.x, 0) / hands.length,
  y: hands.reduce((sum, hand) => sum + hand.y, 0) / hands.length,
  z: hands.reduce((sum, hand) => sum + hand.z, 0) / hands.length,
})
const angle = ([a, b]: readonly Spot[]) => (b === undefined ? 0 : Math.atan2(-(b.z - a.z), b.x - a.x))

/** Carries the mountain in one hand, or turns it with two. Begin again whenever a hand joins or leaves. */
export class Carry {
  private from: Standing = { x: 0, y: 0, z: 0, yaw: 0 }
  private held: Spot = { x: 0, y: 0, z: 0 }
  private heldAngle = 0

  public begin(from: Standing, hands: readonly Spot[]): void {
    this.from = { ...from }
    this.held = middle(hands)
    this.heldAngle = angle(hands)
  }

  public move(hands: readonly Spot[]): Standing {
    const now = middle(hands)
    const turn = angle(hands) - this.heldAngle
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)
    const dx = this.from.x - this.held.x
    const dz = this.from.z - this.held.z
    return {
      x: now.x + dx * cos + dz * sin,
      y: this.from.y + now.y - this.held.y,
      z: now.z - dx * sin + dz * cos,
      yaw: this.from.yaw + turn,
    }
  }
}

/** Metres from a table at which the mountain drops onto it. */
const SETTLES_WITHIN = 0.06

export function settleHeight(y: number, tables: readonly number[]): number {
  const nearest = tables.reduce((best, table) => (Math.abs(table - y) < Math.abs(best - y) ? table : best), Infinity)
  return Math.abs(nearest - y) <= SETTLES_WITHIN ? nearest : y
}
