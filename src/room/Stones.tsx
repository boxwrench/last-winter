import { useMemo } from 'react'
import * as THREE from 'three'

export const STONES = [
  { id: 'colder', label: 'Colder', x: -25 },
  { id: 'again', label: 'Start again', x: 0 },
  { id: 'here', label: 'Bring here', x: 25 },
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

function carve(label: string): THREE.CanvasTexture {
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
  pen.font = '600 78px Georgia, serif'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillStyle = '#e8f1f4'
  pen.fillText(label, 258, 121)
  pen.fillStyle = '#1b3440'
  pen.fillText(label, 256, 118)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** Carved stones along the front of the table. Touch one with a fingertip. */
export function Stones() {
  const faces = useMemo(() => STONES.map(({ label }) => carve(label)), [])
  return STONES.map(({ id, x }, i) => (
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
  ))
}
