import * as THREE from 'three'

/** Metres a gripped hand draws down before the sky breaks. */
const FULL_PULL = 0.3
/** Metres the clouds themselves come down at a full pull. The rest is the funnel stretching. */
const SINKS = 0.2

/** How the raised hand and the storm clouds are joined. Places are in the room. */
export class Sky {
  /** The clouds wind around this place; only x and z matter. */
  public readonly eye = new THREE.Vector3()
  /** Where the clouds reach down to. */
  public readonly tip = new THREE.Vector3()
  /** How firmly hand and sky are joined, 0 to 1. */
  public touch = 0
  /** How far the sky has been drawn down, 0 to 1. */
  public pull = 0
  /** How far the clouds have wound, in radians. */
  public turn = 0
  /** Fades from 1 after the sky breaks. */
  public burst = 0
  public isHeld = false
  private heldFrom = 0
  private broke = false
  private stir = 0
  private wasPinching = false
  private isPlaced = false
  private readonly last = new THREE.Vector3()

  /** `tip` is null while the hand cannot be seen. True on the one frame the sky breaks. */
  public update(delta: number, head: THREE.Vector3, tip: THREE.Vector3 | null, reaching: boolean, pinching: boolean): boolean {
    if (!this.isPlaced) {
      this.eye.copy(head)
      this.isPlaced = true
    }
    const grips = pinching && !this.wasPinching
    this.wasPinching = pinching
    if (grips && reaching && tip && this.touch > 0.3) {
      this.isHeld = true
      this.broke = false
      this.heldFrom = tip.y
    }
    if (!pinching || !tip) this.isHeld = false

    const joined = tip !== null && (reaching || this.isHeld)
    this.touch += ((joined ? 1 : 0) - this.touch) * (1 - Math.exp(-delta * (joined ? 2.5 : 1.6)))
    if (joined) {
      const speed = delta > 0 ? Math.min(3, this.last.distanceTo(tip) / delta) : 0
      // The first frame's leap from wherever the hand was before is not a stir.
      this.stir += ((this.touch > 0.05 ? speed : 0) - this.stir) * (1 - Math.exp(-delta * 4))
      if (this.touch < 0.05) this.tip.copy(tip)
      this.tip.lerp(tip, 1 - Math.exp(-delta * 14))
      this.last.copy(tip)
    } else this.stir *= Math.exp(-delta * 0.8)
    // The heavy sky trails behind the hand, and drifts home over your head without it.
    const middle = joined ? this.tip : head
    const follow = 1 - Math.exp(-delta * (joined ? 3.2 : 0.6))
    this.eye.x += (middle.x - this.eye.x) * follow
    this.eye.z += (middle.z - this.eye.z) * follow

    this.turn += delta * (0.12 + 0.5 * this.touch + 0.9 * this.stir)
    const wanted = this.isHeld && tip ? THREE.MathUtils.clamp((this.heldFrom - tip.y) / FULL_PULL, 0, 1) : 0
    this.pull += (wanted - this.pull) * (1 - Math.exp(-delta * (this.isHeld ? 9 : 3)))
    this.burst = Math.max(0, this.burst - delta / 2.5)
    if (!this.isHeld || this.broke || this.pull < 0.85) return false
    this.broke = true
    this.burst = 1
    return true
  }

  /** Metres above the head for a layer of cloud that usually lies `up` above it. */
  public heightAbove(up: number): number {
    return up - SINKS * this.pull
  }

  public calm(): void {
    this.touch = this.pull = this.burst = this.stir = 0
    this.isHeld = this.broke = this.isPlaced = false
  }
}
