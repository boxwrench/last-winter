import * as THREE from 'three'
import { createAuk, GEIRI, SKEGGI } from './createAuk'
import { GRUMBLES, type Grumble, poseForGrumble } from './grumble'
import { MOODS, type Mood, poseFor } from './mood'

const CAPTIONS: Record<Mood, string> = {
  curious: 'Curious: who are you?',
  brave: 'Brave: I will go first',
  stuck: 'Stuck: looks at the gap, then at you',
  scared: 'Scared: the wolves are near',
  cold: 'Cold: wants your warm hand',
  joyful: 'Joyful: the way is open',
}
const SKIES: Record<Mood, string> = {
  curious: '#b4cad5', brave: '#a3bdca', stuck: '#9db6c5', scared: '#6f8da3', cold: '#86a4b7', joyful: '#c6d8de',
}

const GRUMBLE_CAPTIONS: Record<Grumble, string> = {
  sulking: 'Skeggi, sulking: go away',
  freezing: 'Freezing: I am not cold',
  softened: 'Softened: hm',
  shuffling: 'Shuffling: while nobody looks',
  caught: 'Caught: I was standing here all along',
  leaning: 'Leaning: it was the wind',
  bashful: 'Bashful: the beard is gone',
  afloat: 'Afloat: I suppose this will do',
}
const CAST = [
  ...MOODS.map((mood) => ({ build: GEIRI, caption: CAPTIONS[mood], sky: SKIES[mood], beard: 1, pose: (time: number) => poseFor(mood, time) })),
  ...GRUMBLES.map((grumble) => ({
    build: SKEGGI, caption: GRUMBLE_CAPTIONS[grumble], sky: '#8fabbb', beard: grumble === 'bashful' || grumble === 'afloat' ? 0 : 1,
    pose: (time: number) => poseForGrumble(grumble, time),
  })),
]

/** One renderer draws every picture and copies it out, so a phone needs only one graphics context. */
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
const pointer = { x: 0, y: 0 }
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX
  pointer.y = event.clientY
})

const views = CAST.map(({ build, caption: words, sky, beard, pose }) => {
  const figure = document.createElement('figure')
  const canvas = document.createElement('canvas')
  const caption = document.createElement('figcaption')
  caption.textContent = words
  figure.append(canvas, caption)
  document.querySelector('#birds')!.append(figure)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(sky)
  const auk = createAuk(build)
  auk.setBeard(beard)
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(4, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e6eff4' }),
  )
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.27, 40).rotateX(-Math.PI / 2).scale(1.25, 1, 0.85).translate(0.09, 0.004, -0.06),
    new THREE.MeshBasicMaterial({ color: '#8fadbf' }),
  )
  scene.add(ground, shadow, auk.object)
  let turn = -0.35
  let from: number | null = null
  canvas.addEventListener('pointerdown', (event) => {
    from = event.clientX
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (from === null) return
    turn += (event.clientX - from) * 0.012
    from = event.clientX
  })
  const stop = () => { from = null }
  canvas.addEventListener('pointerup', stop)
  canvas.addEventListener('pointercancel', stop)
  return { pose, canvas, scene, auk, shadow, pen: canvas.getContext('2d')!, turn: () => turn }
})

const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20)
camera.position.set(0, 0.85, 2.75)
camera.lookAt(0, 0.49, 0)

function draw(now: number): void {
  requestAnimationFrame(draw)
  const time = now / 1000
  for (const { pose: poseAt, canvas, scene, auk, shadow, pen, turn } of views) {
    const box = canvas.getBoundingClientRect()
    if (box.bottom < 0 || box.top > window.innerHeight) continue
    const ratio = Math.min(2, window.devicePixelRatio)
    const width = Math.round(box.width * ratio)
    const height = Math.round(box.height * ratio)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    const pose = poseAt(time)
    auk.setPose(pose)
    auk.object.rotation.y = turn()
    shadow.scale.setScalar(1 - pose.hop)
    auk.lookEyes(
      Math.max(-1, Math.min(1, (pointer.x - box.left - box.width / 2) / 400)),
      Math.max(-1, Math.min(1, (box.top + box.height * 0.35 - pointer.y) / 400)),
    )
    renderer.render(scene, camera)
    pen.drawImage(renderer.domElement, 0, 0)
  }
}
requestAnimationFrame(draw)
