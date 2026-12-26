/** The snow is simulated on a square this many units wide, and drawn about a metre wide. */
export const SIZE = 120
export const SEGMENTS = 256
export const POINTS = SEGMENTS + 1
export const CELL = SIZE / SEGMENTS

function smooth(from: number, to: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

function hash(x: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/** Smooth noise from -1 to 1. */
function noise(x: number, z: number): number {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const u = smooth(0, 1, x - ix)
  const v = smooth(0, 1, z - iz)
  const near = hash(ix, iz) + (hash(ix + 1, iz) - hash(ix, iz)) * u
  const far = hash(ix, iz + 1) + (hash(ix + 1, iz + 1) - hash(ix, iz + 1)) * u
  return (near + (far - near) * v) * 2 - 1
}

/** Units from here to the mountain's uneven foot; below zero is bare table. */
export function insideEdge(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const cos = r > 0 ? x / r : 1
  const sin = r > 0 ? z / r : 0
  return 53 + 3.5 * noise(cos * 1.6 + 9, sin * 1.6 + 4) + 1.6 * noise(cos * 5 + 2, sin * 5 + 7) - r
}

/** 1 in the bay at the mountain's foot, which faces the player. */
export function seaAt(x: number, z: number): number {
  const wobble = noise(x * 0.12, z * 0.12) * 0.12
  return 1 - smooth(0.82, 1, Math.hypot(x / 25, (z - 45) / 15) + wobble)
}

const SEA_LEVEL = 0.5

/** 1 along the bottom of the crack that runs down the mountain's front into the bay. */
export function crackAt(x: number, z: number): number {
  const middle = -14 - (z - 20) * 0.12 + noise(z * 0.13, 5.5) * 1.6
  const wide = 3.4 + noise(z * 0.3, 2.2) * 0.5
  return (1 - smooth(wide * 0.45, wide, Math.abs(x - middle))) * smooth(4, 9, z)
}

function shape(x: number, z: number, isCracked = true): number {
  const inside = insideEdge(x, z)
  if (inside <= 0) return 0
  const t = Math.min(1, inside / (inside + Math.hypot(x, z)))
  const ridge = 1 - Math.abs(noise(x * 0.055 + 3.1, z * 0.055 + 8.4))
  const rough = noise(x * 0.16, z * 0.16) * 1.6 + noise(x * 0.4, z * 0.4) * 0.45
  let height = 41 * t ** 1.45
    + 14 * Math.exp(-((x - 1) ** 2 + (z + 5) ** 2) / 60)
    + 11 * Math.exp(-((x + 21) ** 2 + (z + 13) ** 2) / 90)
    + 6 * Math.exp(-((x - 24) ** 2 + (z + 4) ** 2) / 70)
    + (ridge - 0.5) * 9 * smooth(0.05, 0.5, t) * smooth(1, 0.7, t)
    + rough * smooth(0.02, 0.2, t)
  // Broad shelves with short cliffs between them, as if cut by a chisel.
  const step = 8
  const level = height / step
  const shelf = (Math.floor(level) + smooth(0.55, 1, level - Math.floor(level))) * step
  height += (shelf - height) * 0.62 * smooth(0.05, 0.25, t) * smooth(0.95, 0.7, t)
  height = Math.max(0, height) + 1.3
  if (isCracked) height -= Math.min(11, Math.max(0, height - 0.6)) * crackAt(x, z)
  height += (SEA_LEVEL - height) * seaAt(x, z)
  return height * smooth(0, 2.2, inside)
}

/** Raised snow this deep has filled the crack level; only then does it pile up. The GLSL below is the same formula. */
const FILLS_FROM = 1
const FILLS_BY = 6
export const crackFilled = (raised: number): number => smooth(FILLS_FROM, FILLS_BY, raised)
/** Raised snow thins toward the mountain's foot, so none is ever cut off at the edge. */
const THINS_OVER = 8
export const edgeHolds = (inside: number): number => smooth(0, THINS_OVER, inside)
export const crackFilledChunk = `
float edgeHolds(float inside) { return smoothstep(0.0, ${THINS_OVER.toFixed(1)}, inside); }
float crackFilled(float raised) { return smoothstep(${FILLS_FROM.toFixed(1)}, ${FILLS_BY.toFixed(1)}, raised); }
`

/** RGBA per point: height, depth of the crack, units inside the edge, sea. Rows run from the front (+z) to the back. */
export const MOUNTAIN_MAP = new Float32Array(POINTS * POINTS * 4)
/** RG per point: slope of the untouched mountain, falling toward +x and +z. */
export const MOUNTAIN_SLOPE = new Float32Array(POINTS * POINTS * 2)

for (let row = 0; row < POINTS; row += 1) {
  const z = SIZE / 2 - row * CELL
  for (let column = 0; column < POINTS; column += 1) {
    const x = column * CELL - SIZE / 2
    const at = (row * POINTS + column) * 4
    MOUNTAIN_MAP[at] = shape(x, z)
    MOUNTAIN_MAP[at + 1] = Math.max(0, shape(x, z, false) - MOUNTAIN_MAP[at])
    MOUNTAIN_MAP[at + 2] = insideEdge(x, z)
    MOUNTAIN_MAP[at + 3] = seaAt(x, z)
  }
}
for (let row = 0; row < POINTS; row += 1) {
  for (let column = 0; column < POINTS; column += 1) {
    const height = (r: number, c: number) =>
      MOUNTAIN_MAP[(Math.max(0, Math.min(SEGMENTS, r)) * POINTS + Math.max(0, Math.min(SEGMENTS, c))) * 4]
    const at = (row * POINTS + column) * 2
    MOUNTAIN_SLOPE[at] = (height(row, column - 1) - height(row, column + 1)) / (2 * CELL)
    MOUNTAIN_SLOPE[at + 1] = (height(row + 1, column) - height(row - 1, column)) / (2 * CELL)
  }
}

/** Height of the untouched mountain, between grid points. */
export const mountainHeight = (x: number, z: number): number => readMap(x, z, 0)
/** How far below the mountain's own surface the crack goes here. */
export const crackDepth = (x: number, z: number): number => readMap(x, z, 1)
/** Units inside the foot, as the graphics chip reads it. */
export const edgeInside = (x: number, z: number): number => readMap(x, z, 2)

function readMap(x: number, z: number, channel: number): number {
  const gx = Math.max(0, Math.min(SEGMENTS, (x + SIZE / 2) / CELL))
  const gr = Math.max(0, Math.min(SEGMENTS, (SIZE / 2 - z) / CELL))
  const column = Math.min(SEGMENTS - 1, Math.floor(gx))
  const row = Math.min(SEGMENTS - 1, Math.floor(gr))
  const fx = gx - column
  const fr = gr - row
  const at = (r: number, c: number) => MOUNTAIN_MAP[(r * POINTS + c) * 4 + channel]
  const near = at(row, column) * (1 - fx) + at(row, column + 1) * fx
  const far = at(row + 1, column) * (1 - fx) + at(row + 1, column + 1) * fx
  return near * (1 - fr) + far * fr
}
