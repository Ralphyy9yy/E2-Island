import * as THREE from 'three';
import { VoxelGrid, VoxelParticleSystem } from '../voxel/VoxelBuilder';

export type VehicleType = 'bike' | 'boat' | 'jetplane';

export interface VehicleInput {
  forward: number; // -1..1
  turn: number; // -1..1
  boost: boolean;
  brake: boolean;
}

export abstract class BaseVehicle {
  abstract readonly type: VehicleType;
  abstract readonly label: string;
  readonly group = new THREE.Group();
  readonly visualPivot = new THREE.Group();
  readonly seatAnchor = new THREE.Group();
  readonly velocity = new THREE.Vector3();
  speed = 0;

  constructor() {
    this.group.add(this.visualPivot);
    this.visualPivot.add(this.seatAnchor);
  }

  abstract update(
    dt: number,
    elapsedTime: number,
    input: VehicleInput,
    particles: VoxelParticleSystem,
    getWaterHeight: (x: number, z: number, t: number) => number
  ): void;
}

export class VoxelBike extends BaseVehicle {
  readonly type: VehicleType = 'bike';
  readonly label = 'Seafoam Motorcycle';
  private wheels: THREE.Group[] = [];

  constructor() {
    super();
    this.buildMesh();
    this.seatAnchor.position.set(0, 0.65, -0.4);
  }

  private buildMesh(): void {
    const g = new VoxelGrid();
    const seafoam = '#81b1ac', shade = '#477a78', metal = '#858f90', dark = '#292c2c';
    // Sculpted fairings, separate tank, saddle, engine fins and fork tubes.
    for (let z = -13; z <= 13; z++) {
      const width = z > 8 ? 3 : z < -7 ? 3 : 4;
      const base = z < -6 ? 11 : z > 7 ? 9 : 7;
      for (let x = -width; x <= width; x++) {
        if (z > -7 && z < 7) g.box(x, 4, z, x, 7, z, Math.abs(x) === width ? shade : dark);
        g.box(x, base, z, x, base + (Math.abs(x) < width - 1 ? 2 : 0), z, seafoam);
      }
    }
    g.box(-2, 11, -8, 2, 12, -2, '#4a3831');
    g.box(-3, 10, 0, 3, 14, 5, shade);
    g.box(-2, 14, 1, 2, 15, 4, seafoam);
    for (const side of [-1, 1]) {
      for (let y = 3; y <= 7; y += 2) g.box(side * 5, y, -3, side * 3, y, 3, metal);
      for (let y = 4; y <= 13; y++) g.set(side * 2, y, 15 - Math.floor(y / 5), metal);
      g.box(side * 6, 13, 8, side * 3, 13, 8, dark);
      g.box(side * 5, 13, 9, side * 5, 14, 10, '#94c4c1');
      g.box(side * 5, 4, -13, side * 7, 6, -6, metal);
      g.box(side * 5, 4, -14, side * 7, 6, -14, dark);
      g.set(side * 6, 5, -15, '#9be8f5', true);
      g.box(side * 3, 10, 13, side * 2, 11, 13, '#e5f5ef', true);
      g.set(side * 4, 8, 7, '#de9b42');
    }
    g.box(-2, 12, 9, 2, 15, 10, '#38555d');
    g.box(-2, 11, -14, 2, 11, -14, '#e4554a', true);
    const body = g.build({ voxelSize: 0.085, colorVariation: 0.045 });
    this.visualPivot.add(body);
    for (const wheelZ of [-1.0, 1.28]) {
      const grid = new VoxelGrid();
      for (let x = -2; x <= 2; x++) for (let y = -7; y <= 7; y++) for (let z = -7; z <= 7; z++) {
        const radius = Math.hypot(y, z);
        if (radius > 7.2 || (radius > 6.5 && (y + z) % 2 === 0)) continue;
        const spoke = y === 0 || z === 0 || Math.abs(y) === Math.abs(z);
        grid.set(x, y, z, radius < 1.5 ? '#bdc2b9' : radius < 4.6 ? (spoke ? '#8a9391' : '#343c3c') : '#252829');
      }
      const wheel = grid.build({ voxelSize: 0.072, centerX: true, centerY: true, centerZ: true });
      wheel.position.set(0, 0.52, wheelZ);
      this.wheels.push(wheel);
      this.visualPivot.add(wheel);
    }
  }

