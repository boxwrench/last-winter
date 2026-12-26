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
