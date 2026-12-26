import * as THREE from 'three'
import { insideOutline, type OutlinePoint } from '../xr/placement'

const DOWN = new THREE.Vector3(0, -1, 0)
const UP = new THREE.Vector3(0, 1, 0)

/** A real wall, floor or table that ice can take to. */
export interface Surface {
  readonly normal: THREE.Vector3
  /** Metres along a ray to this surface, or null if it misses. `direction` has length 1. */
  hit(from: THREE.Vector3, direction: THREE.Vector3): number | null
}

/** A flat surface found by the headset: its y axis stands out of it, its outline lies in x and z. */
export function createSurface(toRoom: THREE.Matrix4, outline: readonly OutlinePoint[]): Surface {
  const toPlane = toRoom.clone().invert()
  const o = new THREE.Vector3()
  const d = new THREE.Vector3()
  return {
    normal: new THREE.Vector3().setFromMatrixColumn(toRoom, 1).normalize(),
    hit(from, direction) {
      o.copy(from).applyMatrix4(toPlane)
      d.copy(direction).transformDirection(toPlane)
      if (Math.abs(d.y) < 1e-5) return null
      const away = -o.y / d.y
      return away >= 0 && insideOutline(outline, o.x + d.x * away, o.z + d.z * away) ? away : null
    },
  }
}

/** Stands in for the floor when the headset has not been shown one. */
export const endlessFloor = (y: number): Surface => ({
  normal: UP,
  hit: (from, direction) => (direction.y < -1e-5 && from.y >= y ? (y - from.y) / direction.y : null),
})

function nearest(surfaces: readonly Surface[], from: THREE.Vector3, direction: THREE.Vector3, within: number) {
  let best: { surface: Surface; away: number } | null = null
  for (const surface of surfaces) {
    const away = surface.hit(from, direction)
    if (away !== null && away <= (best?.away ?? within)) best = { surface, away }
  }
  return best
}

export interface Spire {
  readonly at: THREE.Vector3
  readonly normal: THREE.Vector3
  readonly seed: number
  target: number
  height: number
  age: number
}
export interface Frost {
  readonly at: THREE.Vector3
  readonly normal: THREE.Vector3
  readonly size: number
  readonly seed: number
  age: number
}
interface Bolt {
  readonly at: THREE.Vector3
  readonly velocity: THREE.Vector3
  readonly surfaces: readonly Surface[]
  age: number
}
interface Hold {
  readonly startY: number
  readonly last: THREE.Vector3
  readonly velocity: THREE.Vector3
  /** Fastest the hand moved in the last moments: fingers open late in a throw. */
  readonly fastest: THREE.Vector3
  fastestAge: number
  readonly surfaces: readonly Surface[]
  readonly spires: Spire[]
}

export const MAX_SPIRES = 40
export const MAX_FROSTS = 24
/** Seconds the ice stays, then the seconds it takes to go. */
export const SPIRE_STAYS = 45
export const FROST_STAYS = 60
export const MELTS_IN = 4
/** Metres a second: slower than this shapes ice, faster throws it. */
const THROW = 1.1
const REMEMBERS = 0.15
const SPACING = 0.17
const MOST_IN_A_ROW = 12

/**
 * What the hands do away from the mountain. Pinch and lift, and ice rises from
 * whatever real surface is below. Pinch and throw, and frost lands where it hits.
 * Metres, in the room.
 */
export class RoomPower {
  public readonly spires: Spire[] = []
  public readonly frosts: Frost[] = []
  public readonly bolts: Bolt[] = []
  /** Bursts of snow waiting to be drawn. */
  public readonly bursts: { readonly at: THREE.Vector3; readonly normal: THREE.Vector3 }[] = []
  /** How much cold each hand has gathered, 0 to 1. */
  public readonly charge = [0, 0]
  private readonly holds: (Hold | null)[] = [null, null]
  private readonly step = new THREE.Vector3()

  public isHolding(hand: number): boolean {
    return this.holds[hand] !== null
  }

  public begin(hand: number, point: THREE.Vector3, surfaces: readonly Surface[]): void {
    this.holds[hand] = {
      startY: point.y, last: point.clone(), velocity: new THREE.Vector3(), fastest: new THREE.Vector3(), fastestAge: 0, surfaces, spires: [],
    }
  }

