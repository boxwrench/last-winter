import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { easeInto, poseFor } from './mood'
import { JOINS } from '../story/way'
import type { World } from '../world'
import { createIceBlock } from './createIceBlock'
import { createAuk } from './createAuk'

/** Mountain units tall: about 7 cm on a table. */
const TALL = 9
const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value))

/** The small brave auk, at home on the snow. It rides whatever you raise under it, and watches you. */
export function AukOnMountain({ world }: { readonly world: World }) {
  const camera = useThree((state) => state.camera)
  const { holder, auk, shadow, ice } = useMemo(() => {
    const auk = createAuk()
    auk.object.scale.setScalar(TALL)
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(3, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#1d4560', transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
    )
    const holder = new THREE.Group()
    const ice = createIceBlock()
    ice.scale.setScalar(TALL * 1.08)
    holder.add(auk.object, shadow, ice)
    return { holder, auk, shadow, ice }
  }, [])
  useEffect(() => () => auk.dispose(), [auk])
  const s = useMemo(() => ({
    pose: poseFor('curious', 0), time: 0, y: null as number | null,
    speed: [0, 0], was: [null, null] as (THREE.Vector3 | null)[], hand: new THREE.Vector3(), tip: new THREE.Vector3(), mouse: null as THREE.Vector2 | null, eye: new THREE.Vector3(), up: new THREE.Vector3(),
    level: new THREE.Vector3(0, 1, 0),
  }), [])

  useFrame((_, frameDelta) => {
    const delta = Math.min(frameDelta, 0.05)
    const { mind, field, story } = world
    let rubbed = 0
    const table = holder.parent
    // Waits until the mountain has been set down.
    if (!table?.visible || delta <= 0) return
    s.time += delta
    const heightAt = (x: number, z: number) => field.getHeight(x, z)
    const hands = world.fingers
    hands.length = 0
    world.hands.forEach((hand, i) => {
      if (!hand.tracked) {
        s.was[i] = null
        s.speed[i] = 0
        return
      }
      const { x, y, z } = table.worldToLocal(s.hand.copy(hand.point))
      const speed = s.was[i] ? s.was[i].distanceTo(s.hand) / delta : 0
      // Smoothed for the bird, so a jitter in the tracking does not frighten it.
      s.speed[i] += (speed - s.speed[i]) * (1 - Math.exp(-delta * 18))
      s.was[i] = (s.was[i] ?? new THREE.Vector3()).copy(s.hand)
      hands.push({ x, y, z, speed: s.speed[i], busy: hand.pinching })
      const tip = table.worldToLocal(s.tip.copy(hand.tip))
      const away = Math.min(...[s.hand, tip].map((spot) => Math.hypot(spot.x - mind.x, spot.y - (s.y ?? 0) - TALL * 0.55, spot.z - mind.z)))
      if (away < TALL * 1.15) rubbed += Math.min(speed * delta, 2.5)
      const { elder } = world
      const fromElder = Math.min(...[s.hand, tip].map((spot) => Math.hypot(spot.x - elder.x, spot.y - heightAt(elder.x, elder.z) - TALL * 0.5, spot.z - elder.z)))
      if (fromElder < TALL * 1.3) world.elderRubbed += Math.min(speed * delta, 2.5)
    })
    // On a screen, the mouse on the snow stands in for a hand.
    if (hands.length === 0 && world.cursors[0].w > 0) {
      const { x, y: z } = world.cursors[0]
      hands.push({ x, y: heightAt(x, z) + 5, z, speed: 0, busy: world.cursors[0].w === 2 || world.isPainting })
      if (s.mouse && Math.hypot(x - mind.x, z - mind.z) < TALL * 1.3) rubbed += Math.min(Math.hypot(x - s.mouse.x, z - s.mouse.y), 2.5)
      if (s.mouse && Math.hypot(x - world.elder.x, z - world.elder.z) < TALL * 1.4) world.elderRubbed += Math.min(Math.hypot(x - s.mouse.x, z - s.mouse.y), 2.5)
      s.mouse = (s.mouse ?? new THREE.Vector2()).set(x, z)
    }
    const wasFrozen = story.isFrozen
    world.tell(delta, rubbed)
    if ((wasFrozen && !story.isFrozen) || (story.isFrozen && rubbed > 0 && Math.random() < delta * 5)) {
      const at = holder.localToWorld(new THREE.Vector3(0, TALL * 0.6, 0))
      world.power.bursts.push({ at, normal: s.level, size: story.isFrozen ? 0.08 : 0.6 })
    }
    ice.visible = story.isFrozen
    ice.material.uniforms.uThaw.value = story.thaw
    ice.material.uniforms.uTime.value = s.time
    if (!story.isFrozen) {
      const { hops } = mind
      mind.update(delta, {
        hands, storm: world.storm.strength, cold: world.cold, heightAt, leg: story.leg, swims: story.isHome && story.spring > 0.35, joins: JOINS[story.stage] ?? null,
        isWater: (x, z) => world.isWater(x, z), isDeep: (x, z) => world.isDeep(x, z),
      })
      if (mind.hops !== hops) world.power.bursts.push({ at: holder.localToWorld(new THREE.Vector3(0, TALL * 0.4, 0)), normal: s.level, size: 0.5 })
    }

    // Afloat, it sits as low in the water as a real auk.
    const ground = heightAt(mind.x, mind.z) - (mind.swimming ? TALL * (0.26 + 0.02 * Math.sin(s.time * 2.2)) : 0)
    shadow.visible = !mind.swimming
    s.y = s.y === null ? ground : s.y + (ground - s.y) * (1 - Math.exp(-delta * (mind.swimming ? 2.5 : 14)))
    holder.position.set(mind.x, s.y, mind.z)
    s.up.set(heightAt(mind.x - 2, mind.z) - heightAt(mind.x + 2, mind.z), 4, heightAt(mind.x, mind.z - 2) - heightAt(mind.x, mind.z + 2)).normalize()
    shadow.quaternion.setFromUnitVectors(s.level, s.up)
    auk.object.rotation.y = mind.heading

    // Held still in the ice, eyes shut, until enough has been rubbed away to see you.
    const wakes = THREE.MathUtils.smoothstep(story.thaw, 0.35, 0.6)
    const mood = story.isFrozen ? 'cold' : story.stage === 'waking' ? (story.since < 1.4 ? 'scared' : 'joyful') : mind.mood
    const wanted = poseFor(mood, story.isFrozen ? 0 : s.time)
    if (story.isFrozen) wanted.lid = Math.max(1 - wakes * 0.85, poseFor('curious', s.time).lid)
    // Its eyes find yours; the head follows as far as a neck can.
    table.worldToLocal(s.eye.setFromMatrixPosition(camera.matrixWorld)).sub(holder.position)
    s.eye.y -= TALL * 0.7
    const across = Math.atan2(s.eye.x, s.eye.z) - mind.heading
    const turn = Math.atan2(Math.sin(across), Math.cos(across))
    const lift = Math.atan2(s.eye.y, Math.hypot(s.eye.x, s.eye.z))
    if (mood !== 'stuck') wanted.headTurn += clamp(turn, 0.9) * 0.7 * wakes
    if (mood !== 'cold') wanted.headNod -= clamp(lift, 0.8) * 0.55
    if (mind.swimming) {
      wanted.hop = 0
      wanted.lean += 0.12
      wanted.roll += Math.sin(s.time * 1.9) * 0.05
    }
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
