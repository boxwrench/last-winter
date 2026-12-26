import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createSurface, endlessFloor, RoomPower, type Surface } from './roomPower'

const FRAME = 1 / 72
const square = (half: number) => [{ x: -half, z: -half }, { x: half, z: -half }, { x: half, z: half }, { x: -half, z: half }]
/** A wall 2 m ahead, facing the player. A plane's own y axis points out of it. */
const wall = createSurface(
  new THREE.Matrix4().compose(
    new THREE.Vector3(0, 1.2, -2), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1),
  ), square(2),
)
const table = createSurface(new THREE.Matrix4().makeTranslation(0, 0.74, 0), square(0.4))

function sweep(power: RoomPower, surfaces: Surface[], from: number[], to: number[], seconds: number): void {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const frames = Math.round(seconds / FRAME)
  power.begin(1, a, surfaces)
  for (let i = 1; i <= frames; i += 1) {
    power.move(1, a.clone().lerp(b, i / frames), FRAME, true)
    power.update(FRAME)
  }
  power.end(1)
}
const wait = (power: RoomPower, seconds: number) => { for (let t = 0; t < seconds; t += FRAME) power.update(FRAME) }

describe('powers in the real room', () => {
  it('raises ice from the floor under a lifted hand', () => {
    const power = new RoomPower()
    sweep(power, [endlessFloor(0)], [1, 1, 0], [1, 1.3, 0], 1)
    wait(power, 1)
    expect(power.spires.length).toBe(1)
    expect(power.spires[0].at.y).toBeCloseTo(0)
    expect(power.spires[0].height).toBeGreaterThan(0.5)
    expect(power.bolts.length).toBe(0)
  })

  it('raises smaller ice on a table, not through it', () => {
    const power = new RoomPower()
    sweep(power, [endlessFloor(0), table], [0, 1, 0], [0, 1.3, 0], 1)
    wait(power, 1)
    expect(power.spires[0].at.y).toBeCloseTo(0.74)
    expect(power.spires[0].height).toBeLessThan(0.3)
  })

  it('draws a row when the raised hand moves along', () => {
    const power = new RoomPower()
    sweep(power, [endlessFloor(0)], [0, 1, 0], [1, 1.25, 0], 2)
    expect(power.spires.length).toBeGreaterThan(3)
  })

  it('throws frost onto a wall, and leaves no stray ice from the swing', () => {
    const power = new RoomPower()
    sweep(power, [endlessFloor(0), wall], [0, 1.2, 0], [0, 1.4, -0.5], 0.2)
    expect(power.bolts.length).toBe(1)
    wait(power, 1.5)
    expect(power.bolts.length).toBe(0)
    expect(power.frosts.length).toBe(1)
    expect(power.frosts[0].at.z).toBeCloseTo(-2, 1)
    expect(power.frosts[0].normal.z).toBeCloseTo(1)
    expect(power.spires.every((spire) => spire.at.z < -1.9)).toBe(true)
  })

  it('does nothing for a pinch let go gently', () => {
    const power = new RoomPower()
    sweep(power, [endlessFloor(0)], [0, 1, 0], [0.05, 1, 0], 0.5)
    expect(power.bolts.length + power.spires.length).toBe(0)
  })

  it('melts in the end, and never gathers without limit', () => {
    const power = new RoomPower()
    for (let i = 0; i < 90; i += 1) sweep(power, [endlessFloor(0)], [i, 1, 0], [i, 1.2, 0], 0.4)
    expect(power.spires.length).toBeLessThanOrEqual(40)
    for (let i = 0; i < 80; i += 1) power.update(1)
    expect(power.spires.length + power.frosts.length).toBe(0)
  })
})
