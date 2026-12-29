import type { SnowShape } from '../snow/snowShape'
import type { Stage } from './lines'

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

/** Chapter two. The ice comes up in the bay, and drifts to a windy ledge. */
export const FLOE = { from: { x: 3, z: 43 }, to: { x: 28, z: 30 } } as const
/** Where the old one goes when nobody looks. */
export const STROLL = { x: 3, z: 28 } as const
/** Which way the wind comes from, over that ledge. A unit long. */
export const WINDWARD = { x: 0.954, z: -0.3 } as const

const BY_THE_ICE = { x: 17, z: 30, looks: FLOE.to }
const BY_THE_STROLL = { x: -9, z: 27, looks: STROLL }
/** Where Geiri keeps the old one company. */
export const JOINS: Partial<Record<Stage, typeof BY_THE_ICE | typeof BY_THE_STROLL>> = {
  floe: BY_THE_ICE, scowl: BY_THE_ICE, grump: BY_THE_ICE, sulk: BY_THE_ICE, room: BY_THE_ICE, stroll: BY_THE_STROLL, lean: BY_THE_STROLL,
}
