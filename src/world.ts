import * as THREE from 'three'
import { COLD_STEPS } from './cold/cold'
import { createHand, type HandState } from './hands/readHands'
import { RaiseStroke } from './hands/raiseStroke'
import { insideEdge } from './mountain/mountainMap'
import { ShapeQueue } from './snow/ShapeQueue'
import { SnowField } from './snow/SnowField'

/** How far above the snow a hand can be and still take hold of it, in mountain units. */
const REACH = 14

/** Everything that changes while playing. Components move and draw it. */
export class World {
  public readonly shapes = new ShapeQueue()
  public readonly field = new SnowField()
  /** One stroke per hand. The mouse uses the first. */
  public readonly strokes = [new RaiseStroke(this.shapes), new RaiseStroke(this.shapes)]
  /** Where each hand points on the snow: x, z, ring size, how visible. */
  public readonly cursors = [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)]
  /** Left and right, as last seen by the headset. */
  public readonly hands: readonly [HandState, HandState] = [createHand(), createHand()]
  public cold = 0
  public coldTarget: number = COLD_STEPS[0]
  /** Counts fresh starts, so the drawn snow knows to clear itself. */
  public starts = 0

  public canReach(x: number, y: number, z: number): boolean {
    return insideEdge(x, z) > 1 && y - this.field.getHeight(x, z) < REACH
  }

  public colder(): void {
    const next = COLD_STEPS.findIndex((step) => step === this.coldTarget) + 1
    this.coldTarget = COLD_STEPS[next % COLD_STEPS.length]
  }

  public startAgain(): void {
    for (const stroke of this.strokes) stroke.end()
    this.shapes.clear()
    this.field.clear()
    this.starts += 1
  }
}
