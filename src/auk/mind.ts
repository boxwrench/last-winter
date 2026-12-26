import { insideEdge, seaAt } from '../mountain/mountainMap'
import { FRONT, LEGS } from '../story/way'
import type { Mood } from './mood'
import { findRoute, type Ground, type Route, stillWalks } from './route'

/** Mountain units throughout: 1 is about 8 mm. */
export interface Surroundings {
  readonly hands: readonly { readonly x: number; readonly y: number; readonly z: number; readonly speed: number }[]
  readonly storm: number
  readonly cold: number
  heightAt(x: number, z: number): number
  isWater(x: number, z: number): boolean
  /** The part of the way home it is on, if it has set out. */
  readonly leg?: keyof typeof LEGS | null
  /** Snow too deep and loose to wade. */
  isDeep?(x: number, z: number): boolean
  /** The winter is over, and the sea is its own again. */
  readonly swims?: boolean
}

const FAST = 90
const STARTLES_WITHIN = 26
const PETS_WITHIN = 12
const NOTICES_WITHIN = 48
const WALKS = 5
/** The steepest it can climb or dares go down: rise over run. */
const CLIMBS = 0.75
const LOOKS_AHEAD = 2.5
/** On its way home it hurries. */
const HURRIES = 6.5
const THINKS_EVERY = 0.5
/** Seconds shut in a tiny space before it hops out. */
const PATIENCE = 6
const DAWDLES = 5
const TIGHT = 8
const SWIMS = 7

/** The most level spot on the mountain's lower front. */
function findHome(heightAt: Surroundings['heightAt']): { x: number; z: number } {
  let best = { x: 0, z: 30, rough: Infinity }
  // West of the crack, with the whole way home before it.
  for (let x = -36; x <= -24; x += 2) {
    for (let z = 14; z <= 44; z += 2) {
      const here = heightAt(x, z)
      if (here < 4 || here > 20 || insideEdge(x, z) < 8 || seaAt(x, z) > 0) continue
      let rough = 0
      for (let a = 0; a < 8; a += 1) {
        for (const r of [2, 4, 6]) rough = Math.max(rough, Math.abs(heightAt(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r) - here))
      }
      if (rough < best.rough) best = { x, z, rough }
    }
  }
  return best
}

/** What the auk feels and where it goes. It only ever asks for kindness, never obeys. */
export class AukMind {
  public x: number
  public z: number
  /** The way it faces: 0 is toward the player. */
  public heading = 0
  public walking = false
  public mood: Mood = 'curious'
  /** A still hand rests beside it. */
  public held = false
  /** It stands where this part of its way ends. */
  public arrived = false
  /** It has hopped out of a tight place; the story may puff some snow. */
  public hops = 0
  public swimming = false
  private route: Route | null = null
  private untilThink = 0
  private shutIn = 0
  private safe: { x: number; z: number }
  private leg: Surroundings['leg'] = null
  private startled = 0
  private petted = 0
  private blocked = 0
  private stormed = 0
  private time = 0

  public constructor(heightAt: Surroundings['heightAt']) {
    const home = findHome(heightAt)
    this.x = home.x
    this.z = home.z
    this.safe = home
  }

  public update(delta: number, around: Surroundings): void {
    this.time += delta
    this.arrived = false
    this.swimming = around.swims === true
    if (this.swimming) {
      this.swim(delta)
      return
    }
    const near = around.hands
      .map((hand) => ({ hand, away: Math.hypot(hand.x - this.x, hand.y - around.heightAt(this.x, this.z) - 5, hand.z - this.z) }))
      .sort((a, b) => a.away - b.away)[0]
    if (near && near.away < STARTLES_WITHIN && near.hand.speed > FAST) this.startled = 2
    else this.startled = Math.max(0, this.startled - delta)

    const petting = near !== undefined && this.startled === 0 && near.away < PETS_WITHIN
    this.held = petting
    this.petted = petting ? this.petted + delta : 0
    this.stormed = around.storm > 0.4 ? this.stormed + delta : 0

    this.walking = false
    let isBlocked = false
    // It stops for a hand beside it, but not all day.
    if (around.leg && !(petting && this.petted < DAWDLES)) {
      if (this.startled === 0 && this.stormed === 0) isBlocked = !this.goHome(delta, around, around.leg)
    } else if (!around.leg && near && this.startled === 0 && this.stormed === 0 && !petting) {
      const dx = near.hand.x - this.x
      const dz = near.hand.z - this.z
      const flat = Math.hypot(dx, dz)
      if (flat > PETS_WITHIN * 0.6 && flat < NOTICES_WITHIN) {
        this.face(Math.atan2(dx, dz), delta)
        isBlocked = !this.step((dx / flat), (dz / flat), delta, around)
        this.walking = !isBlocked
      }
    }
    if (!this.walking && !isBlocked) this.face(0, delta)
    this.blocked = isBlocked ? this.blocked + delta : 0
    this.mood = this.feel(around)
  }

