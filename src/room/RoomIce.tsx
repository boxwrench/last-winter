import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { SUN } from '../snow/gpu'
import type { World } from '../world'
import { STORM_HAND, THROW_HAND, FROST_STAYS, MAX_FROSTS, MAX_SPIRES, MELTS_IN } from './roomPower'

const CRYSTALS = 4
const SPECKS = 900
const UP = new THREE.Vector3(0, 1, 0)
const FORWARD = new THREE.Vector3(0, 0, 1)
/** A steady number from 0 to 1 for each crystal, so it never changes shape as it grows. */
const chance = (seed: number, n: number) => (Math.abs(Math.sin(seed * 917.3 + n * 78.233)) * 43758.5453) % 1

export function createCrystals(count: number, curls = false): THREE.InstancedMesh {
  // Six-sided, like real ice. Enough rings along it to bend into a curl.
  const profile = Array.from({ length: 23 }, (_, i) => {
    const up = i / 22
    return new THREE.Vector2(up === 1 ? 0 : 0.5 * (1 - up) ** 0.55 * (1 - 0.12 * Math.sin(up * 9)), up)
  })
  const mesh = new THREE.InstancedMesh(new THREE.LatheGeometry(profile, 6), new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    defines: curls ? { CURLS: '' } : {},
    uniforms: { uSun: { value: SUN } },
    vertexShader: `
      varying vec3 vRoom; varying float vUp; varying vec2 vWrap; varying float vTall;
      void main() {
        vec3 side = instanceMatrix[0].xyz; vec3 up = instanceMatrix[1].xyz; vec3 deep = instanceMatrix[2].xyz;
        float tall = length(up);
        vUp = position.y; vWrap = uv; vTall = tall;
        vec3 p = instanceMatrix[3].xyz + side * position.x + deep * position.z + up * position.y;
        #ifdef CURLS
        // The upper half winds over like a carved ship's prow, each one its own amount.
        float own = fract(sin(dot(instanceMatrix[3].xz, vec2(127.1, 311.7))) * 43758.5);
        float t = max(0.0, (position.y - 0.45) / 0.55);
        float most = own < 0.35 ? 0.25 : 1.6 + own * 2.6;
        float a = most * t * t;
        vec3 X = normalize(side); vec3 Y = up / max(tall, 1e-4);
        // The path bends more the farther it goes, so the tip draws in to a curl.
        vec3 path = vec3(0.0); float step_ = t / 12.0;
        for (int i = 0; i < 12; i++) {
          float b = most * pow((float(i) + 0.5) * step_, 2.0);
          path += (X * sin(b) + Y * cos(b)) * step_;
        }
        p = instanceMatrix[3].xyz + Y * min(position.y, 0.45) * tall + path * 0.55 * tall
          + (X * cos(a) - Y * sin(a)) * position.x * length(side) + deep * position.z;
        #endif
        vec4 room = modelMatrix * vec4(p, 1.0);
        vRoom = room.xyz;
        gl_Position = projectionMatrix * viewMatrix * room;
      }
    `,
    fragmentShader: `
      uniform vec3 uSun; varying vec3 vRoom; varying float vUp; varying vec2 vWrap; varying float vTall;
      void main() {
        vec3 N = normalize(cross(dFdx(vRoom), dFdy(vRoom)));
        vec3 V = normalize(cameraPosition - vRoom);
        if (dot(N, V) < 0.0) N = -N;
        float rim = pow(1.0 - dot(N, V), 2.0);
        float sun = max(0.0, dot(N, uSun));
        vec3 ice = mix(vec3(0.10, 0.36, 0.52), vec3(0.62, 0.86, 0.95), vUp * 0.6 + sun * 0.5);
        // Each face is carved: a cut border, and two strands woven up the middle.
        float across = fract(vWrap.x * 6.0) * 2.0 - 1.0;
        float soft = fwidth(across) + 0.02;
        float up = vUp * vTall;
        float seen = (1.0 - smoothstep(0.35, 0.9, soft)) * smoothstep(0.12, 0.25, vTall);
        float border = smoothstep(0.80 - soft, 0.80, abs(across)) * (1.0 - smoothstep(0.92, 0.92 + soft, abs(across)));
        float wave = sin(up * 30.0) * 0.42;
        float strands = min(abs(across - wave), abs(across + wave));
        float weave = 1.0 - smoothstep(0.10, 0.10 + soft, strands);
        float shade = (1.0 - smoothstep(0.10, 0.30, strands)) - weave;
        ice = mix(ice, vec3(0.04, 0.22, 0.36), max(shade, 0.0) * 0.6 * seen);
        ice = mix(ice, vec3(0.88, 0.98, 1.0), max(border * 0.8, weave * (1.0 - smoothstep(0.3, 0.6, vUp)) * 0.75) * seen);
        ice += rim * vec3(0.25, 0.4, 0.45) + pow(max(0.0, dot(N, normalize(uSun + V))), 40.0) * 0.8;
        gl_FragColor = vec4(ice, clamp(0.68 + rim * 0.3 + (1.0 - vUp) * 0.15 + border * 0.2, 0.0, 0.96));
        #include <colorspace_fragment>
      }
    `,
  }), count)
  mesh.renderOrder = 3
  return mesh
}

