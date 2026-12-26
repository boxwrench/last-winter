import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { World } from '../world'

const WIDTH = 1024
const HEIGHT = 256

/** The story's words, hanging in the cold air above the summit and turned to the reader. */
export function Caption({ world }: { readonly world: World }) {
  const camera = useThree((state) => state.camera)
  const { mesh, pen, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = WIDTH
    canvas.height = HEIGHT
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(136, 34), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0 }),
    )
    mesh.position.set(0, 69, 0)
    mesh.renderOrder = 15
    return { mesh, pen: canvas.getContext('2d')!, texture }
  }, [])
  useEffect(() => () => {
    texture.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
  }, [mesh, texture])
  const s = useMemo(() => ({ shown: '', eye: new THREE.Vector3() }), [])

  const write = (line: string) => {
    pen.clearRect(0, 0, WIDTH, HEIGHT)
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    line.split('\n').forEach((words, i) => {
      pen.font = i === 0 ? '600 62px Georgia, serif' : '42px Georgia, serif'
      while (pen.measureText(words).width > WIDTH - 60) pen.font = pen.font.replace(/\d+px/, (size) => `${parseInt(size, 10) - 2}px`)
      // Dark behind pale, so it reads against any room.
      pen.shadowColor = '#06202f'
      pen.shadowBlur = 16
      pen.lineWidth = 7
      pen.strokeStyle = 'rgba(6,32,47,.8)'
      pen.strokeText(words, WIDTH / 2, 88 + i * 78)
      pen.shadowBlur = 0
      pen.fillStyle = '#eef9fd'
      pen.fillText(words, WIDTH / 2, 88 + i * 78)
    })
    texture.needsUpdate = true
  }

  useFrame((_, delta) => {
    const line = world.story.line?.words ?? ''
    const { material } = mesh
    // Fades away before the next words come.
    const wanted = line !== '' && line === s.shown ? 1 : 0
    material.opacity += Math.max(-delta * 1.6, Math.min(delta * 1.1, wanted - material.opacity))
    if (line !== s.shown && material.opacity <= 0.01) {
      s.shown = line
      if (line !== '') write(line)
    }
    mesh.visible = material.opacity > 0.01
    if (!mesh.parent) return
    mesh.parent.worldToLocal(s.eye.setFromMatrixPosition(camera.matrixWorld))
    mesh.rotation.y = Math.atan2(s.eye.x, s.eye.z)
  })
  return <primitive object={mesh} />
}
