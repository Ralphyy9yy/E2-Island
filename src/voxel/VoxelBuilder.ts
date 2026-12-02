import * as THREE from 'three';

export interface VoxelData {
  x: number;
  y: number;
  z: number;
  color: string | number;
  emissive?: boolean;
}

export interface BuildOptions {
  voxelSize?: number;
  /** Subtle random brightness jitter per voxel (0..0.15) */
  colorVariation?: number;
  /** Center X/Z around 0, keeping Y starting at 0 or centered */
  centerX?: boolean;
  centerY?: boolean;
  centerZ?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  roughness?: number;
  metalness?: number;
  faceShading?: boolean;
  cornerOcclusion?: number;
}

interface FaceDef {
  dir: [number, number, number];
  corners: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
  normal: [number, number, number];
  shade: number;
}

const FACES: FaceDef[] = [
  {
    // +Y (top)
    dir: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    normal: [0, 1, 0],
    shade: 1.04,
  },
  {
    // -Y (bottom)
    dir: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    normal: [0, -1, 0],
    shade: 0.72,
  },
  {
    // +X (right)
    dir: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    normal: [1, 0, 0],
    shade: 0.92,
  },
  {
    // -X (left)
    dir: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    normal: [-1, 0, 0],
    shade: 0.88,
  },
  {
    // +Z (front)
    dir: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    normal: [0, 0, 1],
    shade: 0.96,
  },
  {
    // -Z (back)
    dir: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    normal: [0, 0, -1],
    shade: 0.84,
  },
];

function hashCoord(x: number, y: number, z: number): number {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

/**
 * Fluent helper to accumulate voxels in a 3D integer grid before meshing.
 */
export class VoxelGrid {
  private map = new Map<string, { x: number; y: number; z: number; color: string | number; emissive: boolean }>();

  private key(x: number, y: number, z: number): string {
    return `${x},${y},${z}`;
  }

  set(x: number, y: number, z: number, color: string | number, emissive = false): this {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    this.map.set(this.key(ix, iy, iz), { x: ix, y: iy, z: iz, color, emissive });
    return this;
  }

  delete(x: number, y: number, z: number): this {
    this.map.delete(this.key(Math.round(x), Math.round(y), Math.round(z)));
    return this;
  }

  has(x: number, y: number, z: number): boolean {
    return this.map.has(this.key(Math.round(x), Math.round(y), Math.round(z)));
  }

  box(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    color: string | number,
    emissive = false
  ): this {
    const minX = Math.round(Math.min(x0, x1));
    const maxX = Math.round(Math.max(x0, x1));
    const minY = Math.round(Math.min(y0, y1));
    const maxY = Math.round(Math.max(y0, y1));
    const minZ = Math.round(Math.min(z0, z1));
    const maxZ = Math.round(Math.max(z0, z1));
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          this.set(x, y, z, color, emissive);
        }
      }
    }
    return this;
  }

  /**
   * Stamp 2D ASCII layers stacked along Y (bottom to top) or Z.
   * Each layer is an array of strings (rows along Z, characters along X).
   */
  layers(
    layers: string[][],
    palette: Record<string, { color: string | number; emissive?: boolean } | string | number>,
    offsetX = 0,
    offsetY = 0,
    offsetZ = 0
  ): this {
    for (let ly = 0; ly < layers.length; ly++) {
      const rows = layers[ly];
      for (let lz = 0; lz < rows.length; lz++) {
        const row = rows[lz];
        for (let lx = 0; lx < row.length; lx++) {
          const ch = row[lx];
          if (ch === '.' || ch === ' ') continue;
          const entry = palette[ch];
          if (!entry) continue;
          if (typeof entry === 'object') {
            this.set(offsetX + lx, offsetY + ly, offsetZ + lz, entry.color, !!entry.emissive);
          } else {
            this.set(offsetX + lx, offsetY + ly, offsetZ + lz, entry, false);
          }
        }
      }
    }
    return this;
  }

  toArray(): VoxelData[] {
    return Array.from(this.map.values());
  }

  build(options?: BuildOptions): THREE.Group {
    return VoxelBuilder.buildGroup(this.toArray(), options);
  }
}