function createFrost(): THREE.InstancedMesh {
  const geometry = new THREE.PlaneGeometry(2, 2)
  geometry.setAttribute('aLife', new THREE.InstancedBufferAttribute(new Float32Array(MAX_FROSTS * 3), 3))
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aLife; // how far grown, how solid, seed
      varying vec2 vPlace; varying vec3 vLife;
      void main() {
        vPlace = position.xy; vLife = aLife;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vPlace; varying vec3 vLife;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 p = vPlace + (vec2(noise(vPlace * 3.0 + vLife.z * 40.0), noise(vPlace * 3.0 - vLife.z * 40.0)) - 0.5) * 0.12;
        p += (vec2(noise(vPlace * 11.0 + 7.0), noise(vPlace * 11.0 + 31.0)) - 0.5) * 0.045;
        float r = length(p);
        // Ferns: eleven stems, each with side fronds that shorten toward the tip.
        float sector = 6.2832 / 11.0;
        float turned = atan(p.y, p.x) / sector + vLife.z;
        float which = mod(floor(turned), 11.0);
        float a = (fract(turned) - 0.5) * sector;
        vec2 q = vec2(cos(a), sin(a)) * r;
        float tip = 0.42 + 0.55 * hash(vec2(which, vLife.z * 91.0));
        float side = abs(q.y);
        float along = q.x - side * 0.62;
        float room = max(0.0, 0.42 * (1.0 - along / tip) * smoothstep(0.0, 0.2, along));
        float frond = abs(fract(along * 15.0) - 0.5) / 15.0;
        float twig = abs(fract((side - q.x * 0.25) * 34.0) - 0.5) / 34.0;
        float soft = fwidth(r) + 0.001;
        float lines = 1.0 - smoothstep(0.006, 0.006 + soft * 1.5, side - 0.006 * (1.0 - q.x));
        lines = max(lines, (1.0 - smoothstep(0.005, 0.005 + soft * 1.5, frond)) * step(side, room));
        lines = max(lines, (1.0 - smoothstep(0.002, 0.002 + soft, twig)) * step(side, room * 0.8) * 0.55);
        // Broken and thinning outward, like frost on a window.
        lines *= step(q.x, tip) * (1.0 - 0.6 * r) * smoothstep(0.2, 0.55, noise(vPlace * 16.0 + vLife.z * 9.0) + 0.25);
        float rime = (1.0 - smoothstep(0.1, 0.8, r + (noise(vPlace * 9.0) - 0.5) * 0.5)) * (0.4 + 0.4 * noise(vPlace * 40.0));
        float grown = 1.0 - smoothstep(vLife.x - 0.12, vLife.x, r);
        float a_ = max(lines * 0.92, rime) * grown * vLife.y;
        if (a_ < 0.01) discard;
        gl_FragColor = vec4(mix(vec3(0.62, 0.84, 0.95), vec3(0.94, 0.99, 1.0), lines), a_);
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
  }), MAX_FROSTS)
  mesh.renderOrder = 2
  return mesh
}

