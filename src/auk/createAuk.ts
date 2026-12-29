import * as THREE from 'three'
import { SUN } from '../snow/gpu'
import type { Pose } from './mood'

const INK = new THREE.Color('#16242d')
const INK_WARM = new THREE.Color('#22343f')
const SNOW = new THREE.Color('#f3f8fa')
const HORN = new THREE.Color('#33505f')
const FOOT = new THREE.Color('#3b5564')
const FROST = new THREE.Color('#a9cbd9')
/** The one warm colour, kept for the sun and this. */
const SPARK = new THREE.Color('#e2502d')

/** The same sun and cold sky that light the snow, so the bird belongs to the mountain. */
function createSkin(bib = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    defines: bib ? { BIB: '' } : {},
    uniforms: { uSun: { value: SUN.clone() }, uCold: { value: 0.5 } },
    vertexShader: `
      varying vec3 vColor;
      varying vec3 vNormalRoom;
      varying vec3 vToViewer;
      varying vec3 vRest;
      void main() {
        vColor = color;
        vRest = position;
        vec4 room = modelMatrix * vec4(position, 1.0);
        vNormalRoom = mat3(modelMatrix) * normal;
        vToViewer = cameraPosition - room.xyz;
        gl_Position = projectionMatrix * viewMatrix * room;
      }
    `,
    fragmentShader: `
      uniform vec3 uSun;
      uniform float uCold;
      varying vec3 vColor;
      varying vec3 vNormalRoom;
      varying vec3 vToViewer;
      varying vec3 vRest;
      void main() {
        vec3 feather = vColor;
        #ifdef BIB
        // The white front narrows to a point under the throat, as on the real bird.
        float up = (vRest.y - 0.17) / 0.36;
        float half_ = 1.12 * sqrt(max(0.0, 1.0 - up * up));
        float edge = half_ - abs(atan(vRest.x, vRest.z));
        float soft = fwidth(edge) + 0.015;
        feather = mix(feather, vec3(0.90, 0.94, 0.96), smoothstep(-soft, soft, edge));
        #endif
        vec3 N = normalize(vNormalRoom);
        vec3 V = normalize(vToViewer);
        float sun = smoothstep(-0.15, 0.85, dot(N, uSun));
        vec3 sky = mix(vec3(0.36, 0.48, 0.60), vec3(0.26, 0.40, 0.56), uCold) * (0.65 + 0.35 * N.y);
        vec3 lit = feather * (vec3(1.0, 0.95, 0.88) * sun * 0.68 + sky);
        // Cold light along the edges keeps a dark bird clear of dark rock.
        float rim = pow(1.0 - max(0.0, dot(N, V)), 2.6);
        lit += vec3(0.34, 0.58, 0.72) * rim * 0.5;
        // Oiled feathers.
        lit += vec3(0.7, 0.85, 1.0) * pow(max(0.0, dot(N, normalize(uSun + V))), 26.0) * 0.16;
        gl_FragColor = vec4(lit, 1.0);
        #include <colorspace_fragment>
      }
    `,
  })
}

function paint(geometry: THREE.BufferGeometry, pick: (p: THREE.Vector3) => THREE.Color): THREE.BufferGeometry {
  const position = geometry.getAttribute('position')
  const colors = new Float32Array(position.count * 3)
  const p = new THREE.Vector3()
  for (let i = 0; i < position.count; i += 1) pick(p.fromBufferAttribute(position, i)).toArray(colors, i * 3)
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}
const plain = (geometry: THREE.BufferGeometry, color: THREE.Color) => paint(geometry, () => color)
const mixed = new THREE.Color()

/** A plump, upright body, 0.65 high. Its skin paints the white front. */
function bodyGeometry(): THREE.BufferGeometry {
  const profile = [
    [0, 0.02], [0.14, 0.022], [0.225, 0.06], [0.275, 0.14], [0.285, 0.22], [0.268, 0.32], [0.236, 0.42], [0.205, 0.5], [0.17, 0.57], [0.1, 0.63], [0, 0.65],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const smooth = new THREE.SplineCurve(profile).getPoints(56).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y))
  const geometry = new THREE.LatheGeometry(smooth, 72)
  geometry.scale(1, 1, 0.92)
  geometry.computeVertexNormals()
  return paint(geometry, ({ y }) => mixed.copy(INK).lerp(INK_WARM, y))
}

