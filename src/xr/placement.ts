export interface OutlinePoint {
  readonly x: number
  readonly z: number
}

/** Whether a point lies on a table, given its outline in the table's own space. */
export function insideOutline(outline: readonly OutlinePoint[], x: number, z: number): boolean {
  let inside = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
    const a = outline[i]
    const b = outline[j]
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

/** Metres across for a mountain on this table: its shorter side, from 60 cm to 1 m. */
export function mountainWidth(outline: readonly OutlinePoint[]): number {
  const xs = outline.map((p) => p.x)
  const zs = outline.map((p) => p.z)
  const shorter = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))
  return Math.max(0.6, Math.min(1, shorter))
}

interface Place { readonly x: number; readonly z: number }

/** The nearest place to `spot` where something this wide fits on a table; its middle if nowhere does. */
export function landingSpot(
  table: { holds(x: number, z: number): boolean; readonly centre: Place }, spot: Place, radius: number,
): Place {
  const { centre } = table
  let best: Place = { x: centre.x, z: centre.z }
  let nearest = Infinity
  for (let dx = -1.5; dx <= 1.5; dx += 0.1) {
    for (let dz = -1.5; dz <= 1.5; dz += 0.1) {
      const away = Math.hypot(dx, dz)
      if (away >= nearest) continue
      const x = spot.x + dx
      const z = spot.z + dz
      const fits = [0, 1, 2, 3, 4, 5, 6, 7].every((i) => table.holds(x + Math.cos(i * 0.785) * radius, z + Math.sin(i * 0.785) * radius))
      if (!fits) continue
      best = { x, z }
      nearest = away
    }
  }
  return best
}
