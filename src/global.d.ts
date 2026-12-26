import type { World } from './world'

declare global {
  interface Window {
    /** For the browser test. */
    __winter?: {
      world: World
      drawn: (x: number, z: number) => number
      /** Where a spot on the snow is in the room, in metres. */
      inRoom: (x: number, z: number) => number[]
      isSettled: () => boolean
    }
  }
}