/** A deep, blunt beak seen from the side, given thickness and rounded edges. */
function beakGeometry(lower: boolean): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  if (lower) {
    shape.moveTo(0, 0)
    shape.lineTo(0.15, -0.012)
    shape.quadraticCurveTo(0.1, -0.05, 0, -0.045)
  } else {
    shape.moveTo(0, -0.004)
    shape.lineTo(0, 0.062)
    shape.bezierCurveTo(0.07, 0.078, 0.15, 0.05, 0.178, -0.028)
    shape.quadraticCurveTo(0.15, -0.008, 0, -0.004)
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.01, bevelSegments: 4, curveSegments: 14,
  })
  geometry.translate(0, 0, -0.009)
  // Drawn along x; the bird faces +z.
  geometry.rotateY(-Math.PI / 2)
  geometry.computeVertexNormals()
  // Pale grooves across the beak, the real auk's mark.
  return paint(geometry, ({ z }) => (!lower && ((z > 0.075 && z < 0.087) || (z > 0.104 && z < 0.115)) ? SNOW : HORN))
}

function flipperGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 24, 24)
  geometry.scale(0.024, 0.17, 0.066)
  geometry.translate(0, -0.15, 0)
  const position = geometry.getAttribute('position')
  for (let i = 0; i < position.count; i += 1) {
    // Tapers and sweeps back toward the tip.
    const down = -position.getY(i) / 0.32
    position.setZ(i, position.getZ(i) * (1.15 - 0.55 * down) - 0.06 * down * down)
  }
  geometry.computeVertexNormals()
  return paint(geometry, ({ y }) => (y < -0.285 ? SNOW : INK_WARM))
}

/** What makes one auk look unlike another. */
export interface Build {
  /** How much wider, taller and deeper than Geiri's body. */
  readonly girth: readonly [number, number, number]
  readonly head: { readonly size: number; readonly forward: number }
  /** Frost on the brows, and icicles for a beard. */
  readonly isBearded: boolean
}
export const GEIRI: Build = { girth: [1, 1, 1], head: { size: 1.3, forward: 0.005 }, isBearded: false }
export const SKEGGI: Build = { girth: [1.52, 0.86, 1.36], head: { size: 1.3, forward: 0.1 }, isBearded: true }

export interface Auk {
  /** Stands on y = 0, faces +z, about 1 unit tall. */
  readonly object: THREE.Group
  readonly skin: THREE.ShaderMaterial
  setPose(pose: Pose): void
  /** Turns the pupils: x right, y up, each -1 to 1. */
  lookEyes(x: number, y: number): void
  /** How much of the icy beard is left, 1 to 0. */
  setBeard(left: number): void
  dispose(): void
}

