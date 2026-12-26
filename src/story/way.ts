import type { SnowShape } from '../snow/snowShape'

interface Spot { readonly x: number; readonly z: number }

/** The bird keeps to the front of the mountain, where you can see it. */
export const FRONT = 13

/** Where each part of the way ends, and where the bird stands and asks while it cannot get there. */
export const LEGS = {
  gap: { goal: { x: -6, z: 26 }, waits: { x: -20, z: 25 } },
  drift: { goal: { x: 25, z: 36 }, waits: { x: -4, z: 26 } },
  water: { goal: { x: 2, z: 45 }, waits: { x: 25, z: 37 } },
} as const satisfies Record<string, { goal: Spot; waits: Spot }>

/** Fallen powder too deep to wade, right across the way. */
export const DRIFT = { fromX: 1, toX: 17, deep: 2.2 } as const

/** The snow that comes down to make it. */
export const driftShapes = (): SnowShape[] =>
  [[9, 13], [8, 18], [9, 23], [8, 28]].map(([x, z]) => ({ x, z, heading: 0, length: 0, width: 10, height: 9, age: 0 }))
