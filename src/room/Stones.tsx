import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { World } from '../world'
import { NAMES } from '../story/names'

export const STONES = [
  { id: 'colder', name: NAMES.colder, label: 'colder', x: -25 },
  { id: 'again', name: NAMES.again, label: 'start again', x: 0 },
  { id: 'here', name: NAMES.here, label: 'bring here', x: 25 },
] as const
export type StoneId = (typeof STONES)[number]['id']

const WIDTH = 20
const DEPTH = 9
const FRONT = 68

/** The stone under a fingertip, given in mountain units. */
export function stoneAt(x: number, y: number, z: number): StoneId | null {
  if (y > 4 || y < -6 || Math.abs(z - FRONT) > DEPTH / 2 + 1) return null
  return STONES.find((stone) => Math.abs(x - stone.x) < WIDTH / 2 + 1)?.id ?? null
}

function carve(name: string, label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 230
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#a9bcc4'
  pen.fillRect(0, 0, 512, 230)
  for (let i = 0; i < 2600; i += 1) {
    pen.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(30,55,70,.10)'
    pen.fillRect(Math.random() * 512, Math.random() * 230, 3, 3)
  }
  pen.strokeStyle = '#4b6673'
  pen.lineWidth = 7
  pen.strokeRect(18, 18, 476, 194)
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  for (const [words, font, y] of [[name, '600 80px Georgia, serif', 92], [label, '46px Georgia, serif', 162]] as const) {
    pen.font = font
    pen.fillStyle = '#e8f1f4'
    pen.fillText(words, 258, y + 3)
    pen.fillStyle = '#1b3440'
    pen.fillText(words, 256, y)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** Carved stones along the front of the table. Rest a fingertip on one: it sinks and brightens, then answers. */
export function Stones({ world }: { readonly world: World }) {
  const group = useRef<THREE.Group>(null)
  const faces = useMemo(() => STONES.map(({ name, label }) => carve(name, label)), [])
  useFrame(() => {
    const { stone, progress } = world.pressing
    group.current?.children.forEach((tile, i) => {
      const pressed = STONES[i].id === stone ? progress : 0
      tile.position.y = -0.9 * pressed
      const face = (tile.children[1] as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>).material
      face.color.setRGB(1 + 0.1 * pressed, 1 + 0.35 * pressed, 1 + 0.5 * pressed)
    })
  })
  return <group ref={group}>{STONES.map(({ id, x }, i) => (
    <group key={id} position={[x, 0, FRONT]}>
      <mesh position-y={0.9}>
        <boxGeometry args={[WIDTH, 1.8, DEPTH]} />
        <meshBasicMaterial color="#5f7a86" />
      </mesh>
      <mesh position-y={1.84} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[WIDTH, DEPTH]} />
        <meshBasicMaterial map={faces[i]} />
      </mesh>
    </group>
  ))}</group>
}
