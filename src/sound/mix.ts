export const LOOPS = ['room-wind', 'blizzard', 'gust', 'rub', 'music-winter'] as const
export type Loop = (typeof LOOPS)[number]
export const CUES = [
  'throw', 'freeze', 'ice-rise', 'shatter', 'snow', 'stone', 'chirp-curious', 'chirp-happy', 'chirp-scared', 'music-awake', 'sky-break',
] as const
export type Cue = (typeof CUES)[number]

/** How loud each one-off sound is. */
export const CUE_LEVEL: Record<Cue, number> = {
  throw: 0.7, freeze: 0.8, 'ice-rise': 0.9, shatter: 0.9, snow: 0.5, stone: 0.5,
  'chirp-curious': 0.6, 'chirp-happy': 0.65, 'chirp-scared': 0.65, 'music-awake': 0.55, 'sky-break': 0.9,
}

export interface Scene {
  readonly cold: number
  readonly storm: number
  readonly blowing: number
  /** How hard the hand is drawing on the clouds. */
  readonly pulling: number
  readonly rubbing: number
  readonly frozen: boolean
  /** 1 while the waking tune plays. */
  readonly awake: number
}

/** How loud each lasting sound should be, 0 to 1. */
export function levels({ cold, storm, blowing, pulling, rubbing, frozen, awake }: Scene): Record<Loop, number> {
  return {
    'room-wind': (0.12 + 0.3 * Math.min(1, cold)) * (1 - 0.7 * storm),
    blizzard: storm ** 1.3 * 0.85,
    gust: Math.max(blowing, pulling) * 0.6,
    rub: frozen ? rubbing * 0.7 : 0,
    'music-winter': 0.34 * (1 - 0.65 * storm) * (1 - awake),
  }
}
