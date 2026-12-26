import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { World } from '../world'

/** The rings that carry the mountain, at its front corners. In mountain units. */
export const HANDLES = [new THREE.Vector3(-47, 8, 64), new THREE.Vector3(47, 8, 64)] as const
/** How near a pinch must be to take hold: about 9 cm. */
const GRASP = 11
/** On a small mountain, still at least this many metres. */
const GRASP_METRES = 0.075

/** Which ring a hand could take hold of, if any. */
export function handleAt(x: number, y: number, z: number, scale: number): number {
  const grasp = Math.max(GRASP, GRASP_METRES / scale)
  return HANDLES.findIndex((handle) => Math.hypot(x - handle.x, y - handle.y, z - handle.z) < grasp)
}

const REST = new THREE.Color('#7f9aa6')
const NEAR = new THREE.Color('#59dcff')
const HELD = new THREE.Color('#ffffff')

/** Two carved rings to grasp. They light up as a hand comes near. */
export function Handles({ world }: { readonly world: World }) {
  const parts = useMemo(() => {
    const ring = new THREE.TorusGeometry(5.2, 1.5, 14, 40)
    const collar = new THREE.CylinderGeometry(3.2, 4.4, 3.4, 20).translate(0, 1.7, 0)
    return HANDLES.map(() => ({ ring, collar, material: new THREE.MeshBasicMaterial({ color: REST }) }))
  }, [])
  useFrame((_, delta) => {
    parts.forEach(({ material }, i) => {
      const glow = world.handleGlow[i]
      material.color.lerp(glow === 2 ? HELD : glow === 1 ? NEAR : REST, Math.min(1, delta * 14))
    })
  })
  return HANDLES.map((place, i) => (
    <group key={i} position={[place.x, 0, place.z]}>
      <mesh geometry={parts[i].collar}><meshBasicMaterial color="#4d6672" /></mesh>
      <mesh geometry={parts[i].ring} material={parts[i].material} position-y={place.y} />
    </group>
  ))
}
