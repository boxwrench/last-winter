/** Seconds for the room to go from warm to coldest, or back. */
const FULL_CHANGE = 5
/** The room must stay visible enough to move about in safely. */
const MAX_BLUE = 0.8

/** Moves the cold (0 warm to 1 coldest) toward a target. A long pause never makes it jump. */
export function easeCold(cold: number, target: number, dt: number): number {
  const step = Math.min(dt, 0.05) / FULL_CHANGE
  return cold < target ? Math.min(target, cold + step) : Math.max(target, cold - step)
}

export function blueOpacity(cold: number): number {
  return Math.max(0, Math.min(1, cold)) * MAX_BLUE
}

/** Steps the "Colder" stone goes through, then back to a warm room. */
export const COLD_STEPS = [0.3, 0.6, 1, 0] as const
