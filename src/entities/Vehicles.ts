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
  readonly label = 'Voxel Bike';

  constructor() {
    super();
    this.buildMesh();
    this.seatAnchor.position.set(0, 0.72, -0.05);
  }

  private buildMesh(): void {
    const grid = new VoxelGrid();
    const teal = '#5fa8a3';
    const tealDark = '#3f7d7a';
    const rim = '#64748b';
    const tire = '#18181b';
    const seat = '#78350f';
    const dark = '#27272a';
    const headlight = '#67e8f9';
    const thrusterGlow = '#38bdf8';

    // Fine stepped circular tires, inset metal hubs and individual tread blocks.
    for (const wheelZ of [-1.08, 1.32]) {
      const wheelGrid = new VoxelGrid();
      for (let x = -2; x <= 2; x++) {
        for (let y = -7; y <= 7; y++) {
          for (let z = -7; z <= 7; z++) {
            const radius = Math.hypot(y, z);
            if (radius > 7 || (radius > 6.4 && (y + z) % 2 === 0)) continue;
            const sidewall = Math.abs(x) === 2;
            const color = radius < 1.8 ? '#aeb6b4'
              : radius < 4.2 ? (sidewall && (y === 0 || z === 0 || Math.abs(y) === Math.abs(z)) ? rim : '#353a3a')
              : tire;
            wheelGrid.set(x, y, z, color);
          }
        }
      }
      const wheel = wheelGrid.build({ voxelSize: 0.075, centerX: true, centerY: true, centerZ: true, roughness: 0.95 });
      wheel.position.set(0, 0.46, wheelZ);
      this.visualPivot.add(wheel);
    }

    // Engine block & frame
    grid.box(1, 1, -2, 2, 3, 3, dark);
    for (let z = -2; z <= 2; z++) {
      grid.box(0, 1, z, 3, 1, z, '#89918e');
    }
    grid.box(0, 2, 4, 0, 4, 5, rim);
    grid.box(3, 2, 4, 3, 4, 5, rim);
    // Seafoam-teal sportbike fairing & tank
    grid.box(0, 3, -2, 3, 4, 4, teal);
    grid.box(1, 4, 0, 2, 5, 3, tealDark);
    grid.box(0, 4, -5, 3, 4, -2, teal); // rear tail fairing
    // Brown leather seat
    grid.box(1, 5, -3, 2, 5, 0, seat);
    // Angled windscreen & handlebars
    grid.box(0, 5, 3, 3, 6, 4, '#334155');
    grid.box(-1, 5, 3, 4, 5, 3, dark);
    // Twin glowing cyan headlights
    grid.set(0, 4, 5, headlight, true);
    grid.set(3, 4, 5, headlight, true);
    // Red taillight
    grid.box(1, 4, -5, 2, 4, -5, '#ef4444', true);

    // Twin rear boost thrusters on left & right of rear wheel
    grid.box(-1, 1, -5, -1, 2, -2, dark);
    grid.box(4, 1, -5, 4, 2, -2, dark);
    grid.set(-1, 1, -6, thrusterGlow, true);
    grid.set(4, 1, -6, thrusterGlow, true);

    const mesh = grid.build({ voxelSize: 0.24, centerX: true, centerZ: true });
    this.visualPivot.add(mesh);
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

    const turnFactor = Math.min(1, Math.abs(this.speed) / 4 + 0.25);
    const dirSign = this.speed >= -0.2 ? 1 : -1;
    this.group.rotation.y += input.turn * 2.5 * turnFactor * dirSign * dt;

    // Lean into corners (negative Z rotation leans left when turning left)
    const targetLean = -input.turn * 0.34 * Math.min(1, Math.abs(this.speed) / 14);
    this.visualPivot.rotation.z = THREE.MathUtils.lerp(this.visualPivot.rotation.z, targetLean, 0.14);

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
  readonly label = 'Voxel Boat';

  constructor() {
    super();
    this.buildMesh();
    this.seatAnchor.position.set(0, 0.65, -0.2);
  }

  private buildMesh(): void {
    const grid = new VoxelGrid();
    const wood = '#b45309';
    const deck = '#d97706';
    const white = '#f8fafc';
    const teal = '#14b8a6';
    const dark = '#1e293b';

    // Hull
    grid.box(0, 0, -5, 6, 1, 5, wood);
    grid.box(1, 0, 6, 5, 1, 8, wood); // tapered bow
    grid.box(2, 1, 9, 4, 2, 10, white);
    // White trim & cabin sides
    grid.box(0, 2, -5, 6, 2, 5, white);
    grid.box(1, 2, -4, 5, 2, 4, deck);
    // Teal accent stripe
    grid.box(0, 1, -5, 0, 1, 5, teal);
    grid.box(6, 1, -5, 6, 1, 5, teal);
    // Windshield & steering console
    grid.box(1, 3, 2, 5, 4, 2, '#67e8f9', true);
    grid.box(2, 3, 1, 4, 3, 1, dark);
    // Outboard motor at stern
    grid.box(2, 0, -6, 4, 2, -6, dark);

    const mesh = grid.build({ voxelSize: 0.32, centerX: true, centerZ: true });
    this.visualPivot.add(mesh);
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
    this.group.rotation.y += input.turn * 1.85 * dt;

    // Buoyancy on ocean surface + gentle pitch/roll bobbing
    const waterY = getWaterHeight(this.group.position.x, this.group.position.z, elapsedTime);
    this.group.position.y = THREE.MathUtils.lerp(this.group.position.y, waterY + 0.18, 0.16);

    const targetRoll = -input.turn * 0.2 * Math.min(1, Math.abs(this.speed) / 12);
    const targetPitch = -Math.min(0.18, Math.max(-0.08, this.speed * 0.008));
    this.visualPivot.rotation.z = THREE.MathUtils.lerp(this.visualPivot.rotation.z, targetRoll, 0.1);
    this.visualPivot.rotation.x = THREE.MathUtils.lerp(this.visualPivot.rotation.x, targetPitch, 0.1);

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
  readonly label = 'Voxel Jetplane';

  private propeller!: THREE.Group;
  pitch = 0;
  yaw = 0;
  roll = 0;

  constructor() {
    super();
    this.buildMesh();
    this.seatAnchor.position.set(0, 0.72, 0.25);
  }

  private buildMesh(): void {
    const grid = new VoxelGrid();
    const blue = '#0284c7';
    const white = '#f8fafc';
    const yellow = '#facc15';
    const glass = '#67e8f9';
    const thruster = '#22d3ee';

    // Fuselage
    grid.box(3, 1, -6, 5, 3, 6, white);
    grid.box(3, 2, -6, 5, 3, 4, blue);
    // Nose cone
    grid.box(3, 1, 7, 5, 2, 8, yellow);
    // Cockpit glass
    grid.box(3, 4, 0, 5, 4, 3, glass, true);
    // Main wings
    grid.box(-4, 2, -1, 12, 2, 2, white);
    grid.box(-4, 2, 2, 12, 2, 2, blue);
    grid.set(-4, 3, 0, yellow, true); // wingtip nav light
    grid.set(12, 3, 0, '#ef4444', true);
    // Tail stabilizer & vertical fin
    grid.box(1, 2, -6, 7, 2, -5, white);
    grid.box(4, 3, -6, 4, 6, -4, blue);
    grid.set(4, 6, -5, yellow);
    // Rear glowing jet thruster
    grid.box(3, 1, -7, 5, 2, -7, thruster, true);

    const body = grid.build({ voxelSize: 0.28, centerX: true, centerZ: true });
    this.visualPivot.add(body);

    // Spinning front propeller
    const propGrid = new VoxelGrid();
    propGrid.box(-2, 0, 0, 2, 0, 0, '#1e293b');
    propGrid.box(0, -2, 0, 0, 2, 0, '#1e293b');
    propGrid.set(0, 0, 0, yellow);
    this.propeller = propGrid.build({ voxelSize: 0.22, centerX: true, centerY: true, centerZ: true });
    this.propeller.position.set(0, 0.56, 2.35);
    this.visualPivot.add(this.propeller);
  }

  update(
    dt: number,
    _elapsedTime: number,
    input: VehicleInput,
    particles: VoxelParticleSystem
  ): void {
    // Spin propeller
    this.propeller.rotation.z += dt * (10 + Math.abs(this.speed) * 0.9);

    // Throttle: Space = boost, Shift = decelerate
    const targetSpeed = input.boost ? 48 : input.brake ? 14 : 28;
    this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, 2.2 * dt);

    // W/S = pitch (negative X rotation pitches nose UP), A/D = yaw + bank roll
    this.pitch = THREE.MathUtils.clamp(this.pitch - input.forward * 1.4 * dt, -0.75, 0.75);
    if (input.forward === 0) {
      this.pitch = THREE.MathUtils.lerp(this.pitch, 0, 1.5 * dt);
    }

    this.yaw += input.turn * 1.65 * dt;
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
