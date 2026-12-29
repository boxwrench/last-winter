import * as THREE from 'three'
import { SIZE } from '../mountain/mountainMap'
import { withPreservedRenderTarget } from '../rendering/renderTargetState'
import { quadVertexShader } from './gpu'
import { LOOSE_SNOW_SLOPE, MIN_FLOW_PER_WIDTH, SLIDE_RATE } from './slide'
import { BARES, MAX_TOUCHES, SOFTENS, type Touch, touchChunk } from './touches'
import { growth, MAX_SHAPES, type SnowShape, snowShapeChunk } from './snowShape'

const RESOLUTION = 512
const STEP = 1 / 72
const MOST_STEPS = 3

const fragmentShader = `
uniform sampler2D uSnow;
uniform float uSliding;
uniform float uClear;
uniform float uMelt;
varying vec2 vUv;
${snowShapeChunk}
${touchChunk}
const float TEXEL = 1.0 / ${RESOLUTION.toFixed(1)};
const float HOLDS = ${((LOOSE_SNOW_SLOPE * SIZE) / RESOLUTION).toFixed(6)};

float heightAt(vec2 uv) {
  vec2 parts = texture2D(uSnow, uv).rg;
  return parts.r + parts.g;
}

// Mirrors slideStep in slide.ts.
float flow(float from, float to, float loose) {
  float moved = min(from * 0.25, ${SLIDE_RATE.toFixed(2)} * max(0.0, from - to - HOLDS)) * loose;
  return moved < ${((MIN_FLOW_PER_WIDTH * SIZE) / RESOLUTION).toFixed(6)} ? 0.0 : moved;
}

void main() {
  vec4 was = texture2D(uSnow, vUv);
  float here = was.r + was.g;
  float ice = was.b;
  float bare = was.a; // Blown clear, down to the stone
  if (uSliding > 0.5) {
    float a = heightAt(vUv + vec2(TEXEL, 0.0));
    float b = heightAt(vUv - vec2(TEXEL, 0.0));
    float c = heightAt(vUv + vec2(0.0, TEXEL));
    float d = heightAt(vUv - vec2(0.0, TEXEL));
    float la = 1.0 - max(ice, texture2D(uSnow, vUv + vec2(TEXEL, 0.0)).b);
    float lb = 1.0 - max(ice, texture2D(uSnow, vUv - vec2(TEXEL, 0.0)).b);
    float lc = 1.0 - max(ice, texture2D(uSnow, vUv + vec2(0.0, TEXEL)).b);
    float ld = 1.0 - max(ice, texture2D(uSnow, vUv - vec2(0.0, TEXEL)).b);
    here += flow(a, here, la) - flow(here, a, la) + flow(b, here, lb) - flow(here, b, lb)
      + flow(c, here, lc) - flow(here, c, lc) + flow(d, here, ld) - flow(here, d, ld);
  }
  vec2 ground = vec2(vUv.x - 0.5, 0.5 - vUv.y) * ${SIZE.toFixed(1)};
  for (int i = 0; i < ${MAX_SHAPES}; i++) {
    if (i >= uShapeCount) break;
    float wanted = shapeHeight(uShapePlace[i], uShapeSize[i], ground);
    if (wanted > here + 0.05) { ice = 0.0; bare = 0.0; }
    here = max(here, wanted);
  }
  for (int i = 0; i < ${MAX_TOUCHES}; i++) {
    if (i >= uTouchCount) break;
    float felt = touchFelt(ground, uTouch[i]);
    float blown = uTouch[i].w * felt * (1.0 - ice);
    // The ground shows only once the loose snow on it has gone.
    if (here < 0.4) bare = min(1.0, bare + blown * ${BARES.toFixed(3)});
    here = max(0.0, here - blown);
    ice = max(ice, uFreeze[i] * felt);
  }
  here = max(0.0, here - uMelt);
  ice = max(0.0, ice - uMelt * ${SOFTENS.toFixed(3)});
  bare = max(0.0, bare - uMelt * ${SOFTENS.toFixed(3)});
  here *= 1.0 - uClear;
  ice *= 1.0 - uClear;
  bare *= 1.0 - uClear;
  // Sixteen bits would round away slow trickles and shrink every hill, so the
  // height is kept in two parts, coarse and fine. Their sum still blends smoothly.
  float coarse = floor(here * 16.0) / 16.0;
  gl_FragColor = vec4(coarse, here - coarse, ice, bare);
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
        uMelt: { value: 0 },
        uShapeCount: { value: 0 },
        uTouchCount: { value: 0 },
        uTouch: { value: Array.from({ length: MAX_TOUCHES }, () => new THREE.Vector4()) },
        uFreeze: { value: new Array(MAX_TOUCHES).fill(0) },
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

  public update(gl: THREE.WebGLRenderer, dt: number, shapes: readonly SnowShape[], touches: readonly Touch[], melted = 0): void {
    const { uniforms } = this.material
    uniforms.uShapeCount.value = shapes.length
    shapes.forEach((shape, i) => {
      uniforms.uShapePlace.value[i].set(shape.x, shape.z, Math.sin(shape.heading), Math.cos(shape.heading))
      uniforms.uShapeSize.value[i].set(shape.length, shape.width, shape.height, growth(shape.age))
    })
    touches.forEach(({ x, z, radius, blow, freeze }, i) => {
      uniforms.uTouch.value[i].set(x, z, radius, blow)
      uniforms.uFreeze.value[i] = freeze
    })
    // Touches and melting add up, so they go into one pass only.
    uniforms.uTouchCount.value = touches.length
    uniforms.uMelt.value = melted
    this.owed = Math.min(this.owed + dt, STEP * MOST_STEPS)
    let steps = Math.floor(this.owed / STEP + 1e-4)
    this.owed = Math.max(0, this.owed - steps * STEP)
    if (steps === 0 && shapes.length + touches.length + melted > 0) {
      uniforms.uSliding.value = 0
      this.pass(gl)
    }
    uniforms.uSliding.value = 1
    for (; steps > 0; steps -= 1) {
      this.pass(gl)
      uniforms.uTouchCount.value = 0
      uniforms.uMelt.value = 0
    }
    uniforms.uTouchCount.value = 0
    uniforms.uMelt.value = 0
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