function createSpecks(): THREE.Points {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPECKS * 3), 3))
  geometry.setAttribute('aLife', new THREE.BufferAttribute(new Float32Array(SPECKS), 1))
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aLife; varying float vLife;
      void main() {
        vLife = aLife;
        vec4 view = viewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = aLife <= 0.0 ? 0.0 : clamp(projectionMatrix[1][1] * 9.0 * (0.4 + aLife) / max(0.1, -view.z), 2.0, 34.0);
      }
    `,
    fragmentShader: `
      varying float vLife;
      void main() {
        float a = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5)) * min(1.0, vLife * 2.0);
        if (vLife <= 0.0 || a < 0.01) discard;
        gl_FragColor = vec4(0.82, 0.96, 1.0, a);
      }
    `,
  }))
  points.renderOrder = 11
  return points
}

/** Draws the ice, frost and flying snow that the hands leave about the real room. */
export function RoomIce({ world }: { readonly world: World }) {
  const { power } = world
  const parts = useMemo(() => {
    const made = { crystals: createCrystals(MAX_SPIRES * CRYSTALS, true), frost: createFrost(), specks: createSpecks() }
    for (const part of Object.values(made)) part.frustumCulled = false
    made.crystals.count = made.frost.count = 0
    return made
  }, [])
  const s = useMemo(() => ({
    next: 0,
    velocity: Array.from({ length: SPECKS }, () => new THREE.Vector3()),
    /** Which hand a speck is being drawn into, or -1. */
    into: new Int8Array(SPECKS).fill(-1),
    at: new THREE.Vector3(), aim: new THREE.Vector3(), size: new THREE.Vector3(), way: new THREE.Vector3(),
    stand: new THREE.Quaternion(), lean: new THREE.Quaternion(), tilt: new THREE.Euler(), matrix: new THREE.Matrix4(),
  }), [])

  useFrame((_, frameDelta) => {
    const delta = Math.min(frameDelta, 0.05)
    const { crystals, frost, specks } = parts
    let n = 0
    for (const { at, normal, seed, height } of power.spires) {
      s.stand.setFromUnitVectors(UP, normal)
      for (let c = 0; c < CRYSTALS; c += 1) {
        // One tall crystal, the rest leaning out round its foot.
        const turn = (c + chance(seed, c)) * 2.094
        const out = c === 0 ? 0 : 0.05 + 0.05 * chance(seed, c + 9)
        const tall = height * (c === 0 ? 1 : 0.35 + 0.4 * chance(seed, c + 20))
        const wide = Math.min(0.13, 0.035 + height * 0.13) * (c === 0 ? 1.15 : 0.8)
        s.at.set(Math.cos(turn) * out, -0.01, Math.sin(turn) * out).multiplyScalar(Math.min(1, 0.4 + height * 1.5)).applyQuaternion(s.stand).add(at)
        const lean = c === 0 ? 0.06 : 0.28 + 0.2 * chance(seed, c + 30)
        s.lean.setFromEuler(s.tilt.set(Math.sin(turn) * lean, turn, -Math.cos(turn) * lean)).premultiply(s.stand)
        crystals.setMatrixAt(n, s.matrix.compose(s.at, s.lean, s.size.set(wide, Math.max(0.001, tall), wide)))
        n += 1
      }
    }
    crystals.count = n
    crystals.visible = n > 0
    crystals.instanceMatrix.needsUpdate = true

    const life = frost.geometry.getAttribute('aLife') as THREE.InstancedBufferAttribute
    power.frosts.forEach(({ at, normal, size, seed, age }, i) => {
      s.stand.setFromUnitVectors(FORWARD, normal)
      frost.setMatrixAt(i, s.matrix.compose(s.at.copy(at).addScaledVector(normal, 0.006), s.stand, s.size.setScalar(size)))
      life.setXYZ(i, 1.1 * (1 - Math.exp(-age * 2.4)) + 0.02, 1 - THREE.MathUtils.smoothstep(age, FROST_STAYS, FROST_STAYS + MELTS_IN), seed)
    })
    frost.count = power.frosts.length
    frost.visible = frost.count > 0
    frost.instanceMatrix.needsUpdate = life.needsUpdate = true

    // ─── Specks: drawn into a gathering hand, trailing a throw, bursting where it lands ───
    const place = specks.geometry.getAttribute('position') as THREE.BufferAttribute
    const left = specks.geometry.getAttribute('aLife') as THREE.BufferAttribute
    const add = (at: THREE.Vector3, velocity: THREE.Vector3, spread: number, into = -1) => {
      const i = s.next
      s.next = (i + 1) % SPECKS
      place.setXYZ(i, at.x, at.y, at.z)
      s.velocity[i].copy(velocity).add(s.way.randomDirection().multiplyScalar(spread * Math.random()))
      s.into[i] = into
      left.setX(i, 0.6 + 0.4 * Math.random())
    }
    for (const { at, normal, size = 1 } of power.bursts) for (let i = 0; i < 90 * size; i += 1) add(at, s.aim.copy(normal).multiplyScalar(0.7 * size), 1.3 * Math.sqrt(size))
    power.bursts.length = 0
    for (const { at, velocity } of power.bolts) for (let i = 0; i < 5; i += 1) add(at, s.aim.copy(velocity).multiplyScalar(0.12), 0.25)
    if (power.isHolding(THROW_HAND)) {
      const { point } = world.hands[THROW_HAND]
      for (let k = 0; k < 2; k += 1) add(s.at.randomDirection().multiplyScalar(0.14).add(point), s.aim.set(0, 0, 0), 0, THROW_HAND)
    }
    if (power.isHolding(STORM_HAND)) {
      const { point, direction } = world.hands[STORM_HAND]
      for (let k = 0; k < 9; k += 1) add(point, s.aim.copy(direction).multiplyScalar(2.5 + 5 * Math.random()), 1.3)
    }
    for (let i = 0; i < SPECKS; i += 1) {
      const now = left.getX(i)
      if (now <= 0) continue
      const v = s.velocity[i]
      s.at.fromBufferAttribute(place, i)
      if (s.into[i] >= 0) {
        // Spirals in to the pinch.
        s.aim.subVectors(world.hands[s.into[i]].point, s.at)
        v.crossVectors(UP, s.aim).multiplyScalar(7).addScaledVector(s.aim, 3.5)
      } else {
        v.multiplyScalar(Math.exp(-delta * 2.2))
        v.y -= delta * 0.7
      }
      s.at.addScaledVector(v, delta)
      place.setXYZ(i, s.at.x, s.at.y, s.at.z)
      left.setX(i, now - delta * 0.9)
    }
    place.needsUpdate = left.needsUpdate = true
  })
  return <><primitive object={parts.crystals} /><primitive object={parts.frost} /><primitive object={parts.specks} /></>
}