  /** `canGrow` is false over the mountain, which has its own snow. */
  public move(hand: number, point: THREE.Vector3, delta: number, canGrow: boolean): void {
    const hold = this.holds[hand]
    if (!hold || delta <= 0) return
    this.step.subVectors(point, hold.last).divideScalar(delta)
    hold.velocity.lerp(this.step, 1 - Math.exp(-delta / 0.035))
    hold.last.copy(point)
    hold.fastestAge += delta
    if (hold.fastestAge > REMEMBERS || hold.velocity.lengthSq() >= hold.fastest.lengthSq()) {
      hold.fastest.copy(hold.velocity)
      hold.fastestAge = 0
    }
    const lift = point.y - hold.startY
    if (!canGrow || lift < 0.03 || hold.velocity.length() > THROW * 0.8) return
    const below = nearest(hold.surfaces, point, DOWN, 3)
    if (!below || below.surface.normal.y < 0.5) return
    // Far below, on the floor, it stands tall. Close under the hand it stays small.
    const height = below.away - lift > 0.55 ? Math.min(0.9, lift * 2.8) : Math.min(0.24, lift * 0.9)
    const x = point.x
    const z = point.z
    let spire = hold.spires.find(({ at }) => Math.hypot(at.x - x, at.z - z) < SPACING)
    if (!spire) {
      if (hold.spires.length >= MOST_IN_A_ROW) return
      spire = this.addSpire(new THREE.Vector3(x, point.y - below.away, z), UP, height)
      hold.spires.push(spire)
    }
    spire.target = Math.max(spire.target, height)
  }

  /** Lets go. A moving hand throws, even if the headset has just lost sight of it. */
  public end(hand: number): void {
    const hold = this.holds[hand]
    if (!hold) return
    this.holds[hand] = null
    const speed = hold.fastest.length()
    if (speed < THROW) return
    // Ice begun by the swing itself was not meant.
    for (const spire of hold.spires) this.remove(this.spires, spire)
    this.bolts.push({
      at: hold.last.clone(),
      velocity: hold.fastest.clone().multiplyScalar(Math.max(3.5, Math.min(9, speed * 2.2)) / speed),
      surfaces: hold.surfaces,
      age: 0,
    })
  }

  public update(delta: number): void {
    this.charge.forEach((charge, i) => {
      this.charge[i] = charge + ((this.holds[i] ? 1 : 0) - charge) * (1 - Math.exp(-delta * 5))
    })
    for (const bolt of [...this.bolts]) {
      bolt.age += delta
      bolt.velocity.y -= 1.6 * delta
      const speed = bolt.velocity.length()
      const direction = bolt.velocity.clone().divideScalar(speed)
      const hit = nearest(bolt.surfaces, bolt.at, direction, speed * delta)
      bolt.at.addScaledVector(direction, hit?.away ?? speed * delta)
      if (hit) this.land(bolt.at, hit.surface.normal, direction)
      else if (bolt.age > 1.6) this.bursts.push({ at: bolt.at.clone(), normal: UP })
      if (hit || bolt.age > 1.6) this.remove(this.bolts, bolt)
    }
    for (const spire of [...this.spires]) {
      spire.age += delta
      const melting = spire.age > SPIRE_STAYS
      spire.height += ((melting ? 0 : spire.target) - spire.height) * (1 - Math.exp(-delta * (melting ? 1.2 : 9)))
      if (spire.age > SPIRE_STAYS + MELTS_IN) this.remove(this.spires, spire)
    }
    for (const frost of [...this.frosts]) {
      frost.age += delta
      if (frost.age > FROST_STAYS + MELTS_IN) this.remove(this.frosts, frost)
    }
  }

  public clear(): void {
    this.holds.fill(null)
    this.charge.fill(0)
    for (const list of [this.spires, this.frosts, this.bolts, this.bursts]) list.length = 0
  }

  private land(at: THREE.Vector3, facing: THREE.Vector3, direction: THREE.Vector3): void {
    // Out of the side that was struck, whichever way the headset drew the plane.
    const normal = facing.clone().multiplyScalar(facing.dot(direction) > 0 ? -1 : 1)
    this.addFrost(at, normal, 0.75)
    this.addSpire(at.clone(), normal, 0.2)
    this.bursts.push({ at: at.clone(), normal })
  }

  private addSpire(at: THREE.Vector3, normal: THREE.Vector3, target: number): Spire {
    const spire = { at, normal: normal.clone(), seed: Math.random(), target, height: 0, age: 0 }
    this.spires.push(spire)
    if (this.spires.length > MAX_SPIRES) this.spires.shift()
    return spire
  }

  private addFrost(at: THREE.Vector3, normal: THREE.Vector3, size: number): void {
    this.frosts.push({ at: at.clone(), normal: normal.clone(), size, seed: Math.random(), age: 0 })
    if (this.frosts.length > MAX_FROSTS) this.frosts.shift()
  }

  private remove<T>(list: T[], item: T): void {
    const index = list.indexOf(item)
    if (index >= 0) list.splice(index, 1)
  }
}
