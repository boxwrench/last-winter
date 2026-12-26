import { FrameStats } from './frameStats'

const KEY = 'last-winter-log'
const MOST = 120
const EVERY = 10

/**
 * A short diary of a headset run, kept in this browser only: when the mountain
 * moved and why, and how smooth each ten seconds was. It outlives a reload.
 */
export class RunLog {
  private readonly lines: string[] = []
  private readonly stats = new FrameStats()
  private time = 0
  private slice = 0

  public begin(): void {
    this.lines.length = 0
    this.time = this.slice = 0
    this.stats.reset()
    this.note('begin')
  }

  public note(what: string): void {
    this.lines.push(`${this.time.toFixed(1)} ${what}`)
    if (this.lines.length > MOST) this.lines.shift()
    try {
      localStorage.setItem(KEY, this.lines.join('\n'))
    } catch { /* Private windows may refuse; the diary is not needed to play. */ }
  }

  /** `scene` says what was being drawn, so slow stretches can be explained. */
  public frame(delta: number, scene: () => string): void {
    this.time += delta
    this.slice += delta
    this.stats.add(delta)
    if (this.slice < EVERY) return
    this.slice = 0
    const report = this.stats.report()
    if (report) this.note(`fps ${report.fps.toFixed(0)} late ${(report.late * 100).toFixed(0)}% ${scene()}`)
    this.stats.reset()
  }
}
