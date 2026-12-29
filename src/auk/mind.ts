import { insideEdge, seaAt } from '../mountain/mountainMap'
import { FRONT, LEGS } from '../story/way'
import type { Mood } from './mood'
import { findRoute, type Ground, type Route, type Spot, stillWalks } from './route'

/** Mountain units throughout: 1 is about 8 mm. */
export interface Surroundings {
  /** `busy` hands are shaping snow or holding a power, and lead nobody. */
  readonly hands: readonly { readonly x: number; readonly y: number; readonly z: number; readonly speed: number; readonly busy?: boolean }[]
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
  /** Somewhere it would like to be, and whom it looks at there. */
  readonly joins?: Spot & { readonly looks: Spot } | null
}

const FAST = 170
const STARTLED_FOR = 1.2
const STARTLES_WITHIN = 26
const PETS_WITHIN = 12
/** A hand this near, over the ground and above it, is one to follow. */
const NOTICES_WITHIN = 75
const NOTICES_BELOW = 45
/** It stops this close to the hand. */
const STOPS_AT = 7
/** It waddles after a near hand and scurries after a far one. */
const FOLLOWS = 8
const SCURRIES = 14
/** On its way home, a hand that does not move for this long is no longer interesting, until it does. */
const BORED_AFTER = 5
const MOVED = 6
/** On its way home it hurries. */
const HURRIES = 6.5
const THINKS_EVERY = 0.5
/** Seconds shut in a tiny space before it hops out. */
const PATIENCE = 6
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
  private apart = 0
  private lead = { x: 0, z: 0, stillFor: 0 }
  /** Where the hand was when it last chose a way to it; null while finding its own. */
  private sought: { x: number; z: number } | null = null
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
    if (around.joins && around.isWater(this.x, this.z)) {
      // Straight ashore, to see who it is.
      this.swimming = true
      this.paddle(delta, around.joins, SWIMS * 1.6)
      this.mood = 'curious'
      return
    }
    const near = around.hands
      .map((hand) => ({ hand, away: Math.hypot(hand.x - this.x, hand.y - around.heightAt(this.x, this.z) - 5, hand.z - this.z) }))
      .sort((a, b) => a.away - b.away)[0]
    if (near && near.away < STARTLES_WITHIN && near.hand.speed > FAST) this.startled = STARTLED_FOR
    else this.startled = Math.max(0, this.startled - delta)

    const petting = near !== undefined && this.startled === 0 && near.away < PETS_WITHIN
    this.held = petting
    this.petted = petting ? this.petted + delta : 0
    this.stormed = around.storm > 0.4 ? this.stormed + delta : 0

    this.walking = false
    let isBlocked = false
    const lead = this.startled === 0 ? this.findLead(delta, around) : null
    if (lead) isBlocked = !this.follow(delta, around, lead)
    else if (around.leg && this.startled === 0 && this.stormed === 0) isBlocked = !this.goHome(delta, around, around.leg)
    else if (around.joins && this.startled === 0) this.join(delta, around, around.joins)
    if (!this.walking && !isBlocked && !lead && !around.joins) this.face(0, delta)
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

  /** The hand to follow, if any: the nearest free one held low over the mountain. */
  private findLead(delta: number, around: Surroundings): { x: number; z: number } | null {
    let lead: { x: number; z: number } | null = null
    let nearest = NOTICES_WITHIN
    for (const { x, y, z, busy } of around.hands) {
      const flat = Math.hypot(x - this.x, z - this.z)
      if (busy || flat >= nearest || insideEdge(x, z) < -12 || y - around.heightAt(x, z) > NOTICES_BELOW) continue
      lead = { x, z }
      nearest = flat
    }
    if (!lead) {
      this.lead.stillFor = 0
      return null
    }
    if (Math.hypot(lead.x - this.lead.x, lead.z - this.lead.z) > MOVED) this.lead = { ...lead, stillFor: 0 }
    else this.lead.stillFor += delta
    // With nowhere else to be, it stays by you as long as you like.
    return (around.leg || around.joins) && this.lead.stillFor > BORED_AFTER ? null : lead
  }

  /** Comes to a hand by whatever way it can walk. False if something keeps it from getting near. */
  private follow(delta: number, around: Surroundings, hand: Spot, stopsAt = STOPS_AT): boolean {
    const away = Math.hypot(hand.x - this.x, hand.z - this.z)
    if (away < stopsAt) {
      this.face(Math.atan2(hand.x - this.x, hand.z - this.z), delta)
      this.route = null
      return true
    }
    this.untilThink -= delta
    if (!this.sought || !this.route || this.untilThink <= 0) {
      this.untilThink = THINKS_EVERY / 2
      const keeps = this.sought && this.route && this.route.path.length > 0
        && Math.hypot(hand.x - this.sought.x, hand.z - this.sought.z) < 1.5 && stillWalks(this.route.path, this.ground(around))
      if (!keeps) {
        this.route = findRoute(this, hand, hand, this.ground(around))
        this.sought = { ...hand }
      }
    }
    if (this.walk(delta, Math.min(SCURRIES, FOLLOWS + away * 0.12))) return true
    this.face(Math.atan2(hand.x - this.x, hand.z - this.z), delta)
    // As near as the ground allows is near enough, unless it is truly cut off.
    return away < PETS_WITHIN + 2
  }

  private ground({ heightAt, isWater, isDeep }: Surroundings): Ground {
    return { heightAt, canStand: (x, z) => z >= FRONT && insideEdge(x, z) >= 3 && !isWater(x, z) && !isDeep?.(x, z) }
  }

  /** One step along the chosen way. False at its end. */
  private walk(delta: number, speed: number): boolean {
    const path = this.route?.path ?? []
    while (path.length > 0 && Math.hypot(path[0].x - this.x, path[0].z - this.z) < 0.7) path.shift()
    if (path.length === 0) return false
    const [next] = path
    const far = Math.hypot(next.x - this.x, next.z - this.z)
    const step = Math.min(far, speed * delta)
    this.x += ((next.x - this.x) / far) * step
    this.z += ((next.z - this.z) / far) * step
    // It looks a little further along, so its head does not jerk from step to step.
    const ahead = path[Math.min(2, path.length - 1)]
    this.face(Math.atan2(ahead.x - this.x, ahead.z - this.z), delta)
    this.walking = true
    return true
  }

  /** Goes to keep someone company. Cut off for long, it hops over. */
  private join(delta: number, around: Surroundings, { looks, ...spot }: Spot & { readonly looks: Spot }): void {
    this.follow(delta, around, spot, 2.5)
    if (this.walking) {
      this.apart = 0
      return
    }
    this.face(Math.atan2(looks.x - this.x, looks.z - this.z), delta)
    this.apart = Math.hypot(spot.x - this.x, spot.z - this.z) < 5 ? 0 : this.apart + delta
    if (this.apart < PATIENCE) return
    this.apart = 0
    this.x = spot.x
    this.z = spot.z
    this.route = null
    this.hops += 1
  }

  private paddle(delta: number, to: Spot, speed: number): void {
    const far = Math.hypot(to.x - this.x, to.z - this.z)
    if (far < 0.001) return
    const step = Math.min(far, speed * delta)
    this.face(Math.atan2(to.x - this.x, to.z - this.z), delta)
    this.x += ((to.x - this.x) / far) * step
    this.z += ((to.z - this.z) / far) * step
  }

  /** Follows its own way. False while something stops it. */
  private goHome(delta: number, around: Surroundings, name: keyof typeof LEGS): boolean {
    const { goal, waits } = LEGS[name]
    if (this.sought) {
      // Back to its own way.
      this.sought = null
      this.route = null
    }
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
      const ground = this.ground(around)
      // Having chosen a way, it keeps to it until something is in the way.
      const keeps = this.route?.arrives && this.route.path.length > 0 && stillWalks(this.route.path, ground)
      if (!keeps) this.route = findRoute(this, goal, waits, ground)
    }
    if (!this.route) return false
    const { arrives, room } = this.route
    this.shutIn = !arrives && room < TIGHT ? this.shutIn + delta : 0
    if (this.shutIn > PATIENCE) {
      this.shutIn = 0
      this.x = this.safe.x
      this.z = this.safe.z
      this.route = null
      this.hops += 1
      return false
    }
    if (this.walk(delta, HURRIES)) return true
    this.face(arrives ? 0 : Math.atan2(goal.x - this.x, goal.z - this.z) * 0.6, delta)
    return arrives
  }

  /** Round and round the bay, for joy. */
  private swim(delta: number): void {
    const round = Math.atan2((this.z - 42) / 6, this.x / 16) + delta * 0.45
    this.paddle(delta, { x: Math.cos(round) * 16, z: 42 + Math.sin(round) * 6 }, SWIMS)
    this.walking = false
    this.held = false
    this.mood = this.time % 9 < 3 ? 'joyful' : 'curious'
  }

  private face(heading: number, delta: number): void {
    const turn = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading))
    this.heading += turn * (1 - Math.exp(-delta * 4))
  }
}
