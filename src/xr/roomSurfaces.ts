import * as THREE from 'three'
import { createSurface, endlessFloor, type Surface } from '../room/roomPower'

/** Every wall, floor, table and ceiling the headset knows of, with a floor in any case. */
export function findSurfaces(frame: XRFrame, space: XRReferenceSpace): Surface[] {
  const surfaces: Surface[] = []
  let hasFloor = false
  frame.detectedPlanes?.forEach((plane) => {
    const pose = plane.polygon.length < 3 ? undefined : frame.getPose(plane.planeSpace, space)
    if (!pose) return
    if (plane.orientation === 'horizontal' && Math.abs(pose.transform.position.y) < 0.25) hasFloor = true
    surfaces.push(createSurface(new THREE.Matrix4().fromArray(pose.transform.matrix), [...plane.polygon]))
  })
  if (!hasFloor) surfaces.push(endlessFloor(0))
  return surfaces
}
