import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { World } from '../world'
import { createAuk, SKEGGI } from './createAuk'
import { createIceBlock } from './createIceBlock'
import { poseForGrumble } from './grumble'
import { easeInto } from './mood'

const TALL = 10
/** Looking this nearly straight at it, in radians, counts as watching. */
const WATCHES_WITHIN = 0.2
/** On a screen, a pointer this near it does. */
const POINTS_WITHIN = 13
const UP = new THREE.Vector3(0, 1, 0)
const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value))

/** Skeggi, the old one, from the ice to the sea. */
export function ElderOnMountain({ world }: { readonly world: World }) {
  const camera = useThree((state) => state.camera)
  const gl = useThree((state) => state.gl)
  const { holder, auk, shadow, ice } = useMemo(() => {
    const auk = createAuk(SKEGGI)
    auk.object.scale.setScalar(TALL)
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(5, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#1d4560', transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
    )
    const ice = createIceBlock()
    ice.scale.set(TALL * 1.35, TALL * 1.08, TALL * 1.3)
    const holder = new THREE.Group()
    holder.add(auk.object, shadow, ice)
    holder.visible = false
    return { holder, auk, shadow, ice }
  }, [])
  useEffect(() => () => auk.dispose(), [auk])
  const s = useMemo(() => ({
    pose: poseForGrumble('sulking', 0), time: 0, y: null as number | null, wasFrozen: true,
    eye: new THREE.Vector3(), ahead: new THREE.Vector3(), at: new THREE.Vector3(), up: new THREE.Vector3(),
  }), [])

  useFrame((_, frameDelta) => {
    const delta = Math.min(frameDelta, 0.05)
    const { story, field, elder } = world
    const table = holder.parent
    holder.visible = story.chapter === 2
    if (!holder.visible || !table?.visible || delta <= 0) {
      s.y = null
      s.wasFrozen = true
      return
    }
    s.time += delta
    const heightAt = (x: number, z: number) => field.getHeight(x, z)
    s.eye.setFromMatrixPosition(camera.matrixWorld)
    holder.getWorldPosition(s.at).y += 0.04
    camera.getWorldDirection(s.ahead)
    const inHeadset = gl.xr.isPresenting
    const [pointer] = world.cursors
    const watched = inHeadset
      ? s.ahead.angleTo(s.at.sub(s.eye)) < WATCHES_WITHIN
      : pointer.w > 0 && Math.hypot(pointer.x - elder.x, pointer.y - elder.z) < POINTS_WITHIN
    table.worldToLocal(s.eye)
    elder.update(delta, {
      stage: story.stage, since: story.since, hands: world.fingers, watched, eye: { x: s.eye.x, z: s.eye.z },
      heightAt, raisedAt: (x, z) => field.getOffset(x, z), isWater: (x, z) => world.isWater(x, z),
    })

    const { isElderFrozen } = story
    // Up out of the deep, and low in the water once it is thawed.
    const rises = story.stage === 'floe' ? Math.max(0, 1 - story.since / 2.6) ** 2 * TALL * 1.6 : 0
    const sinks = elder.swimming ? TALL * ((isElderFrozen ? 0.16 : 0.24) + 0.02 * Math.sin(s.time * 1.7)) : 0
    const ground = heightAt(elder.x, elder.z) - sinks - rises
    s.y = s.y === null || rises > 0 ? ground : s.y + (ground - s.y) * (1 - Math.exp(-delta * (elder.swimming ? 2.5 : 10)))
    holder.position.set(elder.x, s.y, elder.z)
    holder.rotation.set(0, 0, 0)
    if (story.stage === 'floe') holder.rotation.set(Math.sin(s.time * 1.3) * 0.07, 0, Math.cos(s.time * 1.1) * 0.07)
    shadow.visible = !elder.swimming
    s.up.set(heightAt(elder.x - 3, elder.z) - heightAt(elder.x + 3, elder.z), 6, heightAt(elder.x, elder.z - 3) - heightAt(elder.x, elder.z + 3)).normalize()
    shadow.quaternion.setFromUnitVectors(UP, s.up)
    auk.object.rotation.y = elder.heading

    if (isElderFrozen && world.elderRubbed > 0 && Math.random() < delta * 5) burst(0.08)
    if (s.wasFrozen && !isElderFrozen) burst(0.7)
    s.wasFrozen = isElderFrozen
    ice.visible = isElderFrozen
    ice.material.uniforms.uThaw.value = story.elderThaw
    ice.material.uniforms.uTime.value = s.time

    const wanted = poseForGrumble(elder.grumble, isElderFrozen ? 0 : s.time)
    if (isElderFrozen) wanted.lid = 1 - 0.6 * THREE.MathUtils.smoothstep(story.elderThaw, 0.35, 0.6)
    // Its left is +x, and leaning that way is a turn the other way.
    if (elder.grumble === 'leaning') {
      wanted.roll *= -elder.leansTo
      wanted.headTilt *= -elder.leansTo
      wanted.headTurn *= elder.leansTo
    }
    const across = Math.atan2(s.eye.x - elder.x, s.eye.z - elder.z) - elder.heading
    const turn = Math.atan2(Math.sin(across), Math.cos(across))
    // It looks round over whichever shoulder is nearer you.
    if ((elder.grumble === 'sulking' || elder.grumble === 'freezing') && turn < 0) wanted.headTurn *= -1
    if (elder.grumble === 'caught') wanted.headTurn *= turn > 0 ? -1 : 1
    if (elder.grumble === 'softened') wanted.headTurn += clamp(turn, 0.7) * 0.5
    if (elder.swimming) wanted.hop = 0
    easeInto(s.pose, wanted, delta * (elder.grumble === 'caught' ? 1.6 : 0.6))
    auk.setPose(s.pose)
    // The body keeps its back to you; the eyes give it away.
    auk.lookEyes(clamp(turn - s.pose.headTurn, 1), clamp(0.5 + s.pose.headNod, 1))
    auk.setBeard(story.isHome ? 1 - THREE.MathUtils.smoothstep(story.spring, 0.15, 0.75) : 1)
    auk.skin.uniforms.uCold.value = world.cold
  })

  const burst = (size: number) =>
    world.power.bursts.push({ at: holder.localToWorld(new THREE.Vector3(0, TALL * 0.6, 0)), normal: UP, size })

  return <primitive object={holder} />
}