export function createAuk({ girth: [wide, high, deep], head, isBearded }: Build = GEIRI): Auk {
  const skin = createSkin()
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true })
  const geometries: THREE.BufferGeometry[] = []
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material = skin) => {
    geometries.push(geometry)
    const mesh = new THREE.Mesh(geometry, material)
    parent.add(mesh)
    return mesh
  }

  const object = new THREE.Group()
  const body = new THREE.Group()
  object.add(body)
  const bodySkin = createSkin(true)
  // One sun and one cold for the whole bird.
  bodySkin.uniforms = skin.uniforms
  const torso = add(body, bodyGeometry(), bodySkin)
  torso.scale.set(wide, high, deep)

  const tail = plain(new THREE.ConeGeometry(0.075, 0.17, 12), INK)
  tail.scale(1, 1, 0.4).rotateX(-2.15).translate(0, 0.075, -0.25)
  add(body, tail).position.set(0, 0, -0.25 * (deep - 1))

  // Webbed feet stay on the ground while the body moves.
  for (const side of [-1, 1]) {
    const web = new THREE.Shape()
    web.moveTo(-0.02, 0)
    web.lineTo(-0.066, 0.125)
    web.quadraticCurveTo(-0.034, 0.112, 0, 0.145)
    web.quadraticCurveTo(0.034, 0.112, 0.066, 0.125)
    web.lineTo(0.02, 0)
    const foot = new THREE.ExtrudeGeometry(web, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.009, bevelSegments: 3 })
    foot.rotateX(Math.PI / 2).translate(0, 0.024, 0.1)
    const mesh = add(object, plain(foot, FOOT))
    mesh.position.set(side * 0.1 * wide, 0, 0.1 * (deep - 1))
    mesh.scale.setScalar(isBearded ? 1.2 : 1)
    mesh.rotation.y = side * 0.22
  }

  const flippers = [-1, 1].map((side) => {
    const shoulder = new THREE.Group()
    shoulder.position.set(side * 0.215 * wide, 0.45 * high, -0.01)
    body.add(shoulder)
    add(shoulder, flipperGeometry())
    // A cut curl, like those carved in the cliffs.
    const curl = new THREE.CatmullRomCurve3([
      [-0.07, 0.022], [-0.13, 0.034], [-0.185, 0.012], [-0.17, -0.026], [-0.13, -0.022], [-0.137, 0.004],
    ].map(([y, z]) => new THREE.Vector3(side * (0.0225 - Math.abs(y + 0.15) * 0.035), y, z)))
    add(shoulder, plain(new THREE.TubeGeometry(curl, 36, 0.0036, 6), FROST))
    return { shoulder, side }
  })

  const neck = new THREE.Group()
  neck.position.set(0, 0.52 * high, head.forward)
  // A big head on a small bird reads as young.
  neck.scale.setScalar(head.size)
  body.add(neck)
  const skull = new THREE.SphereGeometry(0.182, 40, 32)
  skull.scale(1.02, 0.98, 0.97).translate(0, 0.1, 0)
  add(neck, plain(skull, INK))

  // A tuft that never lies flat.
  ;[[-0.022, 0.5, 0.075], [0.01, -0.15, 0.1], [0.03, -0.7, 0.07]].forEach(([x, tilt, length]) => {
    const feather = new THREE.ConeGeometry(0.013, length, 8)
    feather.translate(0, length / 2, 0).rotateX(-0.45).rotateZ(tilt).translate(x, 0.262, -0.02)
    add(neck, plain(feather, INK))
  })

  const eyes = [-1, 1].map((side) => {
    const eye = new THREE.Group()
    eye.position.set(side * 0.083, 0.125, 0.112)
    eye.rotation.y = side * 0.42
    neck.add(eye)
    const white = new THREE.SphereGeometry(0.075, 28, 22)
    white.scale(0.95, 1.12, 0.66)
    add(eye, plain(white, SNOW))
    const pupil = new THREE.Group()
    eye.add(pupil)
    const dark = new THREE.SphereGeometry(0.046, 24, 18)
    dark.scale(1, 1.1, 0.42).translate(-side * 0.012, 0, 0.041)
    add(pupil, plain(dark, new THREE.Color('#0a141a')), shine)
    const glint = new THREE.SphereGeometry(0.0145, 12, 10)
    glint.scale(1, 1, 0.4).translate(-side * 0.012 - 0.015, 0.02, 0.0585)
    add(pupil, plain(glint, new THREE.Color('#ffffff')), shine)
    const spark = new THREE.SphereGeometry(0.0085, 10, 8)
    spark.scale(1, 1, 0.4).translate(-side * 0.012 + 0.016, -0.02, 0.0575)
    add(pupil, plain(spark, SPARK), shine)
    // The lid is a cap just outside the eye; turning it down shuts the eye.
    const tilt = new THREE.Group()
    eye.add(tilt)
    const cap = new THREE.SphereGeometry(0.0795, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)
    const lid = add(tilt, plain(cap, INK_WARM))
    tilt.scale.set(0.97, 1.13, 0.78)
    return { side, pupil, tilt, lid }
  })

  const beak = new THREE.Group()
  beak.position.set(0, 0.064, 0.15)
  beak.scale.set(0.95, 0.95, 0.82)
  neck.add(beak)
  add(beak, beakGeometry(false))
  const jaw = add(beak, beakGeometry(true))

  const beard = new THREE.Group()
  const brows: { readonly side: number; readonly brow: THREE.Group }[] = []
  if (isBearded) {
    for (const { side } of eyes) {
      const brow = new THREE.Group()
      brow.position.set(side * 0.092, 0.198, 0.135)
      brow.rotation.set(-0.35, side * 0.42, side * 0.3)
      neck.add(brow)
      brows.push({ side, brow })
      const ridge = new THREE.SphereGeometry(1, 20, 14)
      ridge.scale(0.074, 0.021, 0.03)
      add(brow, plain(ridge, SNOW))
      // Frosted feathers stick out past the eye.
      for (const [y, tilt, length] of [[0.004, 0.25, 0.075], [-0.006, -0.05, 0.06], [0.01, 0.6, 0.055]]) {
        const tuft = new THREE.ConeGeometry(0.013, length, 8)
        tuft.translate(0, length / 2, 0).rotateZ(-side * (Math.PI / 2 - tilt)).translate(side * 0.05, y, 0)
        add(brow, plain(tuft, SNOW))
      }
    }
    // Straight icicles, longest in the middle.
    beard.position.set(0, 0.03, 0.12)
    neck.add(beard)
    for (const [row, count] of [[0, 9], [1, 6]]) {
      for (let i = 0; i < count; i += 1) {
        const across = (i / (count - 1)) * 2 - 1
        const length = (row === 0 ? 0.17 : 0.12) * (1 - 0.5 * across * across) * (i % 2 === 0 ? 1 : 0.78)
        const icicle = new THREE.ConeGeometry(0.021, length, 6)
        const angle = across * (row === 0 ? 1.05 : 0.8)
        icicle.rotateX(Math.PI).translate(0, -length / 2, 0)
        const mesh = add(beard, plain(icicle, row === 0 ? FROST : SNOW))
        mesh.position.set(Math.sin(angle) * 0.125, 0.012, Math.cos(angle) * 0.085 + row * 0.016)
        mesh.rotation.x = -0.22
      }
    }
  }

  return {
    object,
    skin,
    setPose(pose) {
      const spread = 1 / Math.sqrt(pose.squash)
      body.scale.set(spread, pose.squash, spread)
      body.rotation.set(pose.lean, 0, pose.roll)
      object.children[0].position.y = pose.hop
      for (let i = 1; i < object.children.length; i += 1) object.children[i].position.y = pose.hop
      neck.rotation.set(pose.headNod, pose.headTurn, pose.headTilt, 'YXZ')
      for (const { shoulder, side } of flippers) shoulder.rotation.z = side * (0.1 + pose.flipper)
      for (const { side, pupil, tilt, lid } of eyes) {
        pupil.scale.set(pose.pupil, pose.pupil, 1)
        // Back over the top of the eye when open, down over the front when shut.
        lid.rotation.x = -1.2 + pose.lid * 2.65
        tilt.rotation.z = -side * pose.brow
      }
      for (const { side, brow } of brows) brow.rotation.z = side * (0.12 - pose.brow * 0.65)
      jaw.rotation.x = pose.beakOpen
    },
    lookEyes(x, y) {
      for (const { pupil } of eyes) pupil.rotation.set(-y * 0.32, x * 0.36, 0)
    },
    setBeard(left) {
      beard.visible = left > 0.02
      beard.scale.set(1, Math.max(0.02, left), 1)
    },
    dispose() {
      for (const geometry of geometries) geometry.dispose()
      skin.dispose()
      bodySkin.dispose()
      shine.dispose()
    },
  }
}