export class VoxelBuilder {
  /**
   * Builds a THREE.Group containing up to two culled, merged meshes:
   * 1) Standard shaded voxel mesh (casts & receives shadows)
   * 2) Emissive/neon voxel mesh (unlit vibrant glow)
   */
  static buildGroup(voxels: VoxelData[], options: BuildOptions = {}): THREE.Group {
    const {
      voxelSize = 1,
      colorVariation = 0.075,
      centerX = false,
      centerY = false,
      centerZ = false,
      castShadow = true,
      receiveShadow = true,
      roughness = 0.88,
      metalness = 0.02,
      faceShading = true,
      cornerOcclusion = 0.16,
    } = options;

    const group = new THREE.Group();
    if (voxels.length === 0) return group;

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    const occupancy = new Map<string, VoxelData>();
    for (const v of voxels) {
      const ix = Math.round(v.x);
      const iy = Math.round(v.y);
      const iz = Math.round(v.z);
      occupancy.set(`${ix},${iy},${iz}`, { ...v, x: ix, y: iy, z: iz });
      if (ix < minX) minX = ix;
      if (ix > maxX) maxX = ix;
      if (iy < minY) minY = iy;
      if (iy > maxY) maxY = iy;
      if (iz < minZ) minZ = iz;
      if (iz > maxZ) maxZ = iz;
    }

    const ox = centerX ? -((minX + maxX + 1) * 0.5) : 0;
    const oy = centerY ? -((minY + maxY + 1) * 0.5) : 0;
    const oz = centerZ ? -((minZ + maxZ + 1) * 0.5) : 0;

    const stdPos: number[] = [];
    const stdNorm: number[] = [];
    const stdCol: number[] = [];
    const stdIdx: number[] = [];

    const emPos: number[] = [];
    const emNorm: number[] = [];
    const emCol: number[] = [];
    const emIdx: number[] = [];

    const tmpColor = new THREE.Color();

    for (const v of occupancy.values()) {
      const isEmissive = !!v.emissive;
      const posArr = isEmissive ? emPos : stdPos;
      const normArr = isEmissive ? emNorm : stdNorm;
      const colArr = isEmissive ? emCol : stdCol;
      const idxArr = isEmissive ? emIdx : stdIdx;

      tmpColor.set(v.color);
      const jitter = isEmissive ? 0 : (hashCoord(v.x, v.y, v.z) - 0.5) * 2 * colorVariation;

      for (const face of FACES) {
        const nx = v.x + face.dir[0];
        const ny = v.y + face.dir[1];
        const nz = v.z + face.dir[2];
        const neighbor = occupancy.get(`${nx},${ny},${nz}`);
        // Cull internal faces between two solid (same emissive class) voxels
        if (neighbor && !!neighbor.emissive === isEmissive) {
          continue;
        }

        const baseVertex = posArr.length / 3;
        const shade = isEmissive ? 1.0 : (faceShading ? face.shade : 1) + jitter;
        const r = THREE.MathUtils.clamp(tmpColor.r * shade, 0, 1);
        const g = THREE.MathUtils.clamp(tmpColor.g * shade, 0, 1);
        const b = THREE.MathUtils.clamp(tmpColor.b * shade, 0, 1);

        for (const c of face.corners) {
          posArr.push(
            (v.x + c[0] + ox) * voxelSize,
            (v.y + c[1] + oy) * voxelSize,
            (v.z + c[2] + oz) * voxelSize
          );
          normArr.push(face.normal[0], face.normal[1], face.normal[2]);
          // Voxel corner occlusion: adjacent blocks darken creases without
          // introducing textures or smoothing away the stepped silhouette.
          let occluders = 0;
          const axes = [0, 1, 2].filter(axis => face.normal[axis] === 0);
          const sides = axes.map(axis => c[axis] === 0 ? -1 : 1);
          for (let mask = 1; mask <= 3; mask++) {
            const sample = [nx, ny, nz];
            axes.forEach((axis, index) => {
              if (mask & (1 << index)) sample[axis] += sides[index];
            });
            if (occupancy.has(sample.join(','))) occluders++;
          }
          const ao = isEmissive ? 1 : 1 - occluders * cornerOcclusion;
          colArr.push(r * ao, g * ao, b * ao);
        }

        idxArr.push(
          baseVertex,
          baseVertex + 1,
          baseVertex + 2,
          baseVertex,
          baseVertex + 2,
          baseVertex + 3
        );
      }
    }

    if (stdPos.length > 0) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(stdPos, 3));
      geom.setAttribute('normal', new THREE.Float32BufferAttribute(stdNorm, 3));
      geom.setAttribute('color', new THREE.Float32BufferAttribute(stdCol, 3));
      geom.setIndex(stdIdx);
      geom.computeBoundingSphere();

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness,
        metalness,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      group.add(mesh);
    }

    if (emPos.length > 0) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(emPos, 3));
      geom.setAttribute('normal', new THREE.Float32BufferAttribute(emNorm, 3));
      geom.setAttribute('color', new THREE.Float32BufferAttribute(emCol, 3));
      geom.setIndex(emIdx);
      geom.computeBoundingSphere();

      const mat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      group.add(mesh);
    }

    return group;
  }
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  age: number;
  maxAge: number;
  size: number;
}

/**
 * High-performance InstancedMesh cube particle system for bike dust,
 * boat foam wake, waterfall spray, and jetplane contrails.
 */
export class VoxelParticleSystem {
  readonly mesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private cursor = 0;
  private maxParticles: number;
  private dummy = new THREE.Object3D();

  constructor(maxParticles = 450) {
    this.maxParticles = maxParticles;
    const geom = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.75,
      metalness: 0.05,
    });
    this.mesh = new THREE.InstancedMesh(geom, mat, maxParticles);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;

    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        color: white.clone(),
        age: 0,
        maxAge: 1,
        size: 0,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, white);
    }
  }

  emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: string | number,
    size = 0.35,
    maxAge = 0.9
  ): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxParticles;

    p.active = true;
    p.pos.set(x, y, z);
    p.vel.set(vx, vy, vz);
    p.color.set(colorHex);
    p.age = 0;
    p.maxAge = maxAge;
    p.size = size;
  }

  update(dt: number, gravity = -6): void {
    let anyUpdated = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      anyUpdated = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      p.vel.y += gravity * dt * 0.35;
      p.pos.addScaledVector(p.vel, dt);

      const t = 1 - p.age / p.maxAge;
      const s = p.size * (0.35 + 0.65 * t);
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.set(p.age * 2.2, p.age * 1.7, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, p.color);
    }

    if (anyUpdated) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }
}