  update(
    dt: number,
    _elapsedTime: number,
    input: VehicleInput,
    particles: VoxelParticleSystem
  ): void {
    const maxSpeed = input.boost ? 34 : 25;
    const accel = 32;
    const drag = 6.5;

    if (input.forward !== 0) {
      this.speed += input.forward * accel * dt;
    } else {
      this.speed = THREE.MathUtils.lerp(this.speed, 0, Math.min(1, drag * dt));
    }
    if (input.brake) {
      this.speed = THREE.MathUtils.lerp(this.speed, 0, Math.min(1, 10 * dt));
    }
    this.speed = THREE.MathUtils.clamp(this.speed, -10, maxSpeed);

    const turnFactor = Math.min(1, Math.abs(this.speed) / 5) / (1 + Math.abs(this.speed) / 28);
    for (const wheel of this.wheels) wheel.rotation.x += this.speed * dt / 0.52;
    const dirSign = this.speed >= -0.2 ? 1 : -1;
    this.group.rotation.y += input.turn * 2.5 * turnFactor * dirSign * dt;

    // Lean into corners (negative Z rotation leans left when turning left)
    const targetLean = -input.turn * 0.34 * Math.min(1, Math.abs(this.speed) / 14);
    this.visualPivot.rotation.z = THREE.MathUtils.lerp(this.visualPivot.rotation.z, targetLean, 1 - Math.exp(-9 * dt));

    // Emit twin thruster boost flames (cyan/orange) or tire dust cubes
    if (Math.abs(this.speed) > 5 && Math.random() < 0.85) {
      const rotY = this.group.rotation.y;
      if (input.boost) {
        for (const side of [-0.52, 0.52]) {
          const back = new THREE.Vector3(side, 0.35, -1.45).applyAxisAngle(
            new THREE.Vector3(0, 1, 0),
            rotY
          );
          particles.emit(
            this.group.position.x + back.x,
            this.group.position.y + back.y,
            this.group.position.z + back.z,
            (Math.random() - 0.5) * 1.2,
            0.3 + Math.random() * 0.6,
            (Math.random() - 0.5) * 1.2,
            Math.random() < 0.55 ? 0x38bdf8 : 0xfb923c,
            0.32,
            0.42
          );
        }
      } else {
        const back = new THREE.Vector3(0, 0.2, -1.2).applyAxisAngle(
          new THREE.Vector3(0, 1, 0),
          rotY
        );
        particles.emit(
          this.group.position.x + back.x + (Math.random() - 0.5) * 0.3,
          this.group.position.y + 0.2,
          this.group.position.z + back.z + (Math.random() - 0.5) * 0.3,
          (Math.random() - 0.5) * 2,
          1.2 + Math.random() * 1.5,
          (Math.random() - 0.5) * 2,
          0xd6d3d1,
          0.26,
          0.55
        );
      }
    }
  }
}

export class VoxelBoat extends BaseVehicle {
  readonly type: VehicleType = 'boat';
  readonly label = 'Coastal Runabout';

  constructor() {
    super();
    this.buildMesh();
    this.seatAnchor.position.set(0, 0.65, -0.2);
  }

