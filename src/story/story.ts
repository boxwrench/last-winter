import { type Line, LINES, type Stage } from './lines'

export type { Stage } from './lines'

const ARRIVES_FOR = 7
/** Mountain units of rubbing that clear the ice: about a metre. */
const RUBS = 130
const WAKES_FOR = 6
/** Seconds of a still hand beside it before it trusts you; without one it sets out in the end anyway. */
const TRUSTS_AFTER = 1.5
const SETS_OUT_AFTER = 40
/** Seconds of shelter that see it through the storm. */
const SHELTERS_FOR = 5
const HELPS_AFTER = 20
const THAWS_IN = 14
const HOME_FOR = 11
const SPRING_FOR = 11
const LAST_LINE = 14
/** Quiet on the water before the sea gives something back. */
const NEXT_CHAPTER = 19
export const FLOATS_FOR = 9
const GLARES_FOR = 7
/** Seconds out of the wind before it softens. */
const SOFTENS_AFTER = 1.5
const MAKES_ROOM_FOR = 8
const LEANS_FOR = 6
/** The thaw goes faster than it came. */
const FREEZES_IN = 7

const COLD: Record<Stage, number> = {
  arrive: 0.3, glimmer: 0.55, waking: 0.55, free: 0.6, gap: 0.65, drift: 0.75, water: 0.85, shelter: 1, home: 0, spring: 0, after: 0,
  floe: 0.4, scowl: 0.5, grump: 0.5, sulk: 0.7, room: 0.5, stroll: 0.55, lean: 1, both: 0, beard: 0, count: 0,
}

/** What has just happened, as far as the story cares. */
export interface Facts {
  /** How far a hand moved over the ice, in mountain units. */
  readonly rubbed: number
  /** A still hand rests beside the bird. */
  readonly held: boolean
  /** The bird stands where this part of its way ends. */
  readonly arrived: boolean
  /** The same for the second bird, once there is one. */
  readonly elder?: {
    readonly rubbed: number
    /** Snow stands between it and the wind. */
    readonly sheltered: boolean
    readonly arrived: boolean
    readonly held: boolean
  }
}
const CHAPTER_TWO: readonly Stage[] = ['floe', 'scowl', 'grump', 'sulk', 'room', 'stroll', 'lean', 'both', 'beard', 'count']
export type Chapter = 1 | 2

/** Where the story has got to. It waits for the player and never hurries them. */
export class Story {
  public stage: Stage = 'arrive'
  /** How much of the ice has been rubbed away, 0 to 1. */
  public thaw = 0
  /** The same for the second bird's ice. */
  public elderThaw = 0
  /** Seconds since this stage began. */
  public since = 0
  /** How far spring has come, 0 to 1. */
  public spring = 0
  /** Seconds of a hand held beside the bird in this stage. */
  public comfort = 0
  /** While the narrator is speaking, nothing moves on by the clock. */
  public speaking = false

  public get cold(): number {
    return COLD[this.stage]
  }

  public constructor(chapter: Chapter = 1) {
    if (chapter === 1) return
    this.stage = 'floe'
    this.thaw = 1
    this.spring = 1
  }

  public get chapter(): Chapter {
    return CHAPTER_TWO.includes(this.stage) ? 2 : 1
  }

  /** What is being said now, or null. */
  public get line(): Line | null {
    const { opens, help } = LINES[this.stage]
    if ((this.stage === 'after' || this.stage === 'count') && this.since > LAST_LINE) return null
    return help && this.since > HELPS_AFTER ? help : opens
  }

  public get isFrozen(): boolean {
    return this.stage === 'arrive' || this.stage === 'glimmer'
  }

  public get isElderFrozen(): boolean {
    return this.stage === 'floe' || this.stage === 'scowl'
  }

  /** The part of the way home it is on, if any. */
  public get leg(): 'gap' | 'drift' | 'water' | null {
    return this.stage === 'gap' || this.stage === 'drift' || this.stage === 'water' ? this.stage : null
  }

  /** The winter's own storm, that no hand called. */
  public get callsStorm(): boolean {
    return (this.stage === 'shelter' || this.stage === 'lean') && this.since > 1.5
  }

  public get isHome(): boolean {
    return ['home', 'spring', 'after', 'both', 'beard', 'count'].includes(this.stage)
  }

  public update(delta: number, { rubbed, held, arrived, elder }: Facts): void {
    this.since += delta
    if (this.isFrozen) this.thaw = Math.min(1, this.thaw + rubbed / RUBS)
    if (this.isHome) this.spring = Math.min(1, this.spring + delta / THAWS_IN)
    else this.spring = Math.max(0, this.spring - delta / FREEZES_IN)
    if (this.isElderFrozen) this.elderThaw = Math.min(1, this.elderThaw + (elder?.rubbed ?? 0) / RUBS)
    // Comfort fades slowly, so a hand that slips has lost nothing.
    const kindness = this.stage === 'sulk' ? elder?.sheltered : this.stage === 'lean' ? elder?.held : held
    this.comfort = kindness ? this.comfort + delta : Math.max(0, this.comfort - delta * 0.3)
    const passed = (seconds: number) => this.since > seconds && !this.speaking
    if (this.stage === 'arrive' && (passed(ARRIVES_FOR) || this.thaw > 0)) this.go('glimmer')
    if (this.stage === 'glimmer' && this.thaw >= 1) this.go('waking')
    if (this.stage === 'waking' && passed(WAKES_FOR)) this.go('free')
    if (this.stage === 'free' && passed(4) && (this.comfort > TRUSTS_AFTER || this.since > SETS_OUT_AFTER)) this.go('gap')
    if (this.stage === 'gap' && arrived) this.go('drift')
    else if (this.stage === 'drift' && arrived) this.go('water')
    else if (this.stage === 'water' && arrived) this.go('shelter')
    if (this.stage === 'shelter' && passed(5) && this.comfort > SHELTERS_FOR) this.go('home')
    if (this.stage === 'home' && passed(HOME_FOR)) this.go('spring')
    if (this.stage === 'spring' && passed(SPRING_FOR)) this.go('after')
    if (this.stage === 'after' && passed(NEXT_CHAPTER)) this.go('floe')
    if (this.stage === 'floe' && passed(FLOATS_FOR)) this.go('scowl')
    if (this.stage === 'scowl' && this.elderThaw >= 1) this.go('grump')
    if (this.stage === 'grump' && passed(GLARES_FOR)) this.go('sulk')
    if (this.stage === 'sulk' && passed(3) && this.comfort > SOFTENS_AFTER) this.go('room')
    if (this.stage === 'room' && passed(MAKES_ROOM_FOR)) this.go('stroll')
    if (this.stage === 'stroll' && elder?.arrived && passed(3)) this.go('lean')
    if (this.stage === 'lean' && passed(5) && this.comfort > LEANS_FOR) this.go('both')
    if (this.stage === 'both' && passed(HOME_FOR)) this.go('beard')
    if (this.stage === 'beard' && passed(SPRING_FOR)) this.go('count')
  }

  private go(stage: Stage): void {
    this.stage = stage
    this.since = 0
    this.comfort = 0
  }
}
