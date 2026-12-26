import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { World } from '../world'

const BEADS = 9
const OPEN = new THREE.Color('#35c8ff')
const HELD = new THREE.Color('#ffffff')

/**
 * Shows each hand what it is about to touch: a light held between finger and
 * thumb, and beads of light falling from it to the ring on the snow.
 */
export function HandMark({ world, place }: {
  readonly world: World
  readonly place: React.RefObject<THREE.Group | null>
}) {
  const marks = useMemo(() => [0, 1].map(() => {
    // Always drawn, even through fingers: a mark you cannot see is no help.
    const lightMaterial = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true })
    const light = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), lightMaterial)
    const edge = new THREE.Mesh(
      light.geometry, new THREE.MeshBasicMaterial({ color: '#04203f', depthTest: false, transparent: true, opacity: 0.75 }),
    )
    const beads = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: OPEN, transparent: true }), BEADS,
    )
    edge.renderOrder = 30
    light.renderOrder = 31
    beads.renderOrder = 29
    beads.frustumCulled = false
    return { light, lightMaterial, edge, beads }
  }), [])
  const v = useMemo(() => ({ land: new THREE.Vector3(), bead: new THREE.Vector3(), matrix: new THREE.Matrix4() }), [])

  useFrame(() => {
    marks.forEach(({ light, lightMaterial, edge, beads }, i) => {
      const hand = world.hands[i]
      const cursor = world.cursors[i]
      light.visible = edge.visible = hand.tracked
      beads.visible = hand.tracked && cursor.w > 0
      if (!hand.tracked) return
      const holding = cursor.w === 2 || world.power.isHolding(i)
      // Grows as the fingers close, then turns white when it has hold.
      const size = holding ? 0.0085 : 0.004 + 0.003 * hand.closeness
      light.position.copy(hand.point)
      edge.position.copy(hand.point)
      light.scale.setScalar(size)
      edge.scale.setScalar(size + 0.002)
      lightMaterial.color.copy(holding ? HELD : OPEN)
      if (!beads.visible || !place.current) return
      place.current.localToWorld(v.land.set(cursor.x, world.field.getHeight(cursor.x, cursor.y), cursor.y))
      for (let b = 0; b < BEADS; b += 1) {
        v.bead.lerpVectors(hand.point, v.land, (b + 1) / (BEADS + 1))
        const radius = cursor.w < 1 ? 0.0011 : 0.0018
        beads.setMatrixAt(b, v.matrix.makeScale(radius, radius, radius).setPosition(v.bead))
      }
      beads.instanceMatrix.needsUpdate = true
    })
  })
  return marks.map(({ light, edge, beads }, i) => (
    <group key={i}><primitive object={edge} /><primitive object={light} /><primitive object={beads} /></group>
  ))
}
