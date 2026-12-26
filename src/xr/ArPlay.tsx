import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { readHands } from '../hands/readHands'
import { Lowering } from '../hands/lowering'
import { SIZE } from '../mountain/mountainMap'
import { handleAt } from '../room/Handles'
import { stoneAt } from '../room/Stones'
import { StonePress } from '../room/stonePress'
import { createMountainSurface } from '../snow/mountainSurface'
import type { World } from '../world'
import { Carry, settleHeight, type Standing } from './carry'
import { insideOutline, landingSpot, mountainWidth } from './placement'
import { Whereabouts } from './whereabouts'
import { defaultWalls, STORM_HAND, THROW_HAND, type Surface } from '../room/roomPower'
import { findSurfaces } from './roomSurfaces'

/** Seconds to look for a table before guessing where one is. Finding one takes 2 to 3. */
const TABLE_WAIT = 2.5
const USUAL_TABLE = 0.74
/** Metres ahead to put the mountain when no table is found. */
const AHEAD = 0.95

interface Table {
  readonly y: number
  readonly centre: THREE.Vector3
  readonly width: number
  holds(x: number, z: number): boolean
}

interface Props {
  readonly world: World
  /** Holds the mountain; this moves it about the room. */
  readonly place: React.RefObject<THREE.Group | null>
}

/** Every level surface at table height that the headset knows of. */
function findTables(frame: XRFrame, space: XRReferenceSpace, eyeY: number): Table[] {
  const tables: Table[] = []
  frame.detectedPlanes?.forEach((plane) => {
    if (plane.orientation !== 'horizontal' || plane.polygon.length < 3) return
    const pose = frame.getPose(plane.planeSpace, space)
    if (!pose) return
    const { y } = pose.transform.position
    // Not the floor, not a shelf overhead.
    if (y < 0.3 || y > eyeY - 0.15) return
    const toRoom = new THREE.Matrix4().fromArray(pose.transform.matrix)
    const toPlane = toRoom.clone().invert()
    const centre = new THREE.Vector3()
    for (const corner of plane.polygon) centre.add(new THREE.Vector3(corner.x, 0, corner.z))
    centre.divideScalar(plane.polygon.length).applyMatrix4(toRoom)
    tables.push({
      y,
      centre,
      width: mountainWidth(plane.polygon),
      holds: (x, z) => {
        const local = new THREE.Vector3(x, y, z).applyMatrix4(toPlane)
        return insideOutline(plane.polygon, local.x, local.z)
      },
    })
  })
  return tables
}