  private buildMesh(): void {
    const g = new VoxelGrid();
    // Open cockpit inside a tapered hull, with a raised gunwale and teak deck.
    for (let z = -22; z <= 25; z++) {
      const half = z > 10 ? Math.max(1, Math.round(9 * (26 - z) / 16)) : z < -18 ? 7 : 9;
      for (let y = -3; y <= 5; y++) {
        const width = Math.max(0, half - Math.max(0, 1 - y));
        for (let x = -width; x <= width; x++) {
          const edge = Math.abs(x) >= width - 1;
          if (y <= 0 || edge || z > 12 || z < -19) {
            g.set(x, y, z, y === 0 && !edge ? (x % 3 === 0 ? '#8b6849' : '#bf9770')
              : y === 5 ? '#e6e6dc' : y === 2 ? '#498b8b' : '#cbd6d1');
          }
        }
      }
    }
    for (const side of [-5, 5]) {
      g.box(side - 2, 1, -11, side + 2, 3, -5, '#d7c5a0');
      g.box(side - 2, 4, -12, side + 2, 7, -11, '#e7dcc5');
      g.box(side - 2, 3, 0, side + 2, 6, 4, '#43565a');
    }
    g.box(-7, 6, 7, 7, 9, 7, '#9cbfc2');
    g.box(-7, 6, 7, -7, 10, 7, '#dce2dd');
    g.box(7, 6, 7, 7, 10, 7, '#dce2dd');
    g.box(-2, -3, -25, 2, 5, -23, '#3f4c51');
    g.box(-4, -3, -26, 4, -3, -26, '#8a9999');
    g.set(-9, 5, 8, '#e85d51', true);
    g.set(9, 5, 8, '#7abe8b', true);
    this.visualPivot.add(g.build({ voxelSize: 0.105, colorVariation: 0.035 }));
  }

  update(
    dt: number,
    elapsedTime: number,
    input: VehicleInput,
    particles: VoxelParticleSystem,
    getWaterHeight: (x: number, z: number, t: number) => number
  ): void {
    const maxSpeed = input.boost ? 28 : 20;
    const accel = 18;
    const drag = 2.6;

    if (input.forward !== 0) {
      this.speed += input.forward * accel * dt;
    } else {
      this.speed = THREE.MathUtils.lerp(this.speed, 0, Math.min(1, drag * dt));
    }
    this.speed = THREE.MathUtils.clamp(this.speed, -8, maxSpeed);

    // Smooth water drifting turn
    if (input.brake) this.speed *= Math.exp(-4 * dt);
    this.group.rotation.y += input.turn * 1.2 * Math.min(1, Math.abs(this.speed) / 4) * Math.sign(this.speed) * dt;

    // Buoyancy on ocean surface + gentle pitch/roll bobbing
    const waterY = getWaterHeight(this.group.position.x, this.group.position.z, elapsedTime);
    this.group.position.y = THREE.MathUtils.lerp(this.group.position.y, waterY + 0.12, 1 - Math.exp(-5 * dt));

    const yaw = this.group.rotation.y;
    const sample = (side: number, length: number) => getWaterHeight(
      this.group.position.x + Math.cos(yaw) * side + Math.sin(yaw) * length,
      this.group.position.z - Math.sin(yaw) * side + Math.cos(yaw) * length, elapsedTime);
    const targetRoll = Math.atan2(sample(1, 0) - sample(-1, 0), 2)
      - input.turn * 0.14 * Math.min(1, Math.abs(this.speed) / 12);
    const targetPitch = -Math.atan2(sample(0, 2) - sample(0, -2), 4)
      - Math.min(0.12, Math.max(-0.05, this.speed * 0.005));
    const follow = 1 - Math.exp(-4 * dt);
    this.visualPivot.rotation.z = THREE.MathUtils.lerp(this.visualPivot.rotation.z, targetRoll, follow);
    this.visualPivot.rotation.x = THREE.MathUtils.lerp(this.visualPivot.rotation.x, targetPitch, follow);

    // Blocky white foam wake trail
    if (Math.abs(this.speed) > 3 && Math.random() < 0.85) {
      for (const side of [-0.65, 0.65]) {
        const wakeOffset = new THREE.Vector3(side, 0, -2.4).applyAxisAngle(
          new THREE.Vector3(0, 1, 0),
          this.group.rotation.y
        );
        particles.emit(
          this.group.position.x + wakeOffset.x + (Math.random() - 0.5) * 0.3,
          waterY + 0.12,
          this.group.position.z + wakeOffset.z + (Math.random() - 0.5) * 0.3,
          (Math.random() - 0.5) * 1.4,
          0.6 + Math.random() * 0.8,
          (Math.random() - 0.5) * 1.4,
          0xf8fafc,
          0.42,
          0.95
        );
      }
    }
  }
}

export class VoxelJetplane extends BaseVehicle {
  readonly type: VehicleType = 'jetplane';
  readonly label = 'Twin-engine Jet';


  pitch = 0;
  yaw = 0;
  roll = 0;

