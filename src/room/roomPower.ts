import * as THREE from 'three'
import type { Cue } from '../sound/mix'
import { insideOutline, type OutlinePoint } from '../xr/placement'

const UP = new THREE.Vector3(0, 1, 0)

/** A real wall, floor or table that ice can take to. */
export interface Surface {
  readonly normal: THREE.Vector3
  /** Metres along a ray to this surface, or null if it misses. `direction` has length 1. */
  hit(from: THREE.Vector3, direction: THREE.Vector3): number | null
  /** Set by a surface that answers in its own way, as the mountain does. */
  touched?(at: THREE.Vector3, how: 'freeze' | 'blow', delta: number): void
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

/** Metres to each stand-in wall. */
const WALLS_AT = 2.4

/** Four walls round the player, squared to the way they face, for a headset that has not been shown any. */
export function defaultWalls(eye: THREE.Vector3, ahead: THREE.Vector3): Surface[] {
  const facing = Math.atan2(-ahead.x, -ahead.z)
  const outline = [{ x: -WALLS_AT, z: -2 }, { x: WALLS_AT, z: -2 }, { x: WALLS_AT, z: 2 }, { x: -WALLS_AT, z: 2 }]
  return [0, 1, 2, 3].map((quarter) => {
    const turn = new THREE.Quaternion().setFromAxisAngle(UP, facing + quarter * (Math.PI / 2))
    const at = new THREE.Vector3(0, 0, -WALLS_AT).applyQuaternion(turn).add(eye).setY(1.5)
    // Stood upright, so its y axis points back at the player.
    turn.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2))
    return createSurface(new THREE.Matrix4().compose(at, turn, new THREE.Vector3(1, 1, 1)), outline)
  })
}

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
  readonly target: number
  height: number
  age: number
}
export interface Frost {
  readonly at: THREE.Vector3
  readonly normal: THREE.Vector3
  size: number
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
  readonly last: THREE.Vector3
  readonly velocity: THREE.Vector3
  /** Fastest the hand moved in the last moments: fingers open late in a throw. */
  readonly fastest: THREE.Vector3
  fastestAge: number
  readonly surfaces: readonly Surface[]
}

/** The left hand commands the blizzard; the right hand throws. */
export const STORM_HAND = 0
export const THROW_HAND = 1
export const MAX_SPIRES = 54
export const MAX_FROSTS = 16
/** Seconds the ice stays, then the seconds it takes to go. */
export const SPIRE_STAYS = 16
export const FROST_STAYS = 22
export const MELTS_IN = 4
/** Metres a second a hand must move to throw. */
const THROW = 1.1
const REMEMBERS = 0.15
/** Metres the blown snow reaches, and seconds between the marks it leaves. */
const BLOWS_TO = 4
const MARKS_EVERY = 0.3
/** Seconds between spires called from the floor, and how many make the ring. */
const ICE_EVERY = 0.08
const ICE_RING = 24

/**
 * What the hands do away from the mountain. Pinch and throw with one, and frost
 * lands where it hits. Pinch with the other, and it blows snow that freezes what
 * it reaches. Metres, in the room.
 */
export class RoomPower {
  public readonly spires: Spire[] = []
  public readonly frosts: Frost[] = []
  public readonly bolts: Bolt[] = []
  /** Bursts of snow waiting to be drawn. */
  public readonly bursts: { readonly at: THREE.Vector3; readonly normal: THREE.Vector3; readonly size?: number }[] = []
  /** Sounds waiting to be played. */
  public readonly cues: { readonly name: Cue; readonly at: THREE.Vector3 }[] = []
  /** How much cold each hand has gathered, 0 to 1. */
  public readonly charge = [0, 0]
  private hold: Hold | null = null
  private blowingAt: readonly Surface[] | null = null
  /** Metres to whatever the blown snow meets. */
  public blowsTo = BLOWS_TO
  private untilMark = 0
  private untilIce = 0
  private called = 0
  private readonly step = new THREE.Vector3()

  public isHolding(hand: number): boolean {
    return hand === THROW_HAND ? this.hold !== null : this.blowingAt !== null
  }

  public startBlowing(surfaces: readonly Surface[]): void {
    this.blowingAt = surfaces
    this.untilMark = MARKS_EVERY
  }

  public blow(from: THREE.Vector3, direction: THREE.Vector3, delta: number): void {
    if (!this.blowingAt) return
    const hit = nearest(this.blowingAt, from, direction, BLOWS_TO)
    this.blowsTo = hit?.away ?? BLOWS_TO
    if (hit?.surface.touched) {
      const at = from.clone().addScaledVector(direction, hit.away)
      hit.surface.touched(at, 'blow', delta)
      if (Math.random() < delta * 14) this.bursts.push({ at, normal: direction.clone().setY(0.5).normalize(), size: 0.12 })
      return
    }
    this.untilMark -= delta
    if (this.untilMark > 0 || !hit) return
    this.untilMark = MARKS_EVERY
    const at = from.clone().addScaledVector(direction, hit.away)
    const { normal } = hit.surface
    const old = this.frosts.find((frost) => frost.at.distanceTo(at) < 0.35 && Math.abs(frost.normal.dot(normal)) > 0.9)
    if (old) old.size = Math.min(1.2, old.size + 0.06)
    else this.addFrost(at, this.outward(normal, direction), 0.45)
  }

