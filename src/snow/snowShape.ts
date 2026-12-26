import { MAX_RAISED } from './slide'

/** A heap of snow being raised: round if `length` is 0, otherwise a ramp climbing along `heading`. */
export interface SnowShape {
  x: number
  z: number
  heading: number
  length: number
  /** Units from the crest to the foot, sideways. */
  width: number
  height: number
  /** Seconds since it was begun. */
  age: number
}

export const GROW_SECONDS = 0.28
export const MAX_SHAPES = 8
/** A drag this long turns a round heap fully into a ramp. */
const RAMP_FROM = 8

/** 0 to 1 over the growing time. Fast at first, so a pinch is felt at once. */
export function growth(age: number): number {
  const left = 1 - Math.max(0, Math.min(1, age / GROW_SECONDS))
  return 1 - left * left
}

export function createShape(
  x: number, z: number, heading: number, length: number, width: number, height: number,
): SnowShape {
  return { x, z, heading, length, width, height, age: 0 }
}

/**
 * The height a shape wants at a point. A target, not an amount to add, so
 * applying it again never piles up. The GLSL below is the same formula.
 */
export function shapeHeight(shape: SnowShape, x: number, z: number): number {
  const sin = Math.sin(shape.heading)
  const cos = Math.cos(shape.heading)
  const u = (x - shape.x) * sin + (z - shape.z) * cos
  const v = (x - shape.x) * cos - (z - shape.z) * sin
  const s = Math.max(0, Math.min(shape.length, u))
  const t = Math.min(1, Math.hypot(u - s, v) / shape.width)
  const across = 1 - t * t * (3 - 2 * t)
  const ramp = Math.min(1, shape.length / RAMP_FROM)
  const climb = 1 - ramp + ramp * (s / Math.max(shape.length, 0.001)) ** 1.2
  return Math.min(MAX_RAISED, shape.height * across * climb * growth(shape.age))
}

export const snowShapeChunk = `
uniform int uShapeCount;
uniform vec4 uShapePlace[${MAX_SHAPES}]; // x, z, sin and cos of heading
uniform vec4 uShapeSize[${MAX_SHAPES}];  // length, width, height, growth

float shapeHeight(vec4 place, vec4 size, vec2 ground) {
  vec2 d = ground - place.xy;
  float u = d.x * place.z + d.y * place.w;
  float v = d.x * place.w - d.y * place.z;
  float s = clamp(u, 0.0, size.x);
  float across = 1.0 - smoothstep(0.0, size.y, length(vec2(u - s, v)));
  float ramp = min(1.0, size.x / ${RAMP_FROM.toFixed(1)});
  float climb = 1.0 - ramp + ramp * pow(max(0.0, s / max(size.x, 0.001)), 1.2);
  return min(${MAX_RAISED.toFixed(1)}, size.z * across * climb * size.w);
}
`
