import type { Sounds } from './sound/Sounds'
import type { World } from './world'

declare global {
  interface Window {
    /** For the browser test. */
    __winterSounds?: Sounds
    /** For the browser test. */
    __winter?: {
      world: World
      drawn: (x: number, z: number) => number
      /** Where a spot in mountain units is in the room, in metres. */
      place: (x: number, y: number, z: number) => number[]
      isSettled: () => boolean
    }
  }
}
