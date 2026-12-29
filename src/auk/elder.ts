import { insideEdge } from '../mountain/mountainMap'
import type { Stage } from '../story/lines'
import { FLOATS_FOR } from '../story/story'
import { FLOE, FRONT, STROLL, WINDWARD } from '../story/way'
import type { Grumble } from './grumble'
import { findRoute, type Route, type Spot, stillWalks } from './route'

export interface ElderSurroundings {
  readonly stage: Stage
  /** Seconds into it. */
  readonly since: number
  readonly hands: readonly { readonly x: number; readonly y: number; readonly z: number; readonly speed: number }[]
  /** Someone is looking straight at it. */
  readonly watched: boolean
  /** Where that someone stands. */
  readonly eye: Spot
  heightAt(x: number, z: number): number
  /** Raised snow only. */
  raisedAt(x: number, z: number): number
  isWater(x: number, z: number): boolean
}

const SHUFFLES = 5.5
/** It thinks about it before it dares, and stands stiff for a while when seen. */
const DARES_AFTER = 0.7
const ACTS_INNOCENT_FOR = 1.6
/** Watched for this long altogether, it gives up pretending. */
const GIVES_IN_AFTER = 30
/** Kept from its way this long, it goes straight through. */
const STUBBORN_AFTER = 8
const LEANS_WITHIN = 17
const STILL = 60
/** A wall counts between these distances to windward, if it is this high. */
const WALL = { from: 5, to: 16, high: 3 } as const
const REST_IN_BAY: Spot = { x: 0, z: 42 }

/** What Skeggi does, and what it pretends to be doing. It is never scolded and never lost. */
export class ElderMind {
  public x: number = FLOE.from.x
  public z: number = FLOE.from.z
  public heading = 0
  public walking = false
  public swimming = false
  public grumble: Grumble = 'sulking'
  public arrived = false
  /** A hand rests beside it, and it is leaning. */
  public held = false
  /** Which side the hand is on: 1 its left, -1 its right. */
  public leansTo = 1
  /** How far it is out of the wind, 0 to 1. */
  public cover = 0
  /** Times it was seen walking. */
  public caught = 0
  private unseen = 0
  private innocent = 0
  private watchedFor = 0
  private kept = 0
  private untilThink = 0
  private route: Route | null = null

  public update(delta: number, around: ElderSurroundings): void {
    const { stage, since, eye } = around
    this.walking = this.swimming = this.held = false
    const away = Math.atan2(this.x - eye.x, this.z - eye.z)
    if (stage === 'floe') this.drift(since)
    else if (stage === 'scowl') this.settle()
    else if (stage === 'grump') {
      this.grumble = 'sulking'
      // One long look at you, and then its back.
      if (since > 3) this.face(away, delta)
    } else if (stage === 'sulk') {
      this.cover += ((this.isWalled(around) ? 1 : 0) - this.cover) * (1 - Math.exp(-delta * 3))
      this.grumble = this.cover > 0.5 ? 'sulking' : 'freezing'
      this.face(away, delta)
    } else if (stage === 'room') {
      this.cover = 1
      this.grumble = 'softened'
      this.face(away - 1.9, delta * 0.5)
    } else if (stage === 'stroll') this.stroll(delta, around)
    else if (stage === 'lean') this.lean(delta, around)
    else if (stage === 'both' || stage === 'beard' || stage === 'count') this.float(delta, around)
  }

  /** Up from the deep, bobbing, and in to the ledge. */
  private drift(since: number): void {
    const way = Math.max(0, Math.min(1, (since - 2.5) / (FLOATS_FOR - 3)))
    const eased = way * way * (3 - 2 * way)
    this.x = FLOE.from.x + (FLOE.to.x - FLOE.from.x) * eased
    this.z = FLOE.from.z + (FLOE.to.z - FLOE.from.z) * eased
    this.swimming = true
  }

  private settle(): void {
    this.x = FLOE.to.x
    this.z = FLOE.to.z
  }

