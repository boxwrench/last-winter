import { OrbitControls } from '@react-three/drei'
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { SIZE } from '../mountain/mountainMap'
import { meetSnow } from '../snow/mountainSurface'
import type { World } from '../world'

/** Units a held mouse lifts the snow each second. */
const LIFT_SPEED = 9
/** Units a finger draws before it freezes another patch. */
const FROST_EVERY = 11
const STILL = new THREE.Vector3()
export const TABLE_Y = 0.755

/** Plays with a mouse or finger: hold on the snow to raise it, drag to draw a ramp, drag elsewhere to look. */
export function ScreenPlay({ world, place }: {
  readonly world: World
  readonly place: React.RefObject<THREE.Group | null>
}) {
  const { camera, gl, raycaster, pointer } = useThree()
  const [shaping, setShaping] = useState(false)
  const held = useRef(0)
  const v = useMemo(() => ({ inverse: new THREE.Matrix4(), hit: new THREE.Vector3(), frosted: new THREE.Vector3() }), [])
  const painting = useRef(false)

  useEffect(() => {
    camera.position.set(0, 1.42, 1.35)
    camera.lookAt(0, 0.9, 0)
    place.current?.position.set(0, TABLE_Y, 0)
    place.current?.rotation.set(0, 0, 0)
    place.current?.scale.setScalar(1 / SIZE)
  }, [camera, place])

  const aim = () => {
    if (!place.current) return false
    raycaster.setFromCamera(pointer, camera)
    return meetSnow(world, raycaster.ray.clone().applyMatrix4(v.inverse.copy(place.current.matrixWorld).invert()), v.hit)
  }

  useEffect(() => {
    const stroke = world.strokes[0]
    const up = () => {
      stroke.end()
      painting.current = false
      world.power.charge[0] = 0
      setShaping(false)
    }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      up()
      world.cursors[0].w = 0
    }
  }, [world])

  useFrame((_, delta) => {
    const over = aim()
    const stroke = world.strokes[0]
    world.cursors[0].set(v.hit.x, v.hit.z, stroke.shape ? 2.5 : 4, stroke.shape ? 2 : over ? 1 : 0)
    const dt = Math.min(delta, 0.05)
    world.storm.update(dt, world.story.callsStorm, STILL)
    if (painting.current && over) {
      if (world.tool === 'wind') {
        world.touches.blow(v.hit.x, v.hit.z, dt)
        world.mind.notice(v.hit.x, v.hit.z)
        world.power.charge[0] = 1
      } else if (v.frosted.distanceTo(v.hit) > FROST_EVERY) freeze()
    }
    if (stroke.shape === null) return
    held.current += Math.min(delta, 0.05) * LIFT_SPEED
    stroke.move(over ? v.hit.x : stroke.shape.x, over ? v.hit.z : stroke.shape.z, held.current)
  })

  const freeze = () => {
    v.frosted.copy(v.hit)
    world.touches.freeze(v.hit.x, v.hit.z)
    world.mind.notice(v.hit.x, v.hit.z)
    if (place.current) world.power.cues.push({ name: 'freeze', at: place.current.localToWorld(v.hit.clone()) })
  }

  const down = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return
    raycaster.setFromCamera(pointer.copy(event.pointer), camera)
    if (!aim()) return
    if (world.tool !== 'raise') {
      painting.current = true
      if (world.tool === 'frost') freeze()
      setShaping(true)
      return
    }
    held.current = 0
    world.strokes[0].begin(v.hit.x, v.hit.z, 0)
    setShaping(true)
  }

  return (
    <>
      {/* Catches the pointer anywhere near the mountain; meetSnow finds the exact spot. */}
      <mesh position={[0, TABLE_Y + 0.25, 0]} onPointerDown={down}>
        <boxGeometry args={[1, 0.5, 1]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      <OrbitControls
        enabled={!shaping} domElement={gl.domElement} target={[0, 0.9, 0]} enablePan={false}
        minDistance={0.7} maxDistance={2.1} minPolarAngle={0.2} maxPolarAngle={1.45}
      />
    </>
  )
}