  /** Wind or frost has struck the mountain here. Close by, that is a fright. */
  public notice(x: number, z: number): void {
    if (Math.hypot(x - this.x, z - this.z) < 16) this.startled = Math.max(this.startled, 1.6)
  }

  private feel(around: Surroundings): Mood {
    if (this.startled > 0) return 'scared'
    // In a storm it takes heart from you, and leaves the dancing for later.
    if (this.petted > 0.6 && !this.walking) return this.stormed > 0 ? 'brave' : 'joyful'
    if (this.stormed > 0) return this.stormed < 5 ? 'scared' : 'cold'
    if (this.blocked > 0.4) return 'stuck'
    if (this.walking) return 'brave'
    if (around.cold > 0.9) return 'cold'
    return this.time % 16 < 11 ? 'curious' : 'brave'
  }

  /** Follows its own way. False while something stops it. */
  private goHome(delta: number, around: Surroundings, name: keyof typeof LEGS): boolean {
    const { goal, waits } = LEGS[name]
    if (this.leg !== name) {
      this.leg = name
      this.safe = { x: this.x, z: this.z }
      this.untilThink = 0
      this.route = null
    }
    if (Math.hypot(goal.x - this.x, goal.z - this.z) < 3) {
      this.arrived = true
      return true
    }
    this.untilThink -= delta
    if (this.untilThink <= 0 || !this.route) {
      this.untilThink = THINKS_EVERY
      const ground: Ground = {
        heightAt: around.heightAt,
        canStand: (x, z) => z >= FRONT && insideEdge(x, z) >= 3 && !around.isWater(x, z) && !around.isDeep?.(x, z),
      }
      // Having chosen a way, it keeps to it until something is in the way.
      const keeps = this.route?.arrives && this.route.path.length > 0 && stillWalks(this.route.path, ground)
      if (!keeps) this.route = findRoute(this, goal, waits, ground)
    }
    if (!this.route) return false
    const { path, arrives, room } = this.route
    this.shutIn = !arrives && room < TIGHT ? this.shutIn + delta : 0
    if (this.shutIn > PATIENCE) {
      this.shutIn = 0
      this.x = this.safe.x
      this.z = this.safe.z
      this.route = null
      this.hops += 1
      return false
    }
    while (path.length > 0 && Math.hypot(path[0].x - this.x, path[0].z - this.z) < 0.7) path.shift()
    if (path.length === 0) {
      this.face(arrives ? 0 : Math.atan2(goal.x - this.x, goal.z - this.z) * 0.6, delta)
      return arrives
    }
    const [next] = path
    const far = Math.hypot(next.x - this.x, next.z - this.z)
    const step = Math.min(far, HURRIES * delta)
    this.x += ((next.x - this.x) / far) * step
    this.z += ((next.z - this.z) / far) * step
    // It looks a little further along, so its head does not jerk from step to step.
    const ahead = path[Math.min(2, path.length - 1)]
    this.face(Math.atan2(ahead.x - this.x, ahead.z - this.z), delta)
    this.walking = true
    return true
  }

  /** Round and round the bay, for joy. */
  private swim(delta: number): void {
    const round = Math.atan2((this.z - 42) / 5, this.x / 13) + delta * 0.45
    const x = Math.cos(round) * 13
    const z = 42 + Math.sin(round) * 5
    const far = Math.hypot(x - this.x, z - this.z)
    const step = Math.min(far, SWIMS * delta)
    if (far > 0.001) {
      this.face(Math.atan2(x - this.x, z - this.z), delta)
      this.x += ((x - this.x) / far) * step
      this.z += ((z - this.z) / far) * step
    }
    this.walking = false
    this.held = false
    this.mood = this.time % 9 < 3 ? 'joyful' : 'curious'
  }

  private step(x: number, z: number, delta: number, { heightAt, isWater }: Surroundings): boolean {
    const here = heightAt(this.x, this.z)
    const aheadX = this.x + x * LOOKS_AHEAD
    const aheadZ = this.z + z * LOOKS_AHEAD
    if (insideEdge(aheadX, aheadZ) < 4 || isWater(aheadX, aheadZ)) return false
    if (Math.abs(heightAt(aheadX, aheadZ) - here) > CLIMBS * LOOKS_AHEAD) return false
    this.x += x * WALKS * delta
    this.z += z * WALKS * delta
    return true
  }

  private face(heading: number, delta: number): void {
    const turn = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading))
    this.heading += turn * (1 - Math.exp(-delta * 4))
  }
}
