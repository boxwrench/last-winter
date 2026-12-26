import type * as THREE from 'three'
import { type Cue, CUE_LEVEL, CUES, type Loop, LOOPS } from './mix'

/** Plays the game's sounds: lasting ones that swell and fade, and one-offs that come from a place in the room. */
export class Sounds {
  /** Clips ready to play; the browser test reads this. */
  public readonly ready = new Map<string, AudioBuffer>()
  private readonly context = new AudioContext()
  private readonly master = this.context.createGain()
  private readonly loops = new Map<Loop, GainNode>()
  private isMuted = false

  public constructor() {
    // Keeps a storm, a throw and music together from distorting.
    const limiter = this.context.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 8
    this.master.connect(limiter).connect(this.context.destination)
    for (const name of [...CUES, ...LOOPS]) void this.load(name)
  }

  /** Browsers stay silent until a press; call from one. */
  public wake(): void {
    if (this.context.state !== 'running') void this.context.resume().catch(() => {})
  }

  public sleep(): void {
    if (this.context.state === 'running') void this.context.suspend().catch(() => {})
  }

  public mute(isMuted: boolean): void {
    this.isMuted = isMuted
    this.master.gain.setTargetAtTime(isMuted ? 0 : 1, this.context.currentTime, 0.1)
  }

  public setLevels(levels: Record<Loop, number>): void {
    for (const [name, gain] of this.loops) gain.gain.setTargetAtTime(levels[name], this.context.currentTime, name === 'rub' ? 0.06 : 0.35)
  }

  /** Follows the player's head, so sounds stay where they are in the room. */
  public listen(at: THREE.Vector3, ahead: THREE.Vector3, up: THREE.Vector3): void {
    const { listener } = this.context
    // Some browsers lack the newer form.
    if (!listener.positionX) return
    listener.positionX.value = at.x
    listener.positionY.value = at.y
    listener.positionZ.value = at.z
    listener.forwardX.value = ahead.x
    listener.forwardY.value = ahead.y
    listener.forwardZ.value = ahead.z
    listener.upX.value = up.x
    listener.upY.value = up.y
    listener.upZ.value = up.z
  }

  /** Plays once, from `at` if given. Slightly higher or lower each time, so it never sounds stamped out. */
  public play(name: Cue, at?: THREE.Vector3): void {
    const buffer = this.ready.get(name)
    if (!buffer || this.isMuted || this.context.state !== 'running') return
    const source = this.context.createBufferSource()
    source.buffer = buffer
    if (name !== 'music-awake') source.playbackRate.value = 0.94 + Math.random() * 0.12
    const gain = this.context.createGain()
    gain.gain.value = CUE_LEVEL[name]
    source.connect(gain)
    if (at) {
      const panner = new PannerNode(this.context, {
        panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 0.8, rolloffFactor: 0.7,
        positionX: at.x, positionY: at.y, positionZ: at.z,
      })
      gain.connect(panner).connect(this.master)
    } else gain.connect(this.master)
    source.start()
  }

  private async load(name: Cue | Loop): Promise<void> {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}sounds/${name}.ogg`)
      if (!response.ok) throw new Error(`${response.status}`)
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer())
      this.ready.set(name, buffer)
      if ((LOOPS as readonly string[]).includes(name)) this.startLoop(name as Loop, buffer)
    } catch (error) {
      console.warn(`The sound ${name} could not be loaded`, error)
    }
  }

  private startLoop(name: Loop, buffer: AudioBuffer): void {
    const gain = this.context.createGain()
    gain.gain.value = 0
    const source = this.context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(gain).connect(this.master)
    source.start()
    this.loops.set(name, gain)
  }
}
