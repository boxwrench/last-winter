/** Metres in one frame that no correction of the headset's tracking should need. */
const JUMP = 0.5
const JUMPED_TOO_FAR = 2.5
const LEFT_BEHIND = 4.5
const LEFT_FOR = 3

/** Notices when the mountain is no longer where you are, so it can be called back. */
export class Whereabouts {
  private last: { x: number; y: number; z: number } | null = null
  private alone = 0

  /** Call after moving the mountain on purpose. */
  public forget(): void {
    this.last = null
    this.alone = 0
  }

  public isLost(delta: number, at: { readonly x: number; readonly y: number; readonly z: number }, fromEye: number): boolean {
    const jumped = this.last !== null && Math.hypot(at.x - this.last.x, at.y - this.last.y, at.z - this.last.z) > JUMP
    this.last = { x: at.x, y: at.y, z: at.z }
    this.alone = fromEye > LEFT_BEHIND ? this.alone + delta : 0
    if (!(jumped && fromEye > JUMPED_TOO_FAR) && this.alone < LEFT_FOR) return false
    this.forget()
    return true
  }
}
