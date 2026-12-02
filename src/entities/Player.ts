import * as THREE from 'three';
import { VoxelGrid } from '../voxel/VoxelBuilder';

export type PlayerPose = 'idle' | 'run' | 'jump' | 'bike' | 'boat' | 'jetplane';

export class Player {
  readonly group = new THREE.Group();
  readonly bodyPivot = new THREE.Group();

  private head!: THREE.Group;
  private torso!: THREE.Group;
  private leftArm!: THREE.Group;
  private rightArm!: THREE.Group;
  private leftLeg!: THREE.Group;
  private rightLeg!: THREE.Group;

  private animTime = 0;

  constructor() {
    this.group.add(this.bodyPivot);
    this.buildCharacter();
  }

  private buildCharacter(): void {
    const s = 0.095; // voxel size -> ~1.7m tall character

    const skin = '#d99b66';
    const eye = '#18181b';
    const hair = '#1c1917';
    const tealStreak = '#14b8a6';
    const teal = '#14b8a6';
    const white = '#f8fafc';
    const bagYellow = '#facc15';
    const bagStrap = '#eab308';
    const pants = '#27272a';
    const shoeRed = '#ef4444';

    // 1. HEAD (6x6x6) + spiky curly hair + teal streak on front-left (+X, +Z)
    const headGrid = new VoxelGrid();
    headGrid.box(0, 0, 0, 5, 5, 5, skin);
    // Expressive dark voxel eyes on +Z face
    headGrid.set(1, 2, 5, eye);
    headGrid.set(4, 2, 5, eye);
    // Hair cap & back/sides
    headGrid.box(0, 5, 0, 5, 6, 5, hair);
    headGrid.box(-1, 3, -1, 6, 5, 3, hair);
    // Spiky curls on top
    headGrid.set(0, 7, 1, hair);
    headGrid.set(2, 7, 3, hair);
    headGrid.set(4, 7, 2, hair);
    headGrid.set(5, 7, 4, hair);
    headGrid.set(1, 6, 5, hair);
    // Distinct bright teal streak on front-left side + teal tips at the back of the hair
    headGrid.box(4, 4, 5, 5, 6, 6, tealStreak);
    headGrid.set(5, 3, 5, tealStreak);
    headGrid.box(0, 2, -1, 5, 3, -1, tealStreak);

    this.head = headGrid.build({ voxelSize: s, centerX: true, centerZ: true, colorVariation: 0.03 });
    this.head.position.set(0, 1.18, 0);
    this.bodyPivot.add(this.head);

    // 2. TORSO: Cropped teal & white varsity jacket + white undershirt + yellow crossbody bag
    const torsoGrid = new VoxelGrid();
    // White undershirt at bottom
    torsoGrid.box(0, 0, 0, 5, 1, 3, white);
    // Cropped teal & white striped varsity jacket
    torsoGrid.box(0, 2, 0, 5, 6, 3, teal);
    torsoGrid.box(2, 2, 3, 3, 6, 3, white); // front white stripe/zipper
    torsoGrid.box(0, 2, 0, 5, 2, 3, white); // bottom cropped trim
    torsoGrid.box(1, 6, 0, 4, 6, 3, white); // collar trim

    // Yellow crossbody messenger bag slung across chest & hip
    // Strap diagonal on front & back
    for (let i = 0; i <= 5; i++) {
      torsoGrid.set(i, 6 - i, 4, bagStrap);
      torsoGrid.set(i, 6 - i, -1, bagStrap);
    }
    // Yellow messenger pouch on hip
    torsoGrid.box(-1, -1, 0, 0, 2, 3, bagYellow);

    this.torso = torsoGrid.build({ voxelSize: s, centerX: true, centerZ: true, colorVariation: 0.03 });
    this.torso.position.set(0, 0.56, 0);
    this.bodyPivot.add(this.torso);

    // 3. ARMS (pivot at shoulder)
    const buildArm = (isLeft: boolean) => {
      const armGrid = new VoxelGrid();
      // Teal sleeve with white stripe & cuff + tan hand
      armGrid.box(0, -4, 0, 1, 0, 1, teal);
      armGrid.box(isLeft ? 1 : 0, -3, 0, isLeft ? 1 : 0, 0, 0, white);
      armGrid.box(0, -3, 0, 1, -3, 1, white);
      armGrid.box(0, -6, 0, 1, -5, 1, skin);
      const arm = armGrid.build({ voxelSize: s, centerX: true, centerZ: true, colorVariation: 0.03 });
      arm.position.set(isLeft ? 0.38 : -0.38, 1.1, 0);
      return arm;
    };
    this.leftArm = buildArm(true);
    this.rightArm = buildArm(false);
    this.bodyPivot.add(this.leftArm, this.rightArm);

    // 4. LEGS: Loose dark charcoal cargo pants + red-and-white high-top sneakers
    const buildLeg = (isLeft: boolean) => {
      const legGrid = new VoxelGrid();
      // Loose cargo pants
      legGrid.box(0, -4, 0, 2, 0, 2, pants);
      // Red-and-white high-top sneakers
      legGrid.box(0, -6, 0, 2, -5, 3, shoeRed);
      legGrid.box(0, -6, 0, 2, -6, 3, white); // white sole
      legGrid.set(1, -5, 3, white); // white toe cap
      const leg = legGrid.build({ voxelSize: s, centerX: true, centerZ: true, colorVariation: 0.03 });
      leg.position.set(isLeft ? 0.16 : -0.16, 0.58, 0);
      return leg;
    };
    this.leftLeg = buildLeg(true);
    this.rightLeg = buildLeg(false);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);
  }

  updateAnimation(dt: number, pose: PlayerPose, speedRatio = 0): void {
    this.animTime += dt * (pose === 'run' ? 10 + speedRatio * 5 : 2.5);

    // Reset base transforms smoothly
    this.bodyPivot.position.y = 0;
    this.bodyPivot.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);

    if (pose === 'idle') {
      const bob = Math.sin(this.animTime) * 0.025;
      this.bodyPivot.position.y = bob;
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, Math.sin(this.animTime) * 0.05, 0.18);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -Math.sin(this.animTime) * 0.05, 0.18);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, 0.2);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, 0.2);
    } else if (pose === 'run') {
      const swing = Math.sin(this.animTime) * 0.85;
      this.bodyPivot.position.y = Math.abs(Math.cos(this.animTime)) * 0.07;
      this.bodyPivot.rotation.x = 0.12;
      this.leftArm.rotation.x = -swing;
      this.rightArm.rotation.x = swing;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    } else if (pose === 'jump') {
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -2.3, 0.2);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -2.3, 0.2);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.55, 0.2);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.35, 0.2);
    } else if (pose === 'bike') {
      this.bodyPivot.position.y = -0.15;
      this.bodyPivot.rotation.x = 0.28;
      this.leftArm.rotation.x = -1.05;
      this.rightArm.rotation.x = -1.05;
      this.leftLeg.rotation.x = -0.85;
      this.rightLeg.rotation.x = -0.85;
    } else if (pose === 'boat') {
      this.bodyPivot.position.y = -0.12;
      this.leftArm.rotation.x = -0.9;
      this.rightArm.rotation.x = -0.9;
      this.leftLeg.rotation.x = -0.6;
      this.rightLeg.rotation.x = -0.6;
    } else if (pose === 'jetplane') {
      this.bodyPivot.position.y = -0.25;
      this.leftArm.rotation.x = -0.95;
      this.rightArm.rotation.x = -0.95;
      this.leftLeg.rotation.x = -1.25;
      this.rightLeg.rotation.x = -1.25;
    }
  }
}
