import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { STORM_HAND } from '../room/roomPower'
import type { World } from '../world'
import { levels } from './mix'
import type { Sounds } from './Sounds'

const AWAKE_TUNE = 38
/** An old bird speaks low. */
const OLD_VOICE = 0.52

/** Listens to the world and gives it a voice. */
export function Soundscape({ world, sounds, place }: {
  readonly world: World
  readonly sounds: Sounds
  readonly place: React.RefObject<THREE.Group | null>
}) {
  const camera = useThree((state) => state.camera)
  const gl = useThree((state) => state.gl)
  const s = useRef({ mood: world.mind.mood, frozen: true, raising: [false, false], thaw: 0, rub: 0, tune: 0, chirp: 5, stage: world.story.stage, line: '', calls: 0, hidden: false, elderFrozen: true, elderThaw: 0, grumble: world.elder.grumble, mutter: 6 })
  const v = useMemo(() => ({ eye: new THREE.Vector3(), ahead: new THREE.Vector3(), up: new THREE.Vector3(), at: new THREE.Vector3() }), [])

  useEffect(() => {
    window.__winterSounds = sounds
    const wake = () => sounds.wake()
    const seen = () => (document.hidden ? sounds.sleep() : sounds.wake())
    window.addEventListener('pointerdown', wake)
    document.addEventListener('visibilitychange', seen)
    return () => {
      window.removeEventListener('pointerdown', wake)
      document.removeEventListener('visibilitychange', seen)
      sounds.hush()
      sounds.sleep()
    }
  }, [sounds])

  useFrame((_, frameDelta) => {
    const delta = Math.min(frameDelta, 0.05)
    const now = s.current
    const { story, mind, power, storm } = world
    // Taking the headset off quietens it.
    const hidden = gl.xr.getSession()?.visibilityState === 'hidden'
    if (hidden !== now.hidden) {
      now.hidden = hidden
      if (hidden) sounds.sleep()
      else sounds.wake()
    }

    v.eye.setFromMatrixPosition(camera.matrixWorld)
    camera.getWorldDirection(v.ahead)
    v.up.setFromMatrixColumn(camera.matrixWorld, 1).normalize()
    sounds.listen(v.eye, v.ahead, v.up)

    const onMountain = (x: number, z: number) => {
      v.at.set(x, world.field.getHeight(x, z) + 4, z)
      return place.current ? place.current.localToWorld(v.at) : v.at
    }
    for (const { name, at } of power.cues) sounds.play(name, at)
    power.cues.length = 0
    for (const name of world.cues) sounds.play(name)
    world.cues.length = 0

    world.strokes.forEach((stroke, i) => {
      const raising = stroke.shape !== null
      if (raising && !now.raising[i]) sounds.play('snow', onMountain(stroke.shape!.x, stroke.shape!.z))
      now.raising[i] = raising
    })

    // The rubbing is heard while the ice is wearing away.
    const worn = (story.thaw + story.elderThaw - now.thaw) / Math.max(delta, 0.001)
    now.thaw = story.thaw + story.elderThaw
    now.rub += ((worn > 0.02 ? 1 : 0) - now.rub) * (1 - Math.exp(-delta * 12))

    now.tune = Math.max(0, now.tune - delta)
    if (now.frozen && !story.isFrozen) {
      sounds.play('shatter', onMountain(mind.x, mind.z))
      sounds.play('music-awake')
      now.tune = AWAKE_TUNE
      now.chirp = 2
    }
    now.frozen = story.isFrozen

    const line = world.isWaiting ? '' : (story.line?.id ?? '')
    if (line !== now.line) {
      if (line === '') now.line = line
      else if (sounds.say(line)) now.line = line
    }
    story.speaking = sounds.isSpeaking
    if (story.stage !== now.stage) {
      if (story.stage === 'home' || story.stage === 'both') {
        sounds.play('music-awake')
        now.tune = AWAKE_TUNE
      }
      now.calls = story.stage === 'after' || story.stage === 'count' ? 3 : 0
      now.stage = story.stage
    }
    // Somewhere out past the bay, another small voice.
    if (now.calls > 0 && story.since > (4 - now.calls) * 2.6) {
      now.calls -= 1
      v.at.set(-60, 10, 230)
      sounds.play('chirp-curious', place.current?.localToWorld(v.at) ?? v.at)
    }

    if (story.chapter === 2) {
      const { elder } = world
      if (now.elderFrozen && !story.isElderFrozen) {
        sounds.play('shatter', onMountain(elder.x, elder.z))
        now.mutter = 1.6
      }
      now.mutter -= delta
      const changed = elder.grumble !== now.grumble
      if (changed && elder.grumble === 'caught') sounds.play('chirp-scared', onMountain(elder.x, elder.z), OLD_VOICE)
      else if (!story.isElderFrozen && now.mutter <= 0 && elder.grumble !== 'leaning') {
        sounds.play(elder.grumble === 'afloat' ? 'chirp-happy' : 'chirp-curious', onMountain(elder.x, elder.z), OLD_VOICE)
        now.mutter = 7 + Math.random() * 8
      }
      now.grumble = elder.grumble
    }
    now.elderFrozen = story.isElderFrozen || story.chapter === 1

    if (!story.isFrozen) {
      now.chirp -= delta
      const changed = mind.mood !== now.mood
      if (changed && mind.mood === 'scared') sounds.play('chirp-scared', onMountain(mind.x, mind.z))
      else if (changed && mind.mood === 'joyful') sounds.play('chirp-happy', onMountain(mind.x, mind.z))
      else if ((changed && mind.mood === 'stuck') || now.chirp <= 0) {
        const joyful = mind.mood === 'joyful' || story.stage === 'waking'
        if (mind.mood !== 'cold') sounds.play(joyful ? 'chirp-happy' : 'chirp-curious', onMountain(mind.x, mind.z))
        now.chirp = joyful ? 3 + Math.random() * 2 : 9 + Math.random() * 9
      }
    }
    now.mood = mind.mood

    sounds.setLevels(levels({
      cold: world.cold, storm: storm.strength, blowing: Math.max(power.charge[STORM_HAND], story.stage === 'sulk' ? 0.6 * (1 - world.elder.cover) : 0), pulling: storm.sky.touch * (0.25 + 0.75 * storm.sky.pull), rubbing: now.rub, frozen: story.isFrozen || story.isElderFrozen || now.rub > 0.05,
      awake: Math.min(1, now.tune / 3),
    }))
  })
  return null
}
