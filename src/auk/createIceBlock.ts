import * as THREE from 'three'

/** The ice that holds the auk: clouded with frost, glimmering, clearing as it is rubbed. Bird-sized: 1 is its height. */
export function createIceBlock(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const profile = [[0, -0.12], [0.5, -0.1], [0.56, 0.2], [0.47, 0.75], [0.3, 1.14], [0, 1.24]].map(([x, y]) => new THREE.Vector2(x, y))
  const geometry = new THREE.LatheGeometry(profile, 7)
  const position = geometry.getAttribute('position')
  for (let i = 0; i < position.count; i += 1) {
    // Pushed about a little, but the same at the seam, so it stays closed.
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    const nudge = 1 + 0.12 * Math.sin(Math.round(x * 50) * 0.31 + y * 9 + Math.round(z * 50) * 0.23)
    position.setXYZ(i, x * nudge, y, z * nudge)
  }
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uThaw: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vRoom; varying vec3 vPlace;
      void main() {
        vPlace = position;
        vec4 room = modelMatrix * vec4(position, 1.0);
        vRoom = room.xyz;
        gl_Position = projectionMatrix * viewMatrix * room;
      }
    `,
    fragmentShader: `
      uniform float uThaw; uniform float uTime;
      varying vec3 vRoom; varying vec3 vPlace;
      float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float noise(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 N = normalize(cross(dFdx(vRoom), dFdy(vRoom)));
        vec3 V = normalize(cameraPosition - vRoom);
        float facing = abs(dot(N, V));
        float rim = pow(1.0 - facing, 2.0);
        // Rubbing clears the clouded skin in growing patches, the face first.
        float cloud = noise(vPlace * 7.0) * 0.6 + noise(vPlace * 19.0) * 0.4;
        float clear_ = uThaw * 1.25 - (1.0 - smoothstep(0.0, 0.5, distance(vPlace.y, 0.75))) * -0.15 * uThaw;
        float frost = smoothstep(clear_ - 0.12, clear_ + 0.12, cloud);
        vec3 colour = mix(vec3(0.36, 0.68, 0.82), vec3(0.66, 0.86, 0.94), frost);
        // A crack or two as it weakens.
        float crack = 1.0 - smoothstep(0.0, 0.035, abs(noise(vPlace * vec3(5.0, 3.0, 5.0) + 4.0) - 0.5));
        crack *= smoothstep(0.45, 0.9, uThaw);
        colour += crack * 0.5 + rim * 0.3;
        // Something inside catches the light, slowly, until it is found.
        float pulse = (0.5 + 0.5 * sin(uTime * 2.1)) * (1.0 - uThaw);
        float heart = exp(-dot(vPlace.xz, vPlace.xz) * 3.0) * exp(-pow((vPlace.y - 0.6) * 2.2, 2.0));
        colour += vec3(0.7, 0.95, 1.0) * pulse * (0.04 + heart) * 0.4;
        float a = max(frost * 0.55, 0.14) + rim * 0.4 + crack * 0.4 + pulse * 0.12;
        gl_FragColor = vec4(colour, min(a, 0.92));
        #include <colorspace_fragment>
      }
    `,
  }))
  mesh.renderOrder = 2
  return mesh
}
