import { insideEdge, seaAt } from '../mountain/mountainMap'
import type { Mood } from './mood'

/** Mountain units throughout: 1 is about 8 mm. */
export interface Surroundings {
  readonly hands: readonly { readonly x: number; readonly y: number; readonly z: number; readonly speed: number }[]
  readonly storm: number
  readonly cold: number
  heightAt(x: number, z: number): number
  isWater(x: number, z: number): boolean
}

const FAST = 90
const STARTLES_WITHIN = 26
const PETS_WITHIN = 12
const NOTICES_WITHIN = 48
const WALKS = 5
/** The steepest it can climb or dares go down: rise over run. */
const CLIMBS = 0.75
const LOOKS_AHEAD = 2.5

/** The most level spot on the mountain's lower front. */
function findHome(heightAt: Surroundings['heightAt']): { x: number; z: number } {
  let best = { x: 0, z: 30, rough: Infinity }
  for (let x = -36; x <= 36; x += 2) {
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
  private startled = 0
  private petted = 0
  private blocked = 0
  private stormed = 0
  private time = 0

  public constructor(heightAt: Surroundings['heightAt']) {
    const home = findHome(heightAt)
    this.x = home.x
    this.z = home.z
  }

  public update(delta: number, around: Surroundings): void {
    this.time += delta
    const near = around.hands
      .map((hand) => ({ hand, away: Math.hypot(hand.x - this.x, hand.y - around.heightAt(this.x, this.z) - 5, hand.z - this.z) }))
      .sort((a, b) => a.away - b.away)[0]
    if (near && near.away < STARTLES_WITHIN && near.hand.speed > FAST) this.startled = 2
    else this.startled = Math.max(0, this.startled - delta)

    const petting = near !== undefined && this.startled === 0 && near.away < PETS_WITHIN
    this.petted = petting ? this.petted + delta : 0
    this.stormed = around.storm > 0.4 ? this.stormed + delta : 0

    this.walking = false
    let isBlocked = false
    if (near && this.startled === 0 && this.stormed === 0 && !petting) {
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
    if (this.petted > 0.6) return 'joyful'
    if (this.stormed > 0) return this.stormed < 5 ? 'scared' : 'cold'
    if (this.blocked > 0.4) return 'stuck'
    if (this.walking) return 'brave'
    if (around.cold > 0.9) return 'cold'
    return this.time % 16 < 11 ? 'curious' : 'brave'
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
