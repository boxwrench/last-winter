import * as THREE from 'three'
import { createAuk } from './createAuk'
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

/** One renderer draws every picture and copies it out, so a phone needs only one graphics context. */
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
const pointer = { x: 0, y: 0 }
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX
  pointer.y = event.clientY
})

const views = MOODS.map((mood) => {
  const figure = document.createElement('figure')
  const canvas = document.createElement('canvas')
  const caption = document.createElement('figcaption')
  caption.textContent = CAPTIONS[mood]
  figure.append(canvas, caption)
  document.querySelector('#birds')!.append(figure)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(SKIES[mood])
  const auk = createAuk()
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
  return { mood, canvas, scene, auk, shadow, pen: canvas.getContext('2d')!, turn: () => turn }
})

const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20)
camera.position.set(0, 0.85, 2.75)
camera.lookAt(0, 0.49, 0)

function draw(now: number): void {
  requestAnimationFrame(draw)
  const time = now / 1000
  for (const { mood, canvas, scene, auk, shadow, pen, turn } of views) {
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
    const pose = poseFor(mood, time)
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
