import * as THREE from 'three'
import { SIZE } from '../mountain/mountainMap'
import { withPreservedRenderTarget } from '../rendering/renderTargetState'
import { quadVertexShader } from './gpu'
import { LOOSE_SNOW_SLOPE, MIN_FLOW_PER_WIDTH, SLIDE_RATE } from './slide'
import { growth, MAX_SHAPES, type SnowShape, snowShapeChunk } from './snowShape'

const RESOLUTION = 512
const STEP = 1 / 72
const MOST_STEPS = 3

const fragmentShader = `
uniform sampler2D uSnow;
uniform float uSliding;
uniform float uClear;
varying vec2 vUv;
${snowShapeChunk}
const float TEXEL = 1.0 / ${RESOLUTION.toFixed(1)};
const float HOLDS = ${((LOOSE_SNOW_SLOPE * SIZE) / RESOLUTION).toFixed(6)};

float heightAt(vec2 uv) {
  vec2 parts = texture2D(uSnow, uv).rg;
  return parts.r + parts.g;
}

// Mirrors slideStep in slide.ts.
float flow(float from, float to) {
  float moved = min(from * 0.25, ${SLIDE_RATE.toFixed(2)} * max(0.0, from - to - HOLDS));
  return moved < ${((MIN_FLOW_PER_WIDTH * SIZE) / RESOLUTION).toFixed(6)} ? 0.0 : moved;
}

void main() {
  float here = heightAt(vUv);
  if (uSliding > 0.5) {
    float a = heightAt(vUv + vec2(TEXEL, 0.0));
    float b = heightAt(vUv - vec2(TEXEL, 0.0));
    float c = heightAt(vUv + vec2(0.0, TEXEL));
    float d = heightAt(vUv - vec2(0.0, TEXEL));
    here += flow(a, here) - flow(here, a) + flow(b, here) - flow(here, b)
      + flow(c, here) - flow(here, c) + flow(d, here) - flow(here, d);
  }
  vec2 ground = vec2(vUv.x - 0.5, 0.5 - vUv.y) * ${SIZE.toFixed(1)};
  for (int i = 0; i < ${MAX_SHAPES}; i++) {
    if (i >= uShapeCount) break;
    here = max(here, shapeHeight(uShapePlace[i], uShapeSize[i], ground));
  }
  here *= 1.0 - uClear;
  // Sixteen bits would round away slow trickles and shrink every hill, so the
  // height is kept in two parts, coarse and fine. Their sum still blends smoothly.
  float coarse = floor(here * 16.0) / 16.0;
  gl_FragColor = vec4(coarse, here - coarse, 0.0, 1.0);
}
`

/** The raised snow you see (height is red plus green), kept on the graphics chip. SnowField is its twin for game rules. */
export class SnowBuffer {
  private targets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly material: THREE.ShaderMaterial
  private readonly quad: THREE.Mesh
  private owed = 0

  public constructor() {
    const target = () => new THREE.WebGLRenderTarget(RESOLUTION, RESOLUTION, {
      type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
    })
    this.targets = [target(), target()]
    this.material = new THREE.ShaderMaterial({
      vertexShader: quadVertexShader,
      fragmentShader,
      uniforms: {
        uSnow: { value: null },
        uSliding: { value: 0 },
        uClear: { value: 0 },
        uShapeCount: { value: 0 },
        uShapePlace: { value: Array.from({ length: MAX_SHAPES }, () => new THREE.Vector4()) },
        uShapeSize: { value: Array.from({ length: MAX_SHAPES }, () => new THREE.Vector4()) },
      },
    })
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material)
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  public get texture(): THREE.Texture {
    return this.targets[0].texture
  }

  public update(gl: THREE.WebGLRenderer, dt: number, shapes: readonly SnowShape[]): void {
    const { uniforms } = this.material
    uniforms.uShapeCount.value = shapes.length
    shapes.forEach((shape, i) => {
      uniforms.uShapePlace.value[i].set(shape.x, shape.z, Math.sin(shape.heading), Math.cos(shape.heading))
      uniforms.uShapeSize.value[i].set(shape.length, shape.width, shape.height, growth(shape.age))
    })
    this.owed = Math.min(this.owed + dt, STEP * MOST_STEPS)
    let steps = Math.floor(this.owed / STEP + 1e-4)
    this.owed = Math.max(0, this.owed - steps * STEP)
    if (steps === 0 && shapes.length > 0) {
      uniforms.uSliding.value = 0
      this.pass(gl)
    }
    uniforms.uSliding.value = 1
    for (; steps > 0; steps -= 1) this.pass(gl)
  }

  public clear(gl: THREE.WebGLRenderer): void {
    this.material.uniforms.uClear.value = 1
    this.pass(gl)
    this.material.uniforms.uClear.value = 0
  }

  private pass(gl: THREE.WebGLRenderer): void {
    const [from, to] = this.targets
    this.material.uniforms.uSnow.value = from.texture
    withPreservedRenderTarget(gl, () => {
      gl.setRenderTarget(to)
      gl.render(this.scene, this.camera)
    })
    this.targets = [to, from]
  }

  /** Raised snow at a point. Stalls the graphics chip: tests only. */
  public read(gl: THREE.WebGLRenderer, x: number, z: number): number {
    const pixel = new Uint16Array(4)
    gl.readRenderTargetPixels(
      this.targets[0], Math.floor((x / SIZE + 0.5) * RESOLUTION), Math.floor((0.5 - z / SIZE) * RESOLUTION), 1, 1, pixel,
    )
    return THREE.DataUtils.fromHalfFloat(pixel[0]) + THREE.DataUtils.fromHalfFloat(pixel[1])
  }

  public dispose(): void {
    for (const target of this.targets) target.dispose()
    this.material.dispose()
    this.quad.geometry.dispose()
  }
}
