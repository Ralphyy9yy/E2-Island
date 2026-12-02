import * as THREE from 'three';
import { createOcean, waterHeight } from './Ocean';
import type { Water } from 'three/addons/objects/Water.js';
import { VoxelGrid, VoxelParticleSystem } from '../voxel/VoxelBuilder';

export interface StaticBoxCollider {
  cx: number;
  cy: number;
  cz: number;
  hx: number;
  hy: number;
  hz: number;
  tag: 'ground' | 'road' | 'building' | 'dock' | 'runway' | 'sky_island';
}

export interface WaterfallSource {
  x: number;
  topY: number;
  z: number;
}

export class E2Island {
  readonly group = new THREE.Group();
  readonly colliders: StaticBoxCollider[] = [];
  readonly arcadeZone = new THREE.Box3(
    new THREE.Vector3(-16, 1.5, -4),
    new THREE.Vector3(-8, 6, 12)
  );
  readonly skyIslandBoxes: THREE.Box3[] = [];

  private oceanMesh!: Water;
  private clouds: { mesh: THREE.Group; speed: number }[] = [];
  private windmillBlades: THREE.Group[] = [];
  private airship!: THREE.Group;
  private waterfallMeshes: { mesh: THREE.Mesh; maxY: number }[] = [];
  private waterfallSources: WaterfallSource[] = [];
  private arcadeBeacon!: THREE.Mesh;

  constructor() {
    this.buildOcean();
    this.buildTerrainAndMainStreet();
    this.buildStoneBridge();
    this.buildWelcomeArch();
    this.buildArcade();
    this.buildStorefrontsAndCafes();
    this.buildHarborAndDocks();
    this.buildAirstrip();
    this.buildTreesBannersAndLamps();
    this.buildCloudsAndAirship();
    this.buildSkyIslandsAndCitadel();
    this.buildStreetDetails();
  }

  private addCollider(
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number,
    tag: StaticBoxCollider['tag']
  ): void {
    this.colliders.push({
      cx: (minX + maxX) * 0.5,
      cy: (minY + maxY) * 0.5,
      cz: (minZ + maxZ) * 0.5,
      hx: (maxX - minX) * 0.5,
      hy: (maxY - minY) * 0.5,
      hz: (maxZ - minZ) * 0.5,
      tag,
    });
  }

  private buildOcean(): void {
    this.oceanMesh = createOcean();
    this.group.add(this.oceanMesh);

    const floorGeom = new THREE.PlaneGeometry(920, 920);
    floorGeom.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshBasicMaterial({ color: 0x164e63 });
    const floor = new THREE.Mesh(floorGeom, floorMat);
    floor.position.y = -4;
    this.group.add(floor);
  }

