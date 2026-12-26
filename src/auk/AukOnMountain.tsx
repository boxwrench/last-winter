import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { easeInto, poseFor } from './mood'
import type { World } from '../world'
import { createAuk } from './createAuk'

/** Mountain units tall: about 7 cm on a table. */
const TALL = 9
const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value))

/** The small brave auk, at home on the snow. It rides whatever you raise under it, and watches you. */
export function AukOnMountain({ world }: { readonly world: World }) {
  const camera = useThree((state) => state.camera)
  const { holder, auk, shadow } = useMemo(() => {
    const auk = createAuk()
    auk.object.scale.setScalar(TALL)
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(3, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#1d4560', transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
    )
    const holder = new THREE.Group()
    holder.add(auk.object, shadow)
    return { holder, auk, shadow }
  }, [])
  useEffect(() => () => auk.dispose(), [auk])
  const s = useMemo(() => ({
    pose: poseFor('curious', 0), time: 0, y: null as number | null,
    was: [null, null] as (THREE.Vector3 | null)[], hand: new THREE.Vector3(), eye: new THREE.Vector3(), up: new THREE.Vector3(),
    level: new THREE.Vector3(0, 1, 0),
  }), [])

  useFrame((_, frameDelta) => {
    const delta = Math.min(frameDelta, 0.05)
    const { mind, field } = world
    const table = holder.parent
    if (!table || delta <= 0) return
    s.time += delta
    const heightAt = (x: number, z: number) => field.getHeight(x, z)
    const hands: { x: number; y: number; z: number; speed: number }[] = []
    world.hands.forEach((hand, i) => {
      if (!hand.tracked) {
        s.was[i] = null
        return
      }
      const { x, y, z } = table.worldToLocal(s.hand.copy(hand.point))
      const speed = s.was[i] ? s.was[i].distanceTo(s.hand) / delta : 0
      s.was[i] = (s.was[i] ?? new THREE.Vector3()).copy(s.hand)
      hands.push({ x, y, z, speed })
    })
    // On a screen, the mouse on the snow stands in for a hand.
    if (hands.length === 0 && world.cursors[0].w > 0) {
      const { x, y: z } = world.cursors[0]
      hands.push({ x, y: heightAt(x, z) + 5, z, speed: 0 })
    }
    mind.update(delta, { hands, storm: world.storm.strength, cold: world.cold, heightAt })

    const ground = heightAt(mind.x, mind.z)
    s.y = s.y === null ? ground : s.y + (ground - s.y) * (1 - Math.exp(-delta * 14))
    holder.position.set(mind.x, s.y, mind.z)
    s.up.set(heightAt(mind.x - 2, mind.z) - heightAt(mind.x + 2, mind.z), 4, heightAt(mind.x, mind.z - 2) - heightAt(mind.x, mind.z + 2)).normalize()
    shadow.quaternion.setFromUnitVectors(s.level, s.up)
    auk.object.rotation.y = mind.heading

    const wanted = poseFor(mind.mood, s.time)
    // Its eyes find yours; the head follows as far as a neck can.
    table.worldToLocal(s.eye.setFromMatrixPosition(camera.matrixWorld)).sub(holder.position)
    s.eye.y -= TALL * 0.7
    const across = Math.atan2(s.eye.x, s.eye.z) - mind.heading
    const turn = Math.atan2(Math.sin(across), Math.cos(across))
    const lift = Math.atan2(s.eye.y, Math.hypot(s.eye.x, s.eye.z))
    if (mind.mood !== 'stuck') wanted.headTurn += clamp(turn, 0.9) * 0.7
    if (mind.mood !== 'cold') wanted.headNod -= clamp(lift, 0.8) * 0.55
    if (mind.walking) {
      wanted.roll += Math.sin(s.time * 11) * 0.13
      wanted.hop += Math.abs(Math.sin(s.time * 11)) * 0.035
    }
    easeInto(s.pose, wanted, delta)
    auk.setPose(s.pose)
    auk.lookEyes(clamp(turn - s.pose.headTurn, 1), clamp(lift + s.pose.headNod, 1))
    auk.skin.uniforms.uCold.value = world.cold
  })
  return <primitive object={holder} />
}
