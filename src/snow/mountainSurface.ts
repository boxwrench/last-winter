import * as THREE from 'three'
import { insideEdge, SIZE } from '../mountain/mountainMap'
import type { Surface } from '../room/roomPower'
import type { World } from '../world'

const BOX = new THREE.Box3(new THREE.Vector3(-SIZE / 2, -1, -SIZE / 2), new THREE.Vector3(SIZE / 2, 75, SIZE / 2))
const UP = new THREE.Vector3(0, 1, 0)
const entry = new THREE.Vector3()

/** Finds where a ray meets the snow, walking along it. All in mountain units. */
export function meetSnow(world: World, ray: THREE.Ray, out: THREE.Vector3): boolean {
  if (!BOX.containsPoint(ray.origin) && !ray.intersectBox(BOX, entry)) return false
  const start = BOX.containsPoint(ray.origin) ? 0 : entry.distanceTo(ray.origin)
  for (let d = start; d < start + 220; d += 0.7) {
    ray.at(d, out)
    if (Math.max(Math.abs(out.x), Math.abs(out.z)) < SIZE / 2 && out.y <= world.field.getHeight(out.x, out.z)) {
      return insideEdge(out.x, out.z) > 1
    }
  }
  return false
}

/** Lets thrown frost and blown wind find the mountain, wherever it stands in the room. */
export function createMountainSurface(world: World, group: THREE.Object3D): Surface {
  const ray = new THREE.Ray()
  const inverse = new THREE.Matrix4()
  const at = new THREE.Vector3()
  return {
    normal: UP,
    hit(from, direction) {
      ray.set(from.clone(), direction.clone()).applyMatrix4(inverse.copy(group.matrixWorld).invert())
      if (!meetSnow(world, ray, at)) return null
      return at.applyMatrix4(group.matrixWorld).distanceTo(from)
    },
    touched(spot, how, delta) {
      const { x, z } = at.copy(spot).applyMatrix4(inverse.copy(group.matrixWorld).invert())
      if (how === 'freeze') world.touches.freeze(x, z)
      else world.touches.blow(x, z, delta)
      world.mind.notice(x, z)
    },
  }
}
