export const MAX_TOUCHES = 4

/** Something done to the snow this frame, in a soft-edged circle. The GLSL below is the same formula. */
export interface Touch {
  readonly x: number
  readonly z: number
  readonly radius: number
  /** Units of loose snow to take away. */
  readonly blow: number
  /** How hard frozen the middle should at least be, 0 to 1. */
  readonly freeze: number
}

/** How much of a touch is felt this far from its middle. */
export function touchFelt(away: number, radius: number): number {
  const t = Math.max(0, Math.min(1, (away / radius - 0.35) / 0.65))
  return 1 - t * t * (3 - 2 * t)
}

/** How fast blowing lays the ground bare, for each unit of snow it could take. */
export const BARES = 0.14

export const touchChunk = `
uniform int uTouchCount;
uniform vec4 uTouch[${MAX_TOUCHES}]; // x, z, radius, blow
uniform float uFreeze[${MAX_TOUCHES}];
float touchFelt(vec2 ground, vec4 touch) { return 1.0 - smoothstep(0.35, 1.0, length(ground - touch.xy) / touch.z); }
`

const BLOWS = 9
const BLOW_RADIUS = 11
const FREEZES_IN = 0.8
const FREEZE_RADIUS = 15
/** Units of snow that spring takes each second. */
const MELTS = 0.7
/** How fast ice softens, for each unit of snow that would melt. */
export const SOFTENS = 0.12

/** Wind and frost on the snow. Freezing spreads out from where it struck. */
export class SnowTouches {
  public now: Touch[] = []
  /** Raised snow and ice are melting away. */
  public isThawing = false
  /** Units melted this frame, everywhere. */
  public melted = 0
  private waiting: Touch[] = []
  private readonly spreading: { x: number; z: number; age: number }[] = []

  public blow(x: number, z: number, delta: number): void {
    this.waiting.push({ x, z, radius: BLOW_RADIUS, blow: BLOWS * delta, freeze: 0 })
  }

  public freeze(x: number, z: number): void {
    this.spreading.push({ x, z, age: 0 })
  }

  /** Call once per frame, before applying `now` to both copies of the snow. */
  public step(delta: number): void {
    this.melted = this.isThawing ? delta * MELTS : 0
    const next = this.waiting
    this.waiting = []
    for (const spread of this.spreading) {
      spread.age = Math.min(FREEZES_IN, spread.age + delta)
      const grown = spread.age / FREEZES_IN
      next.push({ x: spread.x, z: spread.z, radius: 4 + (FREEZE_RADIUS - 4) * grown, blow: 0, freeze: Math.min(1, 0.4 + grown) })
    }
    this.now = next.slice(0, MAX_TOUCHES)
    // Whatever found no room waits; a finished spread has now been applied at full size.
    for (let i = this.spreading.length - 1; i >= 0; i -= 1) {
      if (this.spreading[i].age >= FREEZES_IN && next.length <= MAX_TOUCHES) this.spreading.splice(i, 1)
    }
  }

  public clear(): void {
    this.now = []
    this.waiting = []
    this.isThawing = false
    this.melted = 0
    this.spreading.length = 0
  }
}
