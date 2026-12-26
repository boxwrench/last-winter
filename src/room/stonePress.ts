import type { StoneId } from './Stones'

/** Seconds a touch must rest on each stone. The ones that change most ask for most. */
const HOLD: Record<StoneId, number> = { colder: 0.3, again: 0.9, here: 0.7 }

/** Tells a deliberate press from a hand brushing past. One for each hand. */
export class StonePress {
  public stone: StoneId | null = null
  private held = 0
  private done = false

  /** 0 to 1 toward answering. */
  public get progress(): number {
    return this.stone === null ? 0 : Math.min(1, this.held / HOLD[this.stone])
  }

  /** The stone, on the one frame it answers. */
  public update(delta: number, stone: StoneId | null): StoneId | null {
    if (stone !== this.stone) {
      this.stone = stone
      this.held = 0
      this.done = false
    }
    if (stone === null || this.done) return null
    this.held += delta
    if (this.held < HOLD[stone]) return null
    this.done = true
    return stone
  }
}