  public stopBlowing(): void {
    this.blowingAt = null
  }

  /** Breaks ice out of the floor round the mountain, from both sides to the back, always in sight and never at your feet. */
  public callIce(eye: THREE.Vector3, delta: number, surfaces: readonly Surface[], mountain: THREE.Vector3, radius = 0.425): void {
    this.untilIce -= delta
    if (this.untilIce > 0) return
    this.untilIce = ICE_EVERY
    const turn = this.called % ICE_RING
    if (turn === 0) this.cues.push({ name: 'ice-rise', at: mountain.clone() })
    this.called += 1
    const side = turn % 2 === 0 ? 1 : -1
    const round = Math.atan2(eye.x - mountain.x, eye.z - mountain.z) + side * (1.2 + (Math.floor(turn / 2) / (ICE_RING / 2 - 1)) * 1.85)
    const out = radius * 1.15 + 0.27 + 0.24 * Math.random()
    const at = new THREE.Vector3(mountain.x + Math.sin(round) * out, mountain.y - 0.05, mountain.z + Math.cos(round) * out)
    const below = nearest(surfaces.filter(({ normal }) => Math.abs(normal.y) > 0.8), at, new THREE.Vector3(0, -1, 0), 3)
    // Where no floor is known to be, it is taken to be at the room's own level.
    at.y = below ? at.y - below.away : 0
    const height = Math.max(0.3, Math.min(1.2, mountain.y - at.y + 0.05 + 0.3 * Math.random()))
    this.addSpire(at, UP, height)
    if (turn % 4 === 0) this.addFrost(at, UP, 0.5)
    this.bursts.push({ at: at.clone().setY(mountain.y), normal: UP })
  }

  public begin(point: THREE.Vector3, surfaces: readonly Surface[]): void {
    this.hold = { last: point.clone(), velocity: new THREE.Vector3(), fastest: new THREE.Vector3(), fastestAge: 0, surfaces }
  }

  public move(point: THREE.Vector3, delta: number): void {
    const { hold } = this
    if (!hold || delta <= 0) return
    this.step.subVectors(point, hold.last).divideScalar(delta)
    hold.velocity.lerp(this.step, 1 - Math.exp(-delta / 0.035))
    hold.last.copy(point)
    hold.fastestAge += delta
    if (hold.fastestAge > REMEMBERS || hold.velocity.lengthSq() >= hold.fastest.lengthSq()) {
      hold.fastest.copy(hold.velocity)
      hold.fastestAge = 0
    }
  }

  /** Lets go. A moving hand throws, even if the headset has just lost sight of it. */
  public end(): void {
    const { hold } = this
    if (!hold) return
    this.hold = null
    const speed = hold.fastest.length()
    if (speed < THROW) return
    this.cues.push({ name: 'throw', at: hold.last.clone() })
    this.bolts.push({
      at: hold.last.clone(),
      velocity: hold.fastest.clone().multiplyScalar(Math.max(3.5, Math.min(9, speed * 2.2)) / speed),
      surfaces: hold.surfaces,
      age: 0,
    })
  }

  public update(delta: number): void {
    this.charge.forEach((charge, i) => {
      this.charge[i] = charge + ((this.isHolding(i) ? 1 : 0) - charge) * (1 - Math.exp(-delta * 5))
    })
    for (const bolt of [...this.bolts]) {
      bolt.age += delta
      bolt.velocity.y -= 1.6 * delta
      const speed = bolt.velocity.length()
      const direction = bolt.velocity.clone().divideScalar(speed)
      const hit = nearest(bolt.surfaces, bolt.at, direction, speed * delta)
      bolt.at.addScaledVector(direction, hit?.away ?? speed * delta)
      if (hit) this.cues.push({ name: 'freeze', at: bolt.at.clone() })
      if (hit?.surface.touched) {
        hit.surface.touched(bolt.at, 'freeze', delta)
        this.bursts.push({ at: bolt.at.clone(), normal: UP })
      } else if (hit) this.land(bolt.at, hit.surface.normal, direction)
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
    this.called = 0
    this.cues.length = 0
    this.hold = this.blowingAt = null
    this.charge.fill(0)
    for (const list of [this.spires, this.frosts, this.bolts, this.bursts]) list.length = 0
  }

  private land(at: THREE.Vector3, facing: THREE.Vector3, direction: THREE.Vector3): void {
    const normal = this.outward(facing, direction)
    this.addFrost(at, normal, 1)
    this.addSpire(at.clone(), normal, 0.3)
    this.bursts.push({ at: at.clone(), normal })
  }

  /** Out of the side that was struck, whichever way the headset drew the plane. */
  private outward(facing: THREE.Vector3, direction: THREE.Vector3): THREE.Vector3 {
    return facing.clone().multiplyScalar(facing.dot(direction) > 0 ? -1 : 1)
  }

  private addSpire(at: THREE.Vector3, normal: THREE.Vector3, target: number): void {
    this.spires.push({ at, normal: normal.clone(), seed: Math.random(), target, height: 0, age: 0 })
    if (this.spires.length > MAX_SPIRES) this.spires.shift()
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
