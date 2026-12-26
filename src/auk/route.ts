/** Mountain units between the places a bird considers standing. */
const CELL = 2
const HALF = 54
const ACROSS = HALF + 1 // from -HALF to HALF in steps of CELL
/** Rise over run it can manage on its way. Loose snow always settles gentler than this. */
const CLIMBS = 1

export interface Ground {
  heightAt(x: number, z: number): number
  /** Whether a bird may stand here at all. */
  canStand(x: number, z: number): boolean
}
export interface Spot { readonly x: number; readonly z: number }
export interface Route {
  /** Places to walk through, nearest first. */
  readonly path: Spot[]
  /** Whether it leads all the way. */
  readonly arrives: boolean
  /** How many places can be reached from here. */
  readonly room: number
}

const cellOf = (value: number) => Math.max(0, Math.min(ACROSS - 1, Math.round((value + HALF) / CELL)))
const placeOf = (cell: number) => cell * CELL - HALF

/** Whether a path already chosen can still be walked, from its first place on. */
export function stillWalks(path: readonly Spot[], ground: Ground): boolean {
  return path.every((spot, i) => {
    if (!ground.canStand(spot.x, spot.z)) return false
    if (i === 0) return true
    const before = path[i - 1]
    const rise = Math.abs(ground.heightAt(spot.x, spot.z) - ground.heightAt(before.x, before.z))
    // A little more forgiving than when choosing, so it does not dither while snow settles.
    return rise <= CLIMBS * 1.15 * Math.hypot(spot.x - before.x, spot.z - before.z)
  })
}

/** The shortest walk to `goal`; if there is none, to the reachable place nearest `waits`. The same snow always gives the same answer. */
export function findRoute(from: Spot, goal: Spot, waits: Spot, ground: Ground): Route {
  const cost = new Float32Array(ACROSS * ACROSS).fill(Infinity)
  const before = new Int32Array(ACROSS * ACROSS).fill(-1)
  const heights = new Float32Array(ACROSS * ACROSS).fill(NaN)
  const height = (i: number) => {
    // -Infinity marks a place it cannot stand.
    if (Number.isNaN(heights[i])) {
      const x = placeOf(i % ACROSS)
      const z = placeOf(Math.floor(i / ACROSS))
      heights[i] = ground.canStand(x, z) ? ground.heightAt(x, z) : -Infinity
    }
    return heights[i]
  }
  const start = cellOf(from.z) * ACROSS + cellOf(from.x)
  const end = cellOf(goal.z) * ACROSS + cellOf(goal.x)
  // Wherever it is now, it is standing.
  heights[start] = ground.heightAt(from.x, from.z)
  cost[start] = 0
  // Rounds of places a little further each time: simple, and quick at this size.
  let edge = [start]
  while (edge.length > 0) {
    const next: number[] = []
    for (const i of edge) {
      const column = i % ACROSS
      const row = Math.floor(i / ACROSS)
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const c = column + dc
          const r = row + dr
          if ((dr === 0 && dc === 0) || c < 0 || r < 0 || c >= ACROSS || r >= ACROSS) continue
          const j = r * ACROSS + c
          const far = Math.hypot(dr, dc) * CELL
          const rise = Math.abs(height(j) - height(i))
          if (!(rise <= CLIMBS * far)) continue
          const total = cost[i] + far + rise * 0.8
          if (total >= cost[j] - 1e-4) continue
          cost[j] = total
          before[j] = i
          next.push(j)
        }
      }
    }
    edge = [...new Set(next)]
  }
  let room = 0
  let stop = end
  const arrives = cost[end] < Infinity
  let nearest = Infinity
  for (let i = 0; i < cost.length; i += 1) {
    if (cost[i] === Infinity) continue
    room += 1
    const away = Math.hypot(placeOf(i % ACROSS) - waits.x, placeOf(Math.floor(i / ACROSS)) - waits.z)
    if (!arrives && away < nearest) {
      nearest = away
      stop = i
    }
  }
  const path: Spot[] = []
  for (let i = stop; i !== start && i >= 0; i = before[i]) path.unshift({ x: placeOf(i % ACROSS), z: placeOf(Math.floor(i / ACROSS)) })
  return { path, arrives, room }
}
