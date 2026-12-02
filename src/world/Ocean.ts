import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';

// Shared wave spectrum keeps visible swells and boat buoyancy synchronized.
const waves = [
  [0.18, 0.12, 0.05, 0.85],
  [0.12, -0.07, 0.18, 1.1],
  [0.055, 0.32, -0.24, 1.65],
] as const;

export function waterHeight(x: number, z: number, time: number): number {
  return waves.reduce((height, [amplitude, dx, dz, speed]) =>
    height + amplitude * Math.sin(x * dx + z * dz - time * speed), 0);
}

export function createOcean(): Water {
  // Seamless procedural normal texture: no external asset request or loading pop.
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * Math.PI * 2, v = y / size * Math.PI * 2;
    let dx = 0, dy = 0;
    for (const [a, b, strength] of [[7, 3, 0.10], [-5, 11, 0.055], [19, -9, 0.026], [31, 17, 0.012]]) {
      const slope = Math.cos(u * a + v * b) * strength;
      dx += a * slope; dy += b * slope;
    }
    const normal = new THREE.Vector3(-dx * 0.3, -dy * 0.3, 1).normalize();
    const i = (y * size + x) * 4;
    pixels[i] = (normal.x * 0.5 + 0.5) * 255;
    pixels[i + 1] = (normal.y * 0.5 + 0.5) * 255;
    pixels[i + 2] = (normal.z * 0.5 + 0.5) * 255;
    pixels[i + 3] = 255;
  }
  const normals = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping;
  normals.magFilter = THREE.LinearFilter;
  normals.minFilter = THREE.LinearMipmapLinearFilter;
  normals.generateMipmaps = true;
  normals.needsUpdate = true;

  // Water supplies a clipped scene reflection, Fresnel and moving normal detail.
  const ocean = new Water(new THREE.PlaneGeometry(920, 920, 256, 256), {
    textureWidth: 512, textureHeight: 512,
    waterNormals: normals,
    sunDirection: new THREE.Vector3(-85, 95, 65).normalize(),
    sunColor: 0xffdfad, waterColor: 0x167b86,
    distortionScale: 1.8, fog: true,
  });
  ocean.rotation.x = -Math.PI / 2;
  ocean.frustumCulled = false;
  const material = ocean.material;
  const waveGLSL = `float oceanHeight(vec2 p) { return ${waves.map(([a, x, z, speed]) =>
    `${a.toFixed(3)} * sin(dot(p, vec2(${x.toFixed(3)}, ${z.toFixed(3)})) - time * ${speed.toFixed(3)})`).join(' + ')}; }`;
  material.vertexShader = material.vertexShader.replace('void main() {', `${waveGLSL}
    void main() {
      vec3 displaced = position;
      vec2 horizontal = (modelMatrix * vec4(position, 1.0)).xz;
      displaced.z += oceanHeight(horizontal);
  `).replace(/vec4\( position, 1\.0 \)/g, 'vec4( displaced, 1.0 )');
  material.fragmentShader = material.fragmentShader.replace('void main() {', `${waveGLSL}
    void main() {`)
    .replace('float rf0 = 0.3;', 'float rf0 = 0.02;')
    .replace('vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );', `
      vec2 p = worldPosition.xz;
      float h = oceanHeight(p);
      vec2 slope = vec2(oceanHeight(p + vec2(0.1, 0.0)) - h,
        oceanHeight(p + vec2(0.0, 0.1)) - h) / 0.1;
      vec3 surfaceNormal = normalize(noise.xzy * vec3(0.55, 1.0, 0.55) + vec3(-slope.x, 0.0, -slope.y));
    `)
    .replace('vec3 outgoingLight = albedo;', `
      // Distance from the actual rectangular beach perimeter approximates the
      // seabed shelf: turquoise near shore, deeper blue beyond the island.
      vec2 edge = abs(worldPosition.xz - vec2(0.0, -2.0)) - vec2(76.0, 68.0);
      float shore = length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0);
      float shelf = 1.0 - smoothstep(1.0, 24.0, shore);
      vec3 outgoingLight = mix(albedo, vec3(0.10, 0.46, 0.43) + albedo * 0.55, shelf * (1.0 - reflectance) * 0.65);
      float breaker = shore - 1.0 - sin(time * 0.8 + worldPosition.x * 0.14 + worldPosition.z * 0.11) * 0.65;
      float foam = (1.0 - smoothstep(0.15, 1.1, abs(breaker))) * smoothstep(-0.1, 0.35, shore);
      float breakup = smoothstep(-0.25, 0.7, sin(p.x * 2.7 + time) * sin(p.y * 3.1 - time * 0.7));
      outgoingLight = mix(outgoingLight, vec3(0.78, 0.88, 0.83), foam * breakup * 0.65);
    `);
  material.uniforms.size.value = 4;
  return ocean;
}
