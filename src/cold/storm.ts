import * as THREE from 'three'
import { Sky } from './sky'

const GATHERS_IN = 2.2
const RAGES_FOR = 7
const SETTLES_IN = 5
/** A raised hand must mean it: this long before clouds come. */
const MEANS_IT = 0.3
const STRONGEST_WIND = 4.2

/** The blizzard a raised hand calls down, and the wind it conducts. Metres a second, in the room. */
export class Storm {
  public strength = 0
  public readonly wind = new THREE.Vector3()
  /** How far the wind has carried the snow. */
  public readonly drift = new THREE.Vector3()
  /** The hand's hold on the clouds. */
  public readonly sky = new Sky()
  private reached = 0
  private since = Infinity
  private time = 0
  private readonly aim = new THREE.Vector3()
  private readonly push = new THREE.Vector3()

  /** `sweep` is how fast the commanding hand is moving. */
  public update(delta: number, reaching: boolean, sweep: THREE.Vector3): void {
    this.time += delta
    this.reached = reaching ? this.reached + delta : 0
    if (this.reached > MEANS_IT) {
      this.since = 0
      this.strength = Math.min(1, this.strength + delta / GATHERS_IN)
    } else {
      this.since += delta
      // A storm barely begun goes at once; a full one rages on.
      if (this.since > RAGES_FOR * this.strength) this.strength = Math.max(0, this.strength - delta / SETTLES_IN)
    }
    this.push.multiplyScalar(Math.exp(-delta * 0.35)).addScaledVector(sweep, delta * 2.5)
    this.push.y *= 0.9
    this.push.clampLength(0, 2.6)
    // Gusts wander round by themselves.
    this.aim.set(Math.cos(this.time * 0.35), -0.35, Math.sin(this.time * 0.35))
      .multiplyScalar((1.7 + 0.6 * Math.sin(this.time * 1.7)) * this.strength)
      // Even on a quiet day a hand stirs the falling snow.
      .addScaledVector(this.push, Math.max(this.strength, 0.3))
    // A broken sky comes straight down.
    this.aim.y -= 4 * this.sky.burst
    this.aim.clampLength(0, STRONGEST_WIND)
    this.wind.lerp(this.aim, 1 - Math.exp(-delta * 2.5))
    this.drift.addScaledVector(this.wind, delta)
  }

  /** Lets the storm die away now. */
  public release(): void {
    this.reached = 0
    this.since = Infinity
  }

  /** Pulled down by hand, the storm falls all at once. */
  public breakSky(): void {
    this.strength = 1
    this.since = 0
  }

  public calm(): void {
    this.sky.calm()
    this.strength = this.reached = 0
    this.since = Infinity
    this.push.set(0, 0, 0)
  }
}
