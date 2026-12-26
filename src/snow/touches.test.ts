import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { AukMind } from '../auk/mind'
import { RoomPower } from '../room/roomPower'
import { World } from '../world'
import { createMountainSurface } from './mountainSurface'
import { createShape } from './snowShape'

const FRAME = 1 / 72
/** What Mountain.tsx does to the walked snow each frame. */
function step(world: World, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += FRAME) {
    each?.()
    world.shapes.step(FRAME)
    world.touches.step(FRAME)
    world.field.slide(FRAME)
    world.field.apply(world.shapes.active)
    world.field.touch(world.touches.now)
  }
}

describe('wind and ice on the mountain', () => {
  it('blows a raised hill away', () => {
    const world = new World()
    world.shapes.add(createShape(0, 10, 0, 0, 14, 10))
    step(world, 1)
    expect(world.field.getOffset(0, 10)).toBeGreaterThan(7)
    step(world, 2.5, () => world.touches.blow(0, 10, FRAME))
    expect(world.field.getOffset(0, 10)).toBeLessThan(0.5)
  })

  it('freezes snow so it neither slides nor blows away', () => {
    const world = new World()
    world.shapes.add(createShape(0, 10, 0, 0, 8, 12))
    step(world, 0.3)
    world.touches.freeze(0, 10)
    step(world, 1)
    const frozen = world.field.getOffset(0, 10)
    expect(world.field.getIce(0, 10)).toBeGreaterThan(0.9)
    step(world, 2, () => world.touches.blow(0, 10, FRAME))
    expect(world.field.getOffset(0, 10)).toBeCloseTo(frozen, 1)
  })

  it('makes the sea a place to walk', () => {
    const world = new World()
    expect(world.isWater(0, 45)).toBe(true)
    world.touches.freeze(0, 45)
    step(world, 1.5)
    expect(world.isWater(0, 45)).toBe(false)
    const mind = new AukMind(() => 1)
    mind.x = 0
    mind.z = 36
    const around = { hands: [{ x: 0, y: 6, z: 36 + 20, speed: 0 }], storm: 0, cold: 0.3, heightAt: () => 1 }
    for (let i = 0; i < 60; i += 1) mind.update(1 / 60, { ...around, isWater: () => true })
    expect(mind.z).toBe(36)
    for (let i = 0; i < 60; i += 1) mind.update(1 / 60, { ...around, isWater: () => false })
    expect(mind.z).toBeGreaterThan(38)
  })

  it('stops a throw where it strikes the mountain, and freezes that place', () => {
    const world = new World()
    const group = new THREE.Group()
    group.position.set(0, 0.74, -1)
    group.scale.setScalar(1 / 120)
    group.updateMatrixWorld()
    const surface = createMountainSurface(world, group)
    const eye = new THREE.Vector3(0, 1.4, 0)
    const peak = new THREE.Vector3(0, 0.95, -1)
    const away = surface.hit(eye, peak.clone().sub(eye).normalize())
    expect(away).toBeGreaterThan(0.5)
    expect(away).toBeLessThan(1.2)
    expect(surface.hit(eye, new THREE.Vector3(0, 1, 0))).toBeNull()

    const power: RoomPower = world.power
    const from = eye.clone()
    power.begin(from, [surface])
    for (let i = 0; i < 15; i += 1) power.move(from.addScaledVector(new THREE.Vector3(0, -0.35, -0.85), 2.2 * FRAME), FRAME)
    power.end()
    step(world, 1.5, () => power.update(FRAME))
    expect(power.frosts.length + power.spires.length).toBe(0)
    expect(Math.max(...world.field.ice)).toBeGreaterThan(0.9)
  })
})