  private buildTerrainAndMainStreet(): void {
    // Sandy outer beach base
    const beachGeom = new THREE.BoxGeometry(152, 2.2, 136);
    const beachMat = new THREE.MeshStandardMaterial({ color: 0xf3d999, roughness: 0.9 });
    const beach = new THREE.Mesh(beachGeom, beachMat);
    beach.position.set(0, 0.1, -2);
    beach.receiveShadow = true;
    beach.castShadow = true;
    this.group.add(beach);
    this.addCollider(-76, -1, -70, 76, 1.2, 66, 'ground');

    // Main lush green island plateau
    const grassGeom = new THREE.BoxGeometry(136, 0.8, 120);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x65a34e, roughness: 0.88 });
    const grass = new THREE.Mesh(grassGeom, grassMat);
    grass.position.set(0, 1.6, -2);
    grass.receiveShadow = true;
    grass.castShadow = true;
    this.group.add(grass);
    this.addCollider(-68, 1.2, -62, 68, 2.0, 58, 'ground');

    // Three shallow grass terraces connect the beach to the plateau. The old
    // 0.8m vertical lip exceeded the controller's 0.55m step allowance and
    // trapped riders below it. Each visible terrace has a matching collider.
    const terraceMaterial = new THREE.MeshStandardMaterial({ color: 0x65a34e, roughness: 0.9 });
    for (let ring = 1; ring <= 3; ring++) {
      const innerX = 68 + (ring - 1) * 1.25;
      const innerZ = 60 + (ring - 1) * 1.25;
      const outerX = innerX + 1.25;
      const outerZ = innerZ + 1.25;
      const top = 2 - ring * 0.2;
      const strips = [
        [-outerX, -outerZ - 2, -innerX, outerZ - 2],
        [innerX, -outerZ - 2, outerX, outerZ - 2],
        [-innerX, -outerZ - 2, innerX, -innerZ - 2],
        [-innerX, innerZ - 2, innerX, outerZ - 2],
      ];
      for (const [minX, minZ, maxX, maxZ] of strips) {
        const terrace = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, top - 1.2, maxZ - minZ), terraceMaterial);
        terrace.position.set((minX + maxX) / 2, (top + 1.2) / 2, (minZ + maxZ) / 2);
        terrace.receiveShadow = true;
        terrace.castShadow = true;
        this.group.add(terrace);
        this.addCollider(minX, 1.2, minZ, maxX, top, maxZ, 'ground');
      }
    }

    // End at the bridge seam so both decks never draw on the same plane.
    const roadBase = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.12, 114),
      new THREE.MeshStandardMaterial({ color: 0x8c857b, roughness: 0.88 })
    );
    roadBase.position.set(0, 2.04, -1);
    roadBase.receiveShadow = true;
    this.group.add(roadBase);
    this.addCollider(-10, 1.9, -58, 10, 2.1, 58, 'road');

    // Instanced cobblestone tiles along Main Street for crisp voxel stone texture
    const tileGeom = new THREE.BoxGeometry(0.72, 0.09, 0.53);
    const tileMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const cols = 26;
    const rows = 189;
    const cobble = new THREE.InstancedMesh(tileGeom, tileMat, cols * rows);
    cobble.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const stonePalette = [
      new THREE.Color('#a8a29e'),
      new THREE.Color('#9ca3af'),
      new THREE.Color('#948d84'),
      new THREE.Color('#b5afa6'),
    ];
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const stagger = (r % 2) * 0.5;
        dummy.position.set(-9.65 + c * 0.75 + stagger * 0.35, 2.11 + Math.sin(r * 13 + c * 7) * 0.012, -57.5 + r * 0.6);
        dummy.updateMatrix();
        cobble.setMatrixAt(idx, dummy.matrix);
        cobble.setColorAt(idx, stonePalette[(r * 7 + c * 3) % stonePalette.length]);
        idx++;
      }
    }
    this.group.add(cobble);

    // Raised stone sidewalks on both sides
    const swMat = new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.82 });
    for (const sx of [-12.5, 12.5]) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(5, 0.22, 116), swMat);
      sw.position.set(sx, 2.11, 0);
      sw.receiveShadow = true;
      sw.castShadow = true;
      this.group.add(sw);
      this.addCollider(sx - 2.5, 1.9, -58, sx + 2.5, 2.22, 58, 'road');
    }
  }

  private buildStoneBridge(): void {
    // Southern stone voxel bridge with balustrades (z = 56..78) leading into Main Street
    const grid = new VoxelGrid();
    const stone = '#a8a29e';
    const stoneDark = '#78716c';
    const stoneLight = '#d6d3cd';

    // Bridge deck (width 20 voxels * 0.9 = 18m, length 26 voxels * 0.9 = 23.4m)
    grid.box(0, 1, 0, 20, 2, 26, stone);
    grid.box(1, 2, 0, 19, 2, 26, stoneLight);
    // Arch support pillars in water
    for (const pz of [4, 14, 24]) {
      grid.box(0, -3, pz, 2, 1, pz + 2, stoneDark);
      grid.box(18, -3, pz, 20, 1, pz + 2, stoneDark);
    }
    // Stone balustrade railings on left & right
    for (let z = 0; z <= 26; z++) {
      const isPost = z % 3 === 0;
      grid.box(0, 3, z, 0, isPost ? 5 : 4, z, isPost ? stoneLight : stone);
      grid.box(20, 3, z, 20, isPost ? 5 : 4, z, isPost ? stoneLight : stone);
    }

    const bridge = grid.build({ voxelSize: 0.9, centerX: true });
    // Top of y=2 voxel is 2.7m -> position.y = -0.60 aligns deck top at y = 2.10m (flush with Main Street)
    bridge.position.set(0, -0.6, 56);
    this.group.add(bridge);

    // Walkable bridge deck & side railings colliders
    this.addCollider(-9, 1.0, 56, 9, 2.1, 79.4, 'road');
    this.addCollider(-9.5, 2.0, 56, -8.3, 4.4, 79.4, 'building');
    this.addCollider(8.3, 2.0, 56, 9.5, 4.4, 79.4, 'building');
  }

  private buildWelcomeArch(): void {
    // Grand stone & timber "E2 WORLD" archway with voxel Earth globe crest
    const grid = new VoxelGrid();
    const stone = '#d6d3cd';
    const stoneTrim = '#a8a29e';
    const wood = '#78350f';
    const glowGold = '#fde047';
    const globeBlue = '#38bdf8';
    const globeGreen = '#4ade80';

    // Left & Right Stone Pillars
    grid.box(-23, 0, -1, -19, 15, 1, stone);
    grid.box(-24, 0, -2, -18, 2, 2, stoneTrim);
    grid.box(-24, 14, -2, -18, 16, 2, stoneTrim);
    grid.set(-21, 17, 0, glowGold, true); // Pillar lantern

    grid.box(19, 0, -1, 23, 15, 1, stone);
    grid.box(18, 0, -2, 24, 2, 2, stoneTrim);
    grid.box(18, 14, -2, 24, 16, 2, stoneTrim);
    grid.set(21, 17, 0, glowGold, true); // Pillar lantern

    // Timber arch beam
    grid.box(-22, 15, -2, 22, 22, 2, wood);
    grid.box(-23, 14, -2, 23, 14, 2, stoneTrim);
    grid.box(-20, 23, -1, 20, 23, 1, stoneTrim);

    // Pixel Earth/Globe Crest at top center
    grid.box(-3, 24, -1, 3, 28, 1, globeBlue);
    grid.box(-2, 25, -1, 0, 27, 1, globeGreen);
    grid.box(1, 24, -1, 2, 26, 1, globeGreen);

    // Glowing golden "E2 WORLD" pixel letters on front (+Z = 2) and back (-Z = -2)
    const signRows = [
      'EEE.222...W...W..OOO..RRR..L....DDD.',
      'E.....2...W...W.O...O.R..R.L....D..D',
      'EE..222...W.W.W.O...O.RRR..L....D..D',
      'E...2.....WW.WW.O...O.R.R..L....D..D',
      'EEE.222...W...W..OOO..R..R.LLL..DDD.',
    ];
    const startX = -18;
    const startY = 20;
    for (let r = 0; r < signRows.length; r++) {
      const row = signRows[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c] === '.') continue;
        grid.set(startX + c, startY - r, 2, glowGold, true);
        grid.set(startX + c, startY - r, -2, glowGold, true);
      }
    }

    const archMesh = grid.build({ voxelSize: 0.5 });
    archMesh.position.set(0, 2.0, 44);
    this.group.add(archMesh);

    this.addCollider(-12, 2, 43, -9.2, 10, 45, 'building');
    this.addCollider(9.2, 2, 43, 12, 10, 45, 'building');
  }

  private buildArcade(): void {
    // Retro Arcade matching reference frame_09: giant gamepad on roof, neon pink/cyan marquee, striped awning
    const grid = new VoxelGrid();
    const wall = '#1e293b';
    const roof = '#334155';
    const neonPink = '#ec4899';
    const neonCyan = '#22d3ee';
    const neonYellow = '#facc15';
    const interior = '#3b0764';

    // Main building
    grid.box(0, 0, 0, 17, 12, 21, wall);
    grid.box(-1, 12, -1, 18, 13, 22, roof);

    // Glowing purple arcade interior + neon doorway (+X = 17)
    grid.box(14, 0, 6, 17, 6, 15, interior, true);
    for (let y = 0; y <= 6; y++) {
      grid.set(17, y, 5, neonCyan, true);
      grid.set(17, y, 16, neonPink, true);
    }
    grid.box(17, 6, 5, 17, 6, 16, neonPink, true);

    // Orange & white striped awning above doorway
    for (let z = 4; z <= 17; z++) {
      const col = z % 2 === 0 ? '#f97316' : '#ffffff';
      grid.box(18, 7, z, 20, 7, z, col);
      grid.box(20, 6, z, 20, 6, z, col);
    }

    // Neon Pink & Cyan Marquee frame with pixel controller icon
    grid.box(18, 8, 3, 18, 13, 18, '#0f172a');
    for (let z = 3; z <= 18; z++) {
      grid.set(18, 8, z, neonPink, true);
      grid.set(18, 13, z, neonCyan, true);
    }
    for (let y = 8; y <= 13; y++) {
      grid.set(18, y, 3, neonPink, true);
      grid.set(18, y, 18, neonCyan, true);
    }
    // D-pad & colorful buttons inside marquee
    grid.set(18, 11, 6, '#ffffff', true);
    grid.box(18, 10, 5, 18, 10, 7, '#ffffff', true);
    grid.set(18, 9, 6, '#ffffff', true);
    grid.set(18, 11, 14, neonYellow, true);
    grid.set(18, 10, 15, neonPink, true);
    grid.set(18, 9, 14, neonCyan, true);
    grid.set(18, 10, 13, '#4ade80', true);

    // Giant Voxel Game Controller on the roof!
    grid.box(12, 14, 5, 15, 20, 16, '#18181b');
    grid.box(12, 13, 4, 15, 16, 7, '#27272a'); // left grip
    grid.box(12, 13, 14, 15, 16, 17, '#27272a'); // right grip
    // Controller D-pad & colored buttons
    grid.box(16, 17, 6, 16, 17, 8, '#cbd5e1');
    grid.box(16, 16, 7, 16, 18, 7, '#cbd5e1');
    grid.set(16, 18, 14, neonYellow, true);
    grid.set(16, 17, 15, '#ef4444', true);
    grid.set(16, 16, 14, '#4ade80', true);
    grid.set(16, 17, 13, '#38bdf8', true);

    const arcadeGroup = grid.build({ voxelSize: 0.75 });
    arcadeGroup.position.set(-29, 2.0, -4);
    this.group.add(arcadeGroup);
    this.addCollider(-29, 2, -4, -15.5, 13, 12.5, 'building');

    // Interactive Arcade Proximity Pad
    const padGeom = new THREE.BoxGeometry(6.5, 0.12, 12);
    const padMat = new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.4 });
    this.arcadeBeacon = new THREE.Mesh(padGeom, padMat);
    this.arcadeBeacon.position.set(-12, 2.18, 4);
    this.group.add(this.arcadeBeacon);
  }

  private buildStorefrontsAndCafes(): void {
    const stores = [
      { x: -27, z: -26, w: 12, h: 10, d: 14, body: '#e7e5e4', roof: '#475569', sign: '#f59e0b' },
      { x: -27, z: 20, w: 12, h: 9, d: 14, body: '#fef3c7', roof: '#78350f', sign: '#ec4899' },
      { x: 16, z: -24, w: 12, h: 11, d: 14, body: '#e2e8f0', roof: '#334155', sign: '#38bdf8' },
      { x: 16, z: -2, w: 12, h: 10, d: 16, body: '#14b8a6', roof: '#334155', sign: '#fde047' }, // Courier HQ
      { x: 16, z: 22, w: 12, h: 8, d: 14, body: '#fde68a', roof: '#92400e', sign: '#f97316' },
    ];

    for (const s of stores) {
      const grid = new VoxelGrid();
      const vw = Math.round(s.w);
      const vh = Math.round(s.h);
      const vd = Math.round(s.d);
      grid.box(0, 0, 0, vw - 1, vh - 1, vd - 1, s.body);
      grid.box(-1, vh, -1, vw, vh, vd, s.roof);
      grid.box(0, vh + 1, 0, vw - 1, vh + 1, vd - 1, s.roof);

      const faceX = s.x < 0 ? vw - 1 : 0;
      const midZ = Math.floor(vd / 2);
      grid.box(faceX, 0, midZ - 1, faceX, 3, midZ + 1, '#1e293b');
      grid.box(faceX, 2, 2, faceX, 4, 4, '#fef08a', true);
      grid.box(faceX, 2, vd - 5, faceX, 4, vd - 3, '#fef08a', true);
      grid.box(faceX, vh - 3, 3, faceX, vh - 2, vd - 4, s.sign, true);

      const mesh = grid.build({ voxelSize: 0.9 });
      mesh.position.set(s.x, 2.0, s.z);
      this.group.add(mesh);

      this.addCollider(
        s.x,
        2.0,
        s.z,
        s.x + vw * 0.9,
        2.0 + (vh + 2) * 0.9,
        s.z + vd * 0.9,
        'building'
      );
    }

    // Outdoor Cafe Umbrellas along sidewalks
    const makeUmbrella = (stripeColor: string) => {
      const g = new VoxelGrid();
      g.box(2, 0, 2, 2, 4, 2, '#78350f'); // pole
      for (let x = 0; x <= 4; x++) {
        for (let z = 0; z <= 4; z++) {
          g.set(x, 4, z, (x + z) % 2 === 0 ? stripeColor : '#ffffff');
        }
      }
      g.box(1, 5, 1, 3, 5, 3, stripeColor);
      return g.build({ voxelSize: 0.55, centerX: true, centerZ: true });
    };

    const orangeUmbrella = makeUmbrella('#f97316');
    const cyanUmbrella = makeUmbrella('#38bdf8');
    const cafeSpots: [number, number, boolean][] = [
      [-13.5, 16, true],
      [-13.5, -14, false],
      [13.5, 16, false],
      [13.5, -14, true],
    ];
    for (const [ux, uz, isOrange] of cafeSpots) {
      const u = (isOrange ? orangeUmbrella : cyanUmbrella).clone();
      u.position.set(ux, 2.2, uz);
      this.group.add(u);
    }
  }

  private buildHarborAndDocks(): void {
    const grid = new VoxelGrid();
    const wood = '#92400e';
    const plank = '#d97706';
    const post = '#78350f';

    grid.box(0, 2, 0, 10, 2, 24, plank);
    grid.box(0, 1, 0, 10, 1, 24, wood);
    grid.box(11, 2, 14, 22, 2, 20, plank);

    for (let z = 2; z <= 24; z += 6) {
      grid.box(0, -3, z, 0, 3, z, post);
      grid.box(10, -3, z, 10, 3, z, post);
    }
    grid.box(22, -3, 14, 22, 3, 14, post);
    grid.box(22, -3, 20, 22, 3, 20, post);
    grid.set(22, 4, 14, '#fde047', true);
    grid.set(22, 4, 20, '#fde047', true);

    const dockMesh = grid.build({ voxelSize: 0.85 });
    dockMesh.position.set(16, 0.0, 56);
    this.group.add(dockMesh);

    this.addCollider(16, 0, 56, 25, 2.55, 76.5, 'dock');
    this.addCollider(25, 0, 68, 35.5, 2.55, 73.5, 'dock');
  }

  private buildAirstrip(): void {
    const runwayGeom = new THREE.BoxGeometry(22, 0.16, 76);
    const runwayMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82 });
    const runway = new THREE.Mesh(runwayGeom, runwayMat);
    runway.position.set(47, 2.06, -6);
    runway.receiveShadow = true;
    this.group.add(runway);
    this.addCollider(36, 1.9, -44, 58, 2.15, 32, 'runway');

    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
    for (let z = -38; z <= 26; z += 8) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 4), stripeMat);
      s.position.set(47, 2.15, z);
      this.group.add(s);
    }

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let z = -40; z <= 28; z += 14) {
      for (const bx of [36.5, 57.5]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), beaconMat);
        b.position.set(bx, 2.35, z);
        this.group.add(b);
      }
    }
  }

  private buildTreesBannersAndLamps(): void {
    const makeTree = (leafA: string, leafB: string) => {
      const g = new VoxelGrid();
      g.box(2, 0, 2, 2, 5, 2, '#78350f');
      for (let x = -3; x <= 7; x++) {
        for (let y = 4; y <= 12; y++) {
          for (let z = -3; z <= 7; z++) {
            const dx = (x - 2) / 5, dy = (y - 8) / 4.5, dz = (z - 2) / 5;
            if (dx * dx + dy * dy + dz * dz < 0.9 + Math.sin(x * 17 + z * 9 + y * 5) * 0.13) {
              g.set(x, y, z, (x + y + z) % 4 === 0 ? leafB : leafA);
            }
          }
        }
      }
      return g.build({ voxelSize: 0.6, centerX: true, centerZ: true });
    };

    const greenTree = makeTree('#4d7c0f', '#65a30d');
    const autumnTree = makeTree('#d97706', '#f59e0b');

    const treePositions: [number, number, boolean][] = [
      [-14.5, -46, true], [-14.5, -32, false], [-14.5, 34, true], [-14.5, 48, false],
      [14.5, -46, false], [14.5, -32, true], [14.5, 36, false], [14.5, 48, true],
      [-45, -45, false], [-52, -10, true], [-48, 25, false], [-42, 46, true],
      [30, -50, false], [30, 46, true], [62, -48, false], [62, 44, false],
    ];

    for (const [tx, tz, isAutumn] of treePositions) {
      const t = (isAutumn ? autumnTree : greenTree).clone();
      t.position.set(tx, 2.0, tz);
      this.group.add(t);
      this.addCollider(tx - 0.8, 2.0, tz - 0.8, tx + 0.8, 6.5, tz + 0.8, 'building');
    }

    // Classic black streetlamps with warm glowing yellow lanterns
    const lampGrid = new VoxelGrid();
    lampGrid.box(0, 0, 0, 0, 7, 0, '#1e293b');
    lampGrid.box(-1, 7, -1, 1, 7, 1, '#1e293b');
    lampGrid.set(0, 8, 0, '#fef08a', true);
    lampGrid.set(0, 9, 0, '#1e293b');
    const lampProto = lampGrid.build({ voxelSize: 0.6, centerX: true, centerZ: true });

    for (let z = -42; z <= 36; z += 18) {
      const leftLamp = lampProto.clone();
      leftLamp.position.set(-10.5, 2.2, z);
      this.group.add(leftLamp);

      const rightLamp = lampProto.clone();
      rightLamp.position.set(10.5, 2.2, z);
      this.group.add(rightLamp);
    }

    // Hanging street banners near the Welcome Arch
    const bannerGrid = new VoxelGrid();
    bannerGrid.box(0, 0, 0, 0, 9, 0, '#1e293b');
    bannerGrid.box(1, 5, 0, 2, 8, 0, '#1d4ed8');
    bannerGrid.set(1, 7, 0, '#facc15', true);
    const bannerProto = bannerGrid.build({ voxelSize: 0.55 });
    for (const bx of [-12, 12]) {
      const b = bannerProto.clone();
      b.position.set(bx, 2.2, 50);
      if (bx > 0) b.rotation.y = Math.PI;
      this.group.add(b);
    }
  }

  private buildCloudsAndAirship(): void {
    const cloudGrid = new VoxelGrid();
    cloudGrid.box(1, 0, 1, 9, 1, 5, '#fef3c7'); // warm golden underside
    cloudGrid.box(1, 1, 1, 9, 2, 5, '#ffffff');
    cloudGrid.box(2, 3, 2, 8, 4, 4, '#ffffff');
    cloudGrid.box(0, 1, 2, 10, 1, 4, '#fffbeb');
    // Overlapping stepped lobes reproduce the reference's sculpted clouds.
    for (const [cx, cy, cz, radius] of [[3, 3, 3, 3], [7, 2, 3, 3], [5, 4, 3, 2.5]]) {
      for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) {
        if (x * x + y * y + z * z < radius * radius && cy + y >= 0) {
          cloudGrid.set(cx + x, cy + y, cz + z, y < -1 ? '#e7d6b8' : '#fff6e4');
        }
      }
    }
    const cloudProto = cloudGrid.build({
      voxelSize: 2.3,
      colorVariation: 0.02,
      centerX: true,
      centerZ: true,
      castShadow: false,
      receiveShadow: false,
    });

    for (let i = 0; i < 18; i++) {
      const c = cloudProto.clone();
      const x = (Math.sin(i * 19.3) * 0.5 + (i % 3 - 1) * 0.25) * 260;
      const y = 44 + (i % 5) * 7;
      const z = -190 + i * 22;
      c.position.set(x, y, z);
      c.scale.setScalar(0.85 + (i % 4) * 0.25);
      this.group.add(c);
      this.clouds.push({ mesh: c, speed: 1.2 + (i % 4) * 0.35 });
    }

    // Drifting Voxel Airship / Blimp
    const blimpGrid = new VoxelGrid();
    blimpGrid.box(1, 2, 0, 5, 5, 10, '#d97706');
    blimpGrid.box(2, 3, -1, 4, 4, 11, '#f59e0b');
    blimpGrid.box(2, 0, 3, 4, 1, 7, '#78350f'); // gondola
    blimpGrid.box(3, 4, -2, 3, 6, 0, '#b45309'); // tail fin
    this.airship = blimpGrid.build({ voxelSize: 0.9, centerX: true, centerZ: true });
    this.airship.position.set(-30, 68, -95);
    this.airship.rotation.y = Math.PI / 2;
    this.group.add(this.airship);
  }

  private buildSkyIslandsAndCitadel(): void {
    // 1. Left Waterfall & Windmill Sky Island
    this.createSkyIsland(-48, 38, -42, 14, true, true, false);
    // 2. Right Windmill Sky Island
    this.createSkyIsland(56, 46, -54, 13, true, true, false);
    // 3. Central Grand Sky Citadel Island
    this.createSkyIsland(0, 48, -92, 22, false, false, true);

    // Arched stone sky-bridge connecting (-48, 38, -42) toward central sky island
    const archGrid = new VoxelGrid();
    for (let i = 0; i <= 18; i++) {
      const y = Math.round(Math.sin((i / 18) * Math.PI) * 3);
      archGrid.box(i, y, 0, i, y + 1, 2, '#d6d3cd');
    }
    const skyBridge = archGrid.build({ voxelSize: 1.2 });
    skyBridge.position.set(-35, 38, -56);
    skyBridge.rotation.y = -0.7;
    this.group.add(skyBridge);
  }

  private buildStreetDetails(): void {
    // Small stone joints, timber windows, awnings and planters give the town
    // the reference's lived-in miniature scale. These are merged per facade.
    for (const [x, z, width, height, depth] of [
      [-27, -26, 12, 10, 14], [-27, 20, 12, 9, 14],
      [16, -24, 12, 11, 14], [16, -2, 12, 10, 16], [16, 22, 12, 8, 14],
    ]) {
      const g = new VoxelGrid();
      const face = x < 0 ? width * 2 : -1;
      for (let y = 1; y < height * 2; y += 5) {
        g.box(face, y, 0, face, y, depth * 2, '#b6a38a');
      }
      for (const wz of [5, depth * 2 - 6]) {
        g.box(face, 9, wz - 2, face, 15, wz + 2, '#65513c');
        g.box(face + (x < 0 ? 1 : -1), 10, wz - 1, face + (x < 0 ? 1 : -1), 14, wz + 1, '#b6d3d0');
        g.box(face + (x < 0 ? 2 : -2), 12, wz - 2, face + (x < 0 ? 2 : -2), 12, wz + 2, '#65513c');
      }
      const out = x < 0 ? 1 : -1;
      for (let az = 3; az <= depth * 2 - 3; az++) {
        for (let ax = 1; ax <= 5; ax++) {
          g.set(face + ax * out, 8 - Math.floor(ax / 3), az, az % 4 < 2 ? '#3f8582' : '#f7ead3');
        }
      }
      for (const pz of [2, depth * 2 - 2]) {
        g.box(face + out * 3, 0, pz - 1, face + out * 5, 2, pz + 1, '#a66340');
        g.box(face + out * 3, 3, pz - 1, face + out * 5, 4, pz + 1, '#577d39');
        g.set(face + out * 4, 5, pz, '#e8b64e');
      }
      const facade = g.build({ voxelSize: 0.45, colorVariation: 0.09 });
      facade.position.set(x, 2.0, z);
      this.group.add(facade);
    }

    const detail = new VoxelGrid();
    for (let i = 0; i < 110; i++) {
      const x = Math.round(Math.sin(i * 37.7) * 130);
      const z = Math.round(Math.cos(i * 13.3) * 110);
      if (Math.abs(x) < 33 || (x > 65 && x < 120)) continue;
      detail.box(x, 0, z, x, 2 + i % 3, z, '#66863a');
      if (i % 3 === 0) detail.set(x, 4, z, i % 2 ? '#dc9945' : '#ece0ac');
    }
    const plants = detail.build({ voxelSize: 0.45 });
    plants.position.y = 2;
    this.group.add(plants);
  }

  private createSkyIsland(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    hasWaterfall: boolean,
    hasWindmill: boolean,
    hasCitadel: boolean
  ): void {
    const grid = new VoxelGrid();
    for (let x = -radius; x <= radius; x++) {
      for (let z = -radius; z <= radius; z++) {
        const dist = Math.sqrt(x * x + z * z);
        if (dist <= radius) {
          grid.set(x, 0, z, '#65a34e');
          const depth = Math.max(2, Math.round((1 - dist / radius) * 10));
          for (let y = -1; y >= -depth; y--) {
            grid.set(x, y, z, y === -1 ? '#78350f' : y % 2 === 0 ? '#78716c' : '#a8a29e');
          }
          // Hanging green vines around rim
          if (dist > radius - 1.4 && (x + z) % 4 === 0) {
            for (let vy = -1; vy >= -5; vy--) {
              grid.set(x, vy, z, '#4d7c0f');
            }
          }
        }
      }
    }

    // Lush voxel trees on sky island
    for (const [tx, tz] of [[-radius * 0.45, -2], [radius * 0.45, 3]]) {
      const ix = Math.round(tx);
      const iz = Math.round(tz);
      grid.box(ix, 1, iz, ix, 4, iz, '#78350f');
      grid.box(ix - 2, 4, iz - 2, ix + 2, 6, iz + 2, '#4d7c0f');
    }

    if (hasCitadel) {
      // Grand White-Stone & Blue-Spire Citadel Castle
      const wall = '#e7e5e4';
      const spire = '#1d4ed8';
      const trim = '#94a3b8';
      grid.box(-8, 1, -6, 8, 9, 6, wall);
      grid.box(-9, 9, -7, 9, 10, 7, trim);
      // Twin tall towers with blue roofs
      for (const tx of [-7, 7]) {
        grid.box(tx - 2, 1, -3, tx + 2, 16, 3, wall);
        grid.box(tx - 2, 17, -2, tx + 2, 19, 2, spire);
        grid.box(tx - 1, 20, -1, tx + 1, 22, 1, spire);
        grid.set(tx, 23, 0, '#38bdf8', true);
      }
      // Central tall keep spire
      grid.box(-3, 10, -3, 3, 20, 3, wall);
      grid.box(-2, 21, -2, 2, 24, 2, spire);
      grid.box(-1, 25, -1, 1, 27, 1, spire);
      grid.set(0, 28, 0, '#fde047', true);
    }

    if (hasWindmill) {
      // Windmill tower
      grid.box(-1, 1, -1, 1, 8, 1, '#e7e5e4');
      grid.box(-1, 9, -1, 1, 10, 1, '#78350f');
    }

    const mesh = grid.build({ voxelSize: 1.0 });
    mesh.position.set(cx, cy, cz);
    this.group.add(mesh);

    if (hasWindmill) {
      const bladesGrid = new VoxelGrid();
      bladesGrid.box(-6, 0, 0, 6, 0, 0, '#fef3c7');
      bladesGrid.box(0, -6, 0, 0, 6, 0, '#fef3c7');
      const blades = bladesGrid.build({ voxelSize: 0.75, centerX: true, centerY: true, centerZ: true });
      blades.position.set(cx, cy + 7.5, cz + 2.2);
      this.group.add(blades);
      this.windmillBlades.push(blades);
    }

    this.skyIslandBoxes.push(
      new THREE.Box3(
        new THREE.Vector3(cx - radius, cy - 2, cz - radius),
        new THREE.Vector3(cx + radius, cy + 16, cz + radius)
      )
    );

    this.addCollider(
      cx - radius * 0.88,
      cy - 3,
      cz - radius * 0.88,
      cx + radius * 0.88,
      cy + 1.0,
      cz + radius * 0.88,
      'sky_island'
    );

    if (hasWaterfall) {
      const wfX = cx + radius - 1;
      const wfZ = cz;
      this.waterfallSources.push({ x: wfX, topY: cy, z: wfZ });

      const wfMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 0.28,
        roughness: 0.18,
        transparent: true,
        opacity: 0.82,
      });
      const wfGeom = new THREE.BoxGeometry(2.4, 3.2, 2.4);
      for (let y = 1; y < cy; y += 3.0) {
        const block = new THREE.Mesh(wfGeom, wfMat);
        block.position.set(wfX + Math.sin(y) * 0.12, y, wfZ);
        this.group.add(block);
        this.waterfallMeshes.push({ mesh: block, maxY: cy });
      }
    }
  }

  update(dt: number, elapsedTime: number, particles: VoxelParticleSystem): void {
    this.oceanMesh.material.uniforms.time.value = elapsedTime;

    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 240) {
        c.mesh.position.x = -240;
      }
    }

    for (const b of this.windmillBlades) {
      b.rotation.z += dt * 1.1;
    }

    if (this.airship) {
      this.airship.position.x = Math.sin(elapsedTime * 0.08) * 95;
      this.airship.position.y = 68 + Math.sin(elapsedTime * 0.9) * 1.2;
    }

    for (const wf of this.waterfallMeshes) {
      wf.mesh.position.y -= dt * 14;
      if (wf.mesh.position.y < 0) {
        wf.mesh.position.y += wf.maxY;
      }
    }

    if (Math.random() < 0.7) {
      for (const src of this.waterfallSources) {
        particles.emit(
          src.x + (Math.random() - 0.5) * 3.4,
          0.4,
          src.z + (Math.random() - 0.5) * 3.4,
          (Math.random() - 0.5) * 4,
          2 + Math.random() * 3.2,
          (Math.random() - 0.5) * 4,
          0xf0f9ff,
          0.65,
          0.8
        );
      }
    }

    const mat = this.arcadeBeacon.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.3 + Math.sin(elapsedTime * 3.5) * 0.15;
  }

  getWaterHeightAt(x: number, z: number, elapsedTime: number): number {
    return waterHeight(x, z, elapsedTime);
  }
}


