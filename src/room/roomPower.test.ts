import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { defaultWalls, endlessFloor, MAX_FROSTS, RoomPower, type Surface } from './roomPower'

const FRAME = 1 / 72
const eye = new THREE.Vector3(0, 1.5, 0)
const ahead = new THREE.Vector3(0, 0, -1)
const room = [endlessFloor(0), ...defaultWalls(eye, ahead)]

function swing(power: RoomPower, surfaces: Surface[], from: number[], to: number[], seconds: number): void {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const frames = Math.round(seconds / FRAME)
  power.begin(a, surfaces)
  for (let i = 1; i <= frames; i += 1) power.move(a.clone().lerp(b, i / frames), FRAME)
  power.end()
}
const wait = (power: RoomPower, seconds: number) => { for (let t = 0; t < seconds; t += FRAME) power.update(FRAME) }

describe('powers in the real room', () => {
  it('has a wall to hit on every side when the headset knows of none', () => {
    for (const [x, z] of [[0, -1], [0, 1], [1, 0], [-1, 0], [0.7, 0.7]]) {
      const direction = new THREE.Vector3(x, 0, z).normalize()
      const hits = room.map((surface) => surface.hit(eye, direction)).filter((away) => away !== null)
      expect(hits.length).toBeGreaterThan(0)
      expect(Math.min(...hits)).toBeLessThan(4)
    }
  })

  it('throws frost and ice onto a wall', () => {
    const power = new RoomPower()
    swing(power, room, [0, 1.2, 0], [0, 1.4, -0.5], 0.2)
    expect(power.bolts.length).toBe(1)
    wait(power, 1.5)
    expect(power.bolts.length).toBe(0)
    expect(power.frosts.length).toBe(1)
    expect(power.frosts[0].normal.z).toBeCloseTo(1)
    expect(power.spires.length).toBe(1)
  })

  it('does nothing for a pinch let go gently', () => {
    const power = new RoomPower()
    swing(power, room, [0, 1, 0], [0.05, 1, 0], 0.5)
    expect(power.bolts.length + power.spires.length).toBe(0)
  })

  it('blows frost that spreads the longer it is held on one place', () => {
    const power = new RoomPower()
    power.startBlowing(room)
    const blow = (seconds: number) => { for (let t = 0; t < seconds; t += FRAME) power.blow(eye, ahead, FRAME) }
    blow(1)
    expect(power.frosts.length).toBe(1)
    const early = power.frosts[0].size
    blow(3)
    expect(power.frosts.length).toBe(1)
    expect(power.frosts[0].size).toBeGreaterThan(early)
    expect(power.frosts[0].size).toBeLessThanOrEqual(1.2)
  })

  it('melts in the end, and never gathers without limit', () => {
    const power = new RoomPower()
    for (let i = 0; i < 60; i += 1) {
      swing(power, room, [0, 1.2, 0], [0, 1.2, -0.5], 0.2)
      wait(power, 0.1)
    }
    wait(power, 2)
    expect(power.frosts.length).toBeLessThanOrEqual(MAX_FROSTS)
    for (let i = 0; i < 80; i += 1) power.update(1)
    expect(power.spires.length + power.frosts.length).toBe(0)
  })
})

describe('ice called up from the floor', () => {
  it('rises round the far side of the mountain, in sight, and never by the player', () => {
    const power = new RoomPower()
    const mountain = new THREE.Vector3(0, 0.74, -1.2)
    for (let t = 0; t < 2.2; t += FRAME) {
      power.callIce(eye, FRAME, room, mountain)
      power.update(FRAME)
    }
    expect(power.spires.length).toBeGreaterThan(15)
    for (const { at, height } of power.spires) {
      expect(at.y).toBeCloseTo(0)
      expect(height).toBeLessThan(1.25)
      expect(Math.hypot(at.x - mountain.x, at.z - mountain.z)).toBeGreaterThan(0.7)
      expect(Math.hypot(at.x - eye.x, at.z - eye.z)).toBeGreaterThan(0.6)
    }
    // Tall enough to show above the table's edge.
    expect(Math.max(...power.spires.map(({ height }) => height))).toBeGreaterThan(0.8)
  })
})
