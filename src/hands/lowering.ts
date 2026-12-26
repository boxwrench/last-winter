const MEANS_IT = 0.12
const LASTS = 2
/** Metres a second down at which a hand lost from sight is taken to have dropped. */
const FALLING = 0.6
/** Metres above the limit within which that counts. */
const NEARLY = 0.35

/** Notices a hand let drop towards the floor. It must come up again before the next. */
export class Lowering {
  private armed = false
  private low = 0
  private left = 0
  private last: number | null = null
  private speed = 0
  private height = 0

  /** `y` is null when the hand is out of sight. True while the ice should rise. */
  public update(delta: number, y: number | null, limit: number): boolean {
    const wasSeen = this.last !== null
    if (y !== null) {
      if (this.last !== null && delta > 0) this.speed += ((y - this.last) / delta - this.speed) * (1 - Math.exp(-delta / 0.05))
      else this.speed = 0
      if (y > limit + 0.08) this.armed = true
      this.low = y < limit ? this.low + delta : 0
    } else this.low = 0
    this.last = y
    if (y !== null) this.height = y
    const dropped = this.low > MEANS_IT || (y === null && wasSeen && this.speed < -FALLING && this.height < limit + NEARLY)
    if (this.armed && dropped) {
      this.armed = false
      this.left = LASTS
    }
    if (this.left <= 0) return false
    this.left -= delta
    return true
  }
}
