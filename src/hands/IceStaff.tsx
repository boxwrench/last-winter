import { useFrame, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { createCrystals } from '../room/RoomIce'
import { STORM_HAND } from '../room/roomPower'
import type { World } from '../world'
import { createRing } from './FrostHands'

/** For hands that hold controllers: each becomes a short staff with ice at its head and twisted rings. */
export function IceStaff({ world }: { readonly world: World }) {
  const gl = useThree((state) => state.gl)
  const staffs = useMemo(() => [0, 1].map(() => {
    const staff = new THREE.Group()
    // Leaves clear pixels where the real controller and fist are, so they show in front of the mountain.
    const hole = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshBasicMaterial({ colorWrite: false }))
    hole.scale.set(0.04, 0.045, 0.075)
    hole.position.set(0, -0.012, 0.045)
    hole.renderOrder = -20
    const ice = createCrystals(5)
    ice.count = 5
    ice.frustumCulled = false
    const collar = createRing()
    collar.scale.setScalar(0.021)
    collar.position.z = -0.012
    const ring = createRing()
    ring.scale.set(0.047, 0.05, 0.047)
    ring.position.set(0, -0.012, 0.055)
    staff.add(hole, ice, collar, ring)
    staff.visible = false
    return { staff, ice }
  }), [])
  const v = useMemo(() => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), tilt: new THREE.Euler(), size: new THREE.Vector3(), matrix: new THREE.Matrix4() }), [])

  useFrame((_, __, frame?: XRFrame) => {
    for (const { staff } of staffs) staff.visible = false
    const space = gl.xr.getReferenceSpace()
    if (!frame || !space) return
    for (const source of frame.session.inputSources) {
      if (source.hand || source.handedness === 'none') continue
      const side = source.handedness === 'left' ? 0 : 1
      const pose = frame.getPose(source.targetRaySpace, space)
      if (!pose) continue
      const { staff, ice } = staffs[side]
      const { position, orientation } = pose.transform
      staff.visible = true
      staff.position.set(position.x, position.y, position.z)
      staff.quaternion.set(orientation.x, orientation.y, orientation.z, orientation.w)
      // The ice at its head grows with the cold it holds.
      const cold = Math.max(world.power.charge[side], side === STORM_HAND ? world.storm.strength : 0)
      for (let i = 0; i < 5; i += 1) {
        const around = i * 1.571
        const lean = i === 0 ? 0 : 0.42
        v.turn.setFromEuler(v.tilt.set(-Math.PI / 2 + Math.sin(around) * lean, 0, Math.cos(around) * lean))
        const long = (i === 0 ? 0.062 : 0.034) * (1 + cold * 0.7)
        const wide = i === 0 ? 0.017 : 0.011
        ice.setMatrixAt(i, v.matrix.compose(v.at.set(0, 0, -0.008), v.turn, v.size.set(wide, long, wide)))
      }
      ice.instanceMatrix.needsUpdate = true
    }
  })
  return staffs.map(({ staff }) => <primitive key={staff.uuid} object={staff} />)
}