  constructor() {
    super();
    this.buildMesh();
    this.seatAnchor.position.set(0, -0.65, 0.85);
  }

  private buildMesh(): void {
    const g = new VoxelGrid();
    // A true twin-engine jet: elliptical fuselage, swept wings and tailplanes.
    for (let z = -28; z <= 33; z++) {
      const taper = Math.min(1, (34 - z) / 13, (z + 29) / 12);
      const width = Math.max(1, Math.round(5 * taper));
      for (let x = -width; x <= width; x++) for (let y = -3; y <= 5; y++) {
        if ((x / width) ** 2 + ((y - 1) / 4.5) ** 2 <= 1.2)
          g.set(x, y, z, y < 0 ? '#7d969f' : y < 2 ? '#3d7d92' : '#d8e3df');
      }
    }
    for (let z = 1; z <= 14; z++) {
      const width = Math.max(1, Math.round(3 * Math.sin((z / 16) * Math.PI)));
      g.box(-width, 5, z, width, 7, z, '#456e7f');
      if (z % 5 === 0) g.box(-width, 7, z, width, 7, z, '#a2b5b4');
    }
    for (const side of [-1, 1]) {
      for (let x = 4; x <= 29; x++) {
        const sweep = -Math.round(x * 0.45);
        g.box(side * x, 0, sweep - 5, side * x, x > 26 ? 2 : 0, sweep + 5, x > 26 ? '#417c92' : '#d0dcd9');
      }
      for (let x = 3; x <= 12; x++) g.box(side * x, 2, -24 - Math.round(x / 3), side * x, 2, -20 - Math.round(x / 3), '#c5d5d5');
      for (let z = -15; z <= -4; z++) for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) {
        if (x * x + y * y <= 10) g.set(side * 11 + x, y - 2, z, z === -15 ? '#343d44' : '#7f9aa2');
      }
      g.box(side * 11 - 1, -3, -16, side * 11 + 1, -1, -16, '#89cfe5', true);
      g.set(side * 29, 2, -12, side < 0 ? '#e76955' : '#8bca97', true);
    }
    for (let y = 3; y <= 13; y++) g.box(0, y, -26, 0, y, -18 - Math.floor(y / 2), '#39758e');
    this.visualPivot.add(g.build({ voxelSize: 0.12, colorVariation: 0.025, metalness: 0.3, roughness: 0.48 }));
  }

  update(
    dt: number,
    _elapsedTime: number,
    input: VehicleInput,
    particles: VoxelParticleSystem
  ): void {

    // Throttle: Space = boost, Shift = decelerate
    const targetSpeed = input.boost ? 48 : input.brake ? 0 : 28;
    this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, 2.2 * dt);

    // W/S = pitch (negative X rotation pitches nose UP), A/D = yaw + bank roll
    this.pitch = THREE.MathUtils.clamp(this.pitch - input.forward * 1.4 * dt, -0.75, 0.75);
    if (input.forward === 0) {
      this.pitch = THREE.MathUtils.lerp(this.pitch, 0, 1.5 * dt);
    }

    this.yaw += input.turn * 0.85 * Math.min(1, this.speed / 20) * dt;
    const targetRoll = -input.turn * 0.65;
    this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, 4.5 * dt);

    const euler = new THREE.Euler(this.pitch, this.yaw, this.roll, 'YXZ');
    this.group.quaternion.setFromEuler(euler);

    // Forward flight vector
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
    this.velocity.copy(forward).multiplyScalar(this.speed);

    // Jet contrail & thruster particles
    if (Math.random() < (input.boost ? 0.95 : 0.6)) {
      const exhaust = new THREE.Vector3(0, 0.45, -2.3).applyQuaternion(this.group.quaternion);
      particles.emit(
        this.group.position.x + exhaust.x,
        this.group.position.y + exhaust.y,
        this.group.position.z + exhaust.z,
        (Math.random() - 0.5) * 1.2,
        (Math.random() - 0.5) * 1.2,
        (Math.random() - 0.5) * 1.2,
        input.boost ? 0x22d3ee : 0xf8fafc,
        input.boost ? 0.48 : 0.32,
        0.65
      );
    }
  }
}
