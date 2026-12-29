import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { SEGMENTS } from '../mountain/mountainMap'
import type { World } from '../world'
import { createMountainTexture, createSlopeTexture } from './gpu'
import { createFrieze } from './frieze'
import { createMountainMaterial } from './mountainMaterial'
import { SnowBuffer } from './SnowBuffer'
import { SnowShadow } from './SnowShadow'

/** Seconds the snow keeps sliding after the last touch; then it costs nothing. */
const SETTLE_SECONDS = 8

/** The mountain, in its own units. Its parent places and shrinks it. */
export function Mountain({ world }: { readonly world: World }) {
  const gl = useThree((state) => state.gl)
  const parts = useMemo(() => {
    const mountain = createMountainTexture()
    const slope = createSlopeTexture()
    return {
      mountain,
      slope,
      buffer: new SnowBuffer(),
      shadow: new SnowShadow(mountain),
      material: createMountainMaterial(mountain, slope, createFrieze()),
      geometry: new THREE.PlaneGeometry(1, 1, SEGMENTS, SEGMENTS),
    }
  }, [])
  const mesh = useRef<THREE.Mesh>(null)
  const settling = useRef(0)
  const shadowOwed = useRef(true)
  const frame = useRef(0)
  const starts = useRef(-1)

  useEffect(() => {
    window.__winter = {
      world,
      drawn: (x, z) => parts.buffer.read(gl, x, z),
      place: (x, y, z) => mesh.current!.localToWorld(new THREE.Vector3(x, y, z)).toArray(),
      isSettled: () => settling.current <= 0,
    }
  }, [gl, parts, world])

  // After the browser takes the graphics chip away (headset sleep), both copies start fresh together.
  useEffect(() => {
    const canvas = gl.domElement
    const lost = (event: Event) => event.preventDefault()
    const restored = () => world.startAgain()
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    return () => {
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
    }
  }, [gl, world])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const { buffer, shadow, material } = parts
    if (starts.current !== world.starts) {
      starts.current = world.starts
      buffer.clear(gl)
      settling.current = 0
      shadowOwed.current = true
    }
    world.shapes.step(dt)
    world.touches.step(dt)
    if (world.shapes.active.length > 0) settling.current = SETTLE_SECONDS
    // Wind and frost leave little to slide.
    if (world.touches.now.length > 0) settling.current = Math.max(settling.current, 2)
    if (world.touches.melted > 0) settling.current = Math.max(settling.current, 0.5)
    const moving = settling.current > 0
    if (moving) {
      settling.current -= dt
      buffer.update(gl, dt, world.shapes.active, world.touches.now, world.touches.melted)
      world.field.slide(dt)
      world.field.apply(world.shapes.active)
      world.field.touch(world.touches.now)
      world.field.melt(world.touches.melted)
      shadowOwed.current = true
    }
    // Shadows follow at half rate while snow moves, and once more when it stops.
    frame.current += 1
    if (shadowOwed.current && (!moving || frame.current % 2 === 0)) {
      shadow.render(gl, buffer.texture)
      shadowOwed.current = false
    }
    const { uniforms } = material
    uniforms.uSnow.value = buffer.texture
    uniforms.uShadow.value = shadow.texture
    uniforms.uTime.value += dt
    uniforms.uCold.value = world.cold
    uniforms.uSpring.value = world.story.spring
    const floe = world.story.stage === 'floe' ? world.elder : null
    uniforms.uSwimmer.value.set(floe?.x ?? world.mind.x, floe?.z ?? world.mind.z, floe || world.mind.swimming ? 1 : 0)
    uniforms.uCursor.value = world.cursors
    world.cursors.forEach(({ x, y }, i) => { uniforms.uCursorHeight.value[i] = world.field.getHeight(x, y) })
  })

  return <mesh ref={mesh} geometry={parts.geometry} material={parts.material} frustumCulled={false} />
}