/** Runs the headset session: sets the mountain down, then lets both hands carry and shape it. */
export function ArPlay({ world, place }: Props) {
  const { gl, camera } = useThree()
  const { hands, stats } = world
  const v = useMemo(() => ({
    eye: new THREE.Vector3(), sweep: new THREE.Vector3(), look: new THREE.Vector3(), local: new THREE.Vector3(), inverse: new THREE.Matrix4(),
  }), [])
  const state = useRef({
    /** Seconds spent looking for a table; null once the mountain is down. */
    looking: 0 as number | null,
    anchor: null as XRAnchor | null,
    /** Goes up whenever the mountain moves, so a late anchor for an old place is dropped. */
    placement: 0,
    carry: new Carry(),
    carriers: [false, false],
    walls: [] as Surface[],
    mountain: null as Surface | null,
    /** Where the storm hand was, to feel it sweep. */
    lowering: new Lowering(),
    swept: null as THREE.Vector3 | null,
    presses: [new StonePress(), new StonePress()],
    whereabouts: new Whereabouts(),
    /** True once set down; from then on it stays in sight even while finding a new place. */
    isDown: false,
    /** Metres across, once you have chosen it by hand. */
    size: null as number | null,
    surfaces: { list: [] as Surface[], age: Infinity },
  })

  useEffect(() => {
    stats.reset()
    // The story begins when you arrive, whatever the page has shown before.
    world.startAgain()
    world.log.begin()
    const live = state.current
    return () => {
      live.placement += 1
      live.anchor?.delete()
      live.anchor = null
      world.handleGlow.fill(0)
      world.power.clear()
      world.storm.calm()
      for (const stroke of world.strokes) stroke.end()
      for (const cursor of world.cursors) cursor.w = 0
    }
  }, [stats, world])

  useFrame((_, delta, frame?: XRFrame) => {
    const space = gl.xr.getReferenceSpace()
    const group = place.current
    if (!frame || !space || !group) return
    stats.add(delta)
    world.log.frame(delta, () => `spires ${world.power.spires.length} frosts ${world.power.frosts.length} storm ${world.storm.strength.toFixed(1)} planes ${frame.detectedPlanes?.size ?? 0}`)
    readHands(frame, space, hands)
    const step = Math.min(delta, 0.05)
    world.power.update(step)
    const s = state.current
    // Walls and tables hardly move; asking once a second is plenty.
    s.surfaces.age += step
    const surfaces = () => {
      if (s.surfaces.age > 1) s.surfaces = { list: findSurfaces(frame, space, s.walls), age: 0 }
      return s.surfaces.list
    }

    // The left hand raised above the eyes calls the storm; sweeping it turns the wind.
    const caller = hands[STORM_HAND]
    v.sweep.set(0, 0, 0)
    if (caller.tracked && s.swept && step > 0) v.sweep.subVectors(caller.point, s.swept).divideScalar(step).clampLength(0, 3)
    s.swept = caller.tracked ? (s.swept ?? new THREE.Vector3()).copy(caller.point) : null
    v.eye.setFromMatrixPosition(camera.matrixWorld)
    // Blowing drives the falling snow along with it.
    if (world.power.isHolding(STORM_HAND)) v.sweep.addScaledVector(caller.direction, 3)
    const { storm } = world
    const canCall = s.looking === null && caller.tracked && !s.carriers[STORM_HAND]
    const reaching = canCall && caller.tip.y > v.eye.y + 0.08
    // A pinch already blowing wind stays wind.
    const grips = caller.pinching && !world.power.isHolding(STORM_HAND)
    if (storm.sky.update(step, v.eye, canCall ? caller.tip : null, reaching, grips)) {
      storm.breakSky()
      world.cues.push('sky-break')
      const source = [...frame.session.inputSources].find((input) => input.handedness === 'left')
      source?.gamepad?.hapticActuators?.[0]?.pulse(0.8, 220)
    }
    storm.update(step, reaching || storm.sky.isHeld || world.story.callsStorm, v.sweep)

    // Let drop below the table, the same hand calls ice up from the floor.
    const low = Math.min(group.position.y - 0.02, v.eye.y - 0.4)
    if (s.lowering.update(step, s.looking === null && caller.tracked ? caller.point.y : null, low) && s.looking === null) {
      world.power.callIce(v.eye, step, surfaces(), group.position, (group.scale.x * SIZE) / 2)
    }

    const unpin = () => {
      s.placement += 1
      s.anchor?.delete()
      s.anchor = null
    }
    /** Pins the mountain to the real room, so it stays put as the headset's tracking improves. */
    const pin = () => {
      const wanted = s.placement
      frame.createAnchor?.(new XRRigidTransform(group.position, group.quaternion), space)
        ?.then((anchor) => {
          if (state.current.placement === wanted) state.current.anchor = anchor
          else anchor.delete()
        })
        .catch(() => { /* It simply keeps its place in the room's own space. */ })
    }

    const mountain = (s.mountain ??= createMountainSurface(world, group))
    const lookAgain = (why: string) => {
      world.log.note(why)
      unpin()
      s.looking = 0
      for (const stroke of world.strokes) stroke.end()
      for (const cursor of world.cursors) cursor.w = 0
    }
    group.visible = s.isDown
    if (s.looking !== null) {
      s.looking += Math.min(delta, 0.05)
      v.eye.setFromMatrixPosition(camera.matrixWorld)
      camera.getWorldDirection(v.look).setY(0).normalize()
      // The table nearest to just in front of you.
      const spot = v.eye.clone().addScaledVector(v.look, AHEAD)
      const away = (table: Table) => (table.holds(spot.x, spot.z) ? 0 : Math.hypot(table.centre.x - spot.x, table.centre.z - spot.z))
      const table = findTables(frame, space, v.eye.y).filter((found) => away(found) < 1.6).sort((a, b) => away(a) - away(b))[0]
      if (!table && s.looking < TABLE_WAIT) return
      s.looking = null
      s.isDown = group.visible = true
      s.surfaces.age = Infinity
      s.whereabouts.forget()
      s.walls = defaultWalls(v.eye, v.look)
      const at = table ? landingSpot(table, spot, (s.size ?? table.width) * 0.42) : spot
      if (table) group.position.set(at.x, table.y, at.z)
      else group.position.copy(spot).setY(Math.min(USUAL_TABLE, v.eye.y - 0.35))
      // The sea faces you.
      group.rotation.set(0, Math.atan2(v.eye.x - group.position.x, v.eye.z - group.position.z), 0)
      group.scale.setScalar((s.size ?? table?.width ?? 0.85) / SIZE)
      world.log.note(`placed ${table ? 'on a table' : 'by guess'} at ${group.position.toArray().map((n) => n.toFixed(2))}, eye ${v.eye.toArray().map((n) => n.toFixed(2))}`)
      pin()
      return
    }

    if (s.anchor) {
      const pose = frame.getPose(s.anchor.anchorSpace, space)
      if (pose) {
        const { position, orientation } = pose.transform
        group.position.set(position.x, position.y, position.z)
        group.quaternion.set(orientation.x, orientation.y, orientation.z, orientation.w)
      }
    }
    if (s.carriers.some(Boolean)) s.whereabouts.forget()
    else if (s.whereabouts.isLost(step, group.position, group.position.distanceTo(v.eye))) {
      lookAgain(`lost: it was at ${group.position.toArray().map((n) => n.toFixed(2))}, eye ${v.eye.toArray().map((n) => n.toFixed(2))}`)
      return
    }
    group.updateMatrixWorld()
    v.inverse.copy(group.matrixWorld).invert()

    // ─── Carrying: a pinch on a ring holds until it opens, however far it goes ───
    world.handleGlow.fill(0)
    let changed = false
    hands.forEach((hand, i) => {
      const { x, y, z } = v.local.copy(hand.point).applyMatrix4(v.inverse)
      const ring = hand.tracked ? handleAt(x, y, z, group.scale.x) : -1
      const holds = hand.tracked && hand.pinching && (s.carriers[i] || (hand.pinched && ring >= 0))
      if (holds !== s.carriers[i]) changed = true
      s.carriers[i] = holds
      if (ring >= 0) world.handleGlow[ring] = Math.max(world.handleGlow[ring], holds ? 2 : 1)
    })
    const holding = hands.filter((_hand, i) => s.carriers[i]).map((hand) => hand.point)
    if (changed) {
      if (holding.length > 0) {
        unpin()
        group.rotation.setFromQuaternion(group.quaternion, 'YXZ')
        const from: Standing = { x: group.position.x, y: group.position.y, z: group.position.z, yaw: group.rotation.y, size: group.scale.x * SIZE }
        s.carry.begin(from, holding)
      } else {
        world.log.note(`carried to ${group.position.toArray().map((n) => n.toFixed(2))}`)
        s.whereabouts.forget()
        pin()
      }
    }
    if (holding.length > 0) {
      const { x, y, z, yaw, size } = s.carry.move(holding)
      v.eye.setFromMatrixPosition(camera.matrixWorld)
      const under = findTables(frame, space, v.eye.y).filter((table) => table.holds(x, z)).map((table) => table.y)
      group.position.set(x, settleHeight(y, under), z)
      group.rotation.set(0, yaw, 0, 'YXZ')
      group.scale.setScalar(size / SIZE)
      if (holding.length === 2) s.size = size
    }

    const [left, right] = s.presses
    const most = left.progress >= right.progress ? left : right
    world.pressing = { stone: most.stone, progress: most.progress }

    hands.forEach((hand, i) => {
      const stroke = world.strokes[i]
      const cursor = world.cursors[i]
      if (!hand.tracked || s.carriers[i]) {
        stroke.end()
        if (i === THROW_HAND) world.power.end()
        else world.power.stopBlowing()
        cursor.w = 0
        s.presses[i].update(step, null)
        return
      }
      v.local.copy(hand.tip).applyMatrix4(v.inverse)
      const stone = holding.length > 0 ? null : stoneAt(v.local.x, v.local.y, v.local.z)
      // A hand at work, or falling past, is not pressing a stone.
      const isBusy = stroke.shape !== null || world.power.isHolding(i) || hand.pinching
      const pressed = s.presses[i].update(step, isBusy ? null : stone)
      if (pressed !== null) world.cues.push('stone')
      if (pressed === 'colder') world.colder()
      if (pressed === 'again') world.startAgain()
      if (pressed === 'here') lookAgain('Hingað pressed')
      if (s.looking !== null) return

      const { x, y, z } = v.local.copy(hand.point).applyMatrix4(v.inverse)
      const grip = world.gripAt(x, y, z)
      if (hand.pinched && grip === 'near') {
        stroke.begin(x, z, y)
        const source = [...frame.session.inputSources].find((input) => input.handedness === (i === 0 ? 'left' : 'right'))
        source?.gamepad?.hapticActuators?.[0]?.pulse(0.5, 60)
      } else if (hand.pinching) stroke.move(x, z, y)
      else stroke.end()

      // Away from the mountain the hands have powers of their own.
      const starts = hand.pinched && grip !== 'near' && stone === null && !(i === STORM_HAND && world.storm.sky.isHeld)
      if (i === THROW_HAND) {
        if (starts) world.power.begin(hand.point, [mountain, ...surfaces()])
        else if (hand.pinching) world.power.move(hand.point, delta)
        else world.power.end()
      } else if (starts) world.power.startBlowing([mountain, ...surfaces()])
      else if (hand.pinching) world.power.blow(hand.point, hand.direction, delta)
      else world.power.stopBlowing()
      const strength = world.power.isHolding(i) ? 0 : stroke.shape !== null ? 2 : grip === 'near' ? 1 : grip === 'far' ? 0.4 : 0
      // The ring closes in with the fingers, so you can see a pinch about to take hold.
      cursor.set(x, z, 5.5 - 3 * hand.closeness, strength)
    })
  })
  return null
}
