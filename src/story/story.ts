import { NAMES } from './names'

export type Stage = 'arrive' | 'glimmer' | 'waking' | 'free'

const ARRIVES_FOR = 7
/** Mountain units of rubbing that clear the ice: about a metre. */
const RUBS = 130
const WAKES_FOR = 6
const LAST_LINE = 9

const LINES: Record<Stage, string> = {
  arrive: `${NAMES.winter}.\nThe winter that would not end.`,
  glimmer: `On ${NAMES.mountain}, something is caught in the ice.\nRub it free.`,
  waking: `${NAMES.bird}.\nThe last ${NAMES.kind}. Small, brave, never ready.`,
  free: 'Hold a hand still, close by.\nLet it come to you.',
}
const COLD: Record<Stage, number> = { arrive: 0.3, glimmer: 0.55, waking: 0.55, free: 0.6 }

/** Where the story has got to. It waits for the player and never hurries them. */
export class Story {
  public stage: Stage = 'arrive'
  /** How much of the ice has been rubbed away, 0 to 1. */
  public thaw = 0
  /** Seconds since this stage began. */
  public since = 0

  public get cold(): number {
    return COLD[this.stage]
  }

  public get line(): string {
    return this.stage === 'free' && this.since > LAST_LINE ? '' : LINES[this.stage]
  }

  public get isFrozen(): boolean {
    return this.stage === 'arrive' || this.stage === 'glimmer'
  }

  /** `rubbed` is how far a hand moved over the ice, in mountain units. */
  public update(delta: number, rubbed: number): void {
    this.since += delta
    if (this.isFrozen) this.thaw = Math.min(1, this.thaw + rubbed / RUBS)
    if (this.stage === 'arrive' && (this.since > ARRIVES_FOR || this.thaw > 0)) this.go('glimmer')
    if (this.stage === 'glimmer' && this.thaw >= 1) this.go('waking')
    if (this.stage === 'waking' && this.since > WAKES_FOR) this.go('free')
  }

  private go(stage: Stage): void {
    this.stage = stage
    this.since = 0
  }
}