  private isWalled({ raisedAt }: ElderSurroundings): boolean {
    let blocked = 0
    for (const turn of [-0.3, 0, 0.3]) {
      const x = WINDWARD.x * Math.cos(turn) - WINDWARD.z * Math.sin(turn)
      const z = WINDWARD.x * Math.sin(turn) + WINDWARD.z * Math.cos(turn)
      for (let far: number = WALL.from; far <= WALL.to; far += 1) {
        if (raisedAt(this.x + x * far, this.z + z * far) < WALL.high) continue
        blocked += 1
        break
      }
    }
    return blocked >= 2
  }

  /** Walks only while nobody looks. */
  private stroll(delta: number, around: ElderSurroundings): void {
    if (Math.hypot(STROLL.x - this.x, STROLL.z - this.z) < 2.5) {
      this.arrived = true
      this.grumble = 'softened'
      this.face(0.5, delta)
      return
    }
    if (around.watched) this.watchedFor += delta
    const minds = around.watched && this.watchedFor < GIVES_IN_AFTER
    if (minds) {
      if (this.unseen > DARES_AFTER) {
        this.innocent = ACTS_INNOCENT_FOR
        this.caught += 1
      }
      this.unseen = 0
    } else this.unseen += delta
    this.innocent = Math.max(0, this.innocent - delta)
    if (minds || this.unseen < DARES_AFTER) {
      this.grumble = this.innocent > 0 ? 'caught' : 'sulking'
      return
    }
    this.grumble = 'shuffling'
    this.untilThink -= delta
    if (this.untilThink <= 0 || !this.route) {
      this.untilThink = 0.5
      const ground = {
        heightAt: around.heightAt,
        canStand: (x: number, z: number) => z >= FRONT && insideEdge(x, z) >= 3 && !around.isWater(x, z),
      }
      const keeps = this.route?.arrives && this.route.path.length > 0 && stillWalks(this.route.path, ground)
      if (!keeps) this.route = findRoute(this, STROLL, STROLL, ground)
    }
    const { path, arrives } = this.route!
    this.kept = arrives ? 0 : this.kept + delta
    while (path.length > 0 && Math.hypot(path[0].x - this.x, path[0].z - this.z) < 0.7) path.shift()
    // Too stubborn to be stopped by snow for long.
    if (this.kept > STUBBORN_AFTER) this.go(delta, STROLL, SHUFFLES)
    else if (path.length > 0) this.go(delta, path[0], SHUFFLES)
  }

  private lean(delta: number, { hands, heightAt, eye }: ElderSurroundings): void {
    const ground = heightAt(this.x, this.z) + 5
    const hand = hands.find(({ x, y, z, speed }) => speed < STILL && Math.hypot(x - this.x, y - ground, z - this.z) < LEANS_WITHIN)
    if (!hand) {
      this.grumble = 'freezing'
      this.face(Math.atan2(this.x - eye.x, this.z - eye.z) + 0.9, delta)
      return
    }
    this.held = true
    this.grumble = 'leaning'
    // It turns its shoulder to the hand, never its face.
    const toward = Math.atan2(hand.x - this.x, hand.z - this.z)
    this.leansTo = Math.sin(toward - this.heading) >= 0 ? 1 : -1
    this.face(toward - (this.leansTo * Math.PI) / 2, delta)
  }

  private float(delta: number, { isWater, stage, since }: ElderSurroundings): void {
    if (stage === 'both' && since < 4) {
      this.grumble = 'bashful'
      return
    }
    this.swimming = isWater(this.x, this.z)
    if (Math.hypot(REST_IN_BAY.x - this.x, REST_IN_BAY.z - this.z) > 1) {
      this.go(delta, REST_IN_BAY, SHUFFLES)
      this.walking = !this.swimming
      this.grumble = this.swimming ? 'afloat' : 'shuffling'
      return
    }
    this.heading += delta * 0.12
    this.grumble = stage === 'beard' && since < 7 ? 'bashful' : 'afloat'
  }

  private go(delta: number, to: Spot, speed: number): void {
    const far = Math.hypot(to.x - this.x, to.z - this.z)
    if (far < 0.001) return
    const step = Math.min(far, speed * delta)
    this.face(Math.atan2(to.x - this.x, to.z - this.z), delta)
    this.x += ((to.x - this.x) / far) * step
    this.z += ((to.z - this.z) / far) * step
    this.walking = true
  }

  private face(heading: number, delta: number): void {
    const turn = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading))
    this.heading += turn * (1 - Math.exp(-delta * 3))
  }
}
