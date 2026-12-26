export interface RunReport {
  readonly fps: number
  /** Share of frames that came at least half a frame late, 0 to 1. */
  readonly late: number
  readonly seconds: number
}

/** Counts how steadily frames arrive in the headset. */
export class FrameStats {
  private frames = 0
  private late = 0
  private seconds = 0

  public reset(): void {
    this.frames = this.late = this.seconds = 0
  }

  public add(delta: number, target = 72): void {
    // Taking the headset off is a pause, not a slow frame.
    if (delta <= 0 || delta > 0.5) return
    this.frames += 1
    this.seconds += delta
    if (delta > 1.5 / target) this.late += 1
  }

  public report(): RunReport | null {
    if (this.seconds < 3) return null
    return { fps: this.frames / this.seconds, late: this.late / this.frames, seconds: this.seconds }
  }
}
