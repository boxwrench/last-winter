import * as THREE from 'three'
import { SIZE } from '../mountain/mountainMap'
import { withPreservedRenderTarget } from '../rendering/renderTargetState'
import { mountainSampleChunk, quadVertexShader, SUN } from './gpu'

const heightShader = `
uniform sampler2D uSnow;
varying vec2 vUv;
${mountainSampleChunk}
void main() {
  vec3 ground = mountainHeight(vUv);
  float raised = dot(texture2D(uSnow, vUv).rg, vec2(1.0)) * edgeHolds(ground.z);
  gl_FragColor = vec4(ground.x + raised + ground.y * crackFilled(raised), 0.0, 0.0, 1.0);
}
`

/** Walks from each point toward the sun; edges soften with distance from what casts them. */
const shadowShader = `
uniform sampler2D uHeight;
uniform vec3 uSun;
varying vec2 vUv;
void main() {
  float flatLength = length(uSun.xz);
  float slope = uSun.y / flatLength;
  vec2 toward = vec2(uSun.x, -uSun.z) / flatLength / ${SIZE.toFixed(1)};
  float start = texture2D(uHeight, vUv).r;
  float lit = 1.0;
  float d = 0.5;
  for (int i = 0; i < 32; i++) {
    vec2 uv = vUv + toward * d;
    if (lit <= 0.0 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    lit = min(lit, 0.5 + (start + 0.15 + slope * d - texture2D(uHeight, uv).r) / (0.12 * d));
    d *= 1.16;
  }
  gl_FragColor = vec4(vec3(smoothstep(0.0, 1.0, lit)), 1.0);
}
`

/** Sunlight reaching each part of the mountain, raised snow included. */
export class SnowShadow {
  private readonly heights: THREE.WebGLRenderTarget
  private readonly shadow: THREE.WebGLRenderTarget
  private readonly heightMaterial: THREE.ShaderMaterial
  private readonly shadowMaterial: THREE.ShaderMaterial
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly quad: THREE.Mesh

  public constructor(mountain: THREE.Texture, resolution = 512) {
    const options = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false } as const
    this.heights = new THREE.WebGLRenderTarget(resolution, resolution, { ...options, type: THREE.HalfFloatType })
    this.shadow = new THREE.WebGLRenderTarget(resolution, resolution, options)
    this.heightMaterial = new THREE.ShaderMaterial({
      vertexShader: quadVertexShader,
      fragmentShader: heightShader,
      uniforms: { uMountain: { value: mountain }, uSnow: { value: null } },
    })
    this.shadowMaterial = new THREE.ShaderMaterial({
      vertexShader: quadVertexShader,
      fragmentShader: shadowShader,
      uniforms: { uHeight: { value: this.heights.texture }, uSun: { value: SUN } },
    })
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.heightMaterial)
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  public get texture(): THREE.Texture {
    return this.shadow.texture
  }

  public render(gl: THREE.WebGLRenderer, snow: THREE.Texture): void {
    this.heightMaterial.uniforms.uSnow.value = snow
    withPreservedRenderTarget(gl, () => {
      this.quad.material = this.heightMaterial
      gl.setRenderTarget(this.heights)
      gl.render(this.scene, this.camera)
      this.quad.material = this.shadowMaterial
      gl.setRenderTarget(this.shadow)
      gl.render(this.scene, this.camera)
    })
  }

  public dispose(): void {
    this.heights.dispose()
    this.shadow.dispose()
    this.heightMaterial.dispose()
    this.shadowMaterial.dispose()
    this.quad.geometry.dispose()
  }
}
