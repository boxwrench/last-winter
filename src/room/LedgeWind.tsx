import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { WINDWARD } from '../story/way'
import type { World } from '../world'

const STREAKS = 34
/** Mountain units the wind can be seen before and after the old one. */
const BEFORE = 22
const AFTER = 17
const ACROSS = 7
const seeded = (i: number, k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1

/** The wind on the old one's ledge, as streaks of blown snow. A wall sends it over the top. */
export function LedgeWind({ world }: { readonly world: World }) {
  const { mesh, streaks } = useMemo(() => {
    const mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#eaf7fc', transparent: true, opacity: 0.6, depthWrite: false }), STREAKS,
    )
    mesh.frustumCulled = false
    mesh.renderOrder = 3
    const streaks = Array.from({ length: STREAKS }, (_, i) => ({
      way: seeded(i, 1), across: (seeded(i, 2) * 2 - 1) * ACROSS, high: 1.2 + seeded(i, 3) * 7, speed: 0.75 + seeded(i, 4) * 0.5,
    }))
    return { mesh, streaks }
  }, [])
  const v = useMemo(() => ({ shown: 0, matrix: new THREE.Matrix4(), at: new THREE.Vector3(), size: new THREE.Vector3(), turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-WINDWARD.x, -WINDWARD.z)) }), [])

  useFrame((_, frameDelta) => {
    const delta = Math.min(frameDelta, 0.05)
    const { story: { stage }, elder, field } = world
    v.shown += ((stage === 'sulk' ? 1 : 0) - v.shown) * (1 - Math.exp(-delta * 1.5))
    mesh.visible = v.shown > 0.02
    if (!mesh.visible) return
    streaks.forEach((streak, i) => {
      streak.way = (streak.way + delta * streak.speed) % 1
      const far = BEFORE - streak.way * (BEFORE + AFTER)
      const x = elder.x + WINDWARD.x * far - WINDWARD.z * streak.across
      const z = elder.z + WINDWARD.z * far + WINDWARD.x * streak.across
      // Past the wall it stays high, and drops again well behind.
      const lifted = elder.cover * 12 * THREE.MathUtils.smoothstep(-far, -14, -8) * (1 - THREE.MathUtils.smoothstep(-far, 7, AFTER))
      v.at.set(x, field.getHeight(x, z) + streak.high + lifted, z)
      const thin = v.shown * Math.sin(streak.way * Math.PI) ** 0.6
      v.size.set(0.16 * thin, 0.16 * thin, 2.6 * thin)
      mesh.setMatrixAt(i, v.matrix.compose(v.at, v.turn, v.size))
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return <primitive object={mesh} />
}
