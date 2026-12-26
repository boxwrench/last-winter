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

const COLD: Record<Stage, number> = {
  arrive: 0.3, glimmer: 0.55, waking: 0.55, free: 0.6, gap: 0.65, drift: 0.75, water: 0.85, shelter: 1, home: 0, spring: 0, after: 0,
}

/** What has just happened, as far as the story cares. */
export interface Facts {
  /** How far a hand moved over the ice, in mountain units. */
  readonly rubbed: number
  /** A still hand rests beside the bird. */
  readonly held: boolean
  /** The bird stands where this part of its way ends. */
  readonly arrived: boolean
}

/** Where the story has got to. It waits for the player and never hurries them. */
export class Story {
  public stage: Stage = 'arrive'
  /** How much of the ice has been rubbed away, 0 to 1. */
  public thaw = 0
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

  /** What is being said now, or null. */
  public get line(): Line | null {
    const { opens, help } = LINES[this.stage]
    if (this.stage === 'after' && this.since > LAST_LINE) return null
    return help && this.since > HELPS_AFTER ? help : opens
  }

  public get isFrozen(): boolean {
    return this.stage === 'arrive' || this.stage === 'glimmer'
  }

  /** The part of the way home it is on, if any. */
  public get leg(): 'gap' | 'drift' | 'water' | null {
    return this.stage === 'gap' || this.stage === 'drift' || this.stage === 'water' ? this.stage : null
  }

  /** The winter's own storm, that no hand called. */
  public get callsStorm(): boolean {
    return this.stage === 'shelter' && this.since > 1.5
  }

  public get isHome(): boolean {
    return this.stage === 'home' || this.stage === 'spring' || this.stage === 'after'
  }

  public update(delta: number, { rubbed, held, arrived }: Facts): void {
    this.since += delta
    if (this.isFrozen) this.thaw = Math.min(1, this.thaw + rubbed / RUBS)
    if (this.isHome) this.spring = Math.min(1, this.spring + delta / THAWS_IN)
    // Comfort fades slowly, so a hand that slips has lost nothing.
    this.comfort = held ? this.comfort + delta : Math.max(0, this.comfort - delta * 0.3)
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
  }

  private go(stage: Stage): void {
    this.stage = stage
    this.since = 0
    this.comfort = 0
  }
}
