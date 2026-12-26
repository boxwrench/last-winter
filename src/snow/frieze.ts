import * as THREE from 'three'

const WIDTH = 2048
const HEIGHT = 256

type Pen = CanvasRenderingContext2D

function line(pen: Pen, width: number, ...points: number[]): void {
  pen.lineWidth = width
  pen.beginPath()
  pen.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) pen.lineTo(points[i], points[i + 1])
  pen.stroke()
}

/** A longship under sail, with a checked sail and round shields. */
function ship(pen: Pen, x: number, scale: number): void {
  pen.save()
  pen.translate(x, 190)
  pen.scale(scale, scale)
  pen.beginPath()
  pen.moveTo(-150, -62)
  pen.bezierCurveTo(-138, 0, -100, 14, -60, 16)
  pen.lineTo(60, 16)
  pen.bezierCurveTo(100, 14, 138, 0, 150, -62)
  pen.bezierCurveTo(126, -24, 104, -14, 60, -12)
  pen.lineTo(-60, -12)
  pen.bezierCurveTo(-104, -14, -126, -24, -150, -62)
  pen.fill()
  // Curled stem and stern.
  pen.lineWidth = 7
  for (const side of [-1, 1]) {
    pen.beginPath()
    pen.arc(side * 138, -66, 13, 0, Math.PI * 1.6)
    pen.stroke()
  }
  line(pen, 7, 0, -14, 0, -158)
  line(pen, 5, -70, -150, 70, -150)
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 6; column += 1) {
      if ((row + column) % 2 === 0) pen.fillRect(-66 + column * 22, -144 + row * 24, 22, 24)
    }
  }
  pen.lineWidth = 4
  pen.strokeRect(-66, -144, 132, 96)
  line(pen, 3, -66, -48, -110, -16)
  line(pen, 3, 66, -48, 110, -16)
  pen.globalCompositeOperation = 'destination-out'
  for (let i = -2; i <= 2; i += 1) {
    pen.beginPath()
    pen.arc(i * 30, -2, 9, 0, Math.PI * 2)
    pen.fill()
  }
  pen.restore()
}

/** An auk standing upright, cut in one bold shape. */
function auk(pen: Pen, x: number, scale: number, facing: 1 | -1): void {
  pen.save()
  pen.translate(x, 206)
  pen.scale(scale * facing, scale)
  pen.beginPath()
  pen.moveTo(-14, 0)
  pen.bezierCurveTo(-40, -40, -34, -92, -14, -120)
  pen.bezierCurveTo(-12, -150, 22, -156, 30, -134)
  pen.lineTo(62, -126)
  pen.lineTo(30, -114)
  pen.bezierCurveTo(44, -80, 44, -34, 18, 0)
  pen.closePath()
  pen.fill()
  pen.globalCompositeOperation = 'destination-out'
  pen.beginPath()
  pen.arc(16, -134, 5, 0, Math.PI * 2)
  pen.fill()
  pen.lineWidth = 5
  pen.beginPath()
  pen.moveTo(-14, -96)
  pen.quadraticCurveTo(-24, -56, -4, -30)
  pen.stroke()
  pen.restore()
}

/** A running wolf whose tail loops through its own body. */
function wolf(pen: Pen, x: number, scale: number): void {
  pen.save()
  pen.translate(x, 150)
  pen.scale(scale, scale)
  pen.lineCap = 'round'
  pen.lineWidth = 24
  pen.beginPath()
  pen.moveTo(-90, 6)
  pen.bezierCurveTo(-40, -44, 20, 34, 82, -22)
  pen.stroke()
  pen.beginPath()
  pen.moveTo(74, -44)
  pen.lineTo(96, -70)
  pen.lineTo(104, -46)
  pen.lineTo(156, -28)
  pen.lineTo(112, -20)
  pen.lineTo(150, -6)
  pen.lineTo(88, -2)
  pen.closePath()
  pen.fill()
  pen.lineWidth = 9
  for (const [fromX, fromY, kneeX, kneeY, toX, toY] of [
    [-84, 10, -112, 34, -136, 52], [-70, 8, -66, 40, -92, 58], [60, -2, 84, 28, 116, 34], [48, 4, 52, 40, 80, 56],
  ]) line(pen, 9, fromX, fromY, kneeX, kneeY, toX, toY)
  pen.lineWidth = 8
  pen.beginPath()
  pen.moveTo(-94, 0)
  pen.bezierCurveTo(-170, -70, -80, -110, -40, -50)
  pen.bezierCurveTo(-10, -6, 20, -60, -10, -84)
  pen.stroke()
  pen.restore()
}

function sun(pen: Pen, x: number, y: number, radius: number): void {
  pen.lineWidth = 7
  for (const r of [radius, radius * 0.58]) {
    pen.beginPath()
    pen.arc(x, y, r, 0, Math.PI * 2)
    pen.stroke()
  }
  pen.beginPath()
  pen.arc(x, y, radius * 0.22, 0, Math.PI * 2)
  pen.fill()
}

/**
 * The carved band round every cliff: ships, auks, and wolves after the sun, in
 * the manner of the Gotland picture stones. White is cut deep. It repeats from
 * end to end. No runes or emblems.
 */
export function createFrieze(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const pen = canvas.getContext('2d')!
  pen.fillStyle = pen.strokeStyle = '#fff'
  pen.lineJoin = 'round'
  ship(pen, 200, 0.98)
  auk(pen, 420, 0.9, 1)
  auk(pen, 505, 1.05, 1)
  auk(pen, 590, 0.75, -1)
  wolf(pen, 800, 1)
  sun(pen, 1040, 116, 50)
  ship(pen, 1270, 0.86)
  auk(pen, 1475, 1.05, -1)
  auk(pen, 1560, 0.8, -1)
  wolf(pen, 1770, 0.95)
  sun(pen, 1985, 120, 38)
  // Waves below, a cut border above. Whole waves, so the ends meet.
  pen.lineWidth = 7
  pen.beginPath()
  for (let x = -8; x <= WIDTH + 8; x += 4) pen.lineTo(x, 232 + Math.sin((x / WIDTH) * Math.PI * 2 * 32) * 9)
  pen.stroke()
  line(pen, 5, 0, 12, WIDTH, 12)

  // Cuts are opaque; lay them over uncut stone.
  pen.globalCompositeOperation = 'destination-over'
  pen.fillStyle = '#000'
  pen.fillRect(0, 0, WIDTH, HEIGHT)

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}
