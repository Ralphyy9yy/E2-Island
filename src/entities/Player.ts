import * as THREE from 'three';
import { createCharacter } from './CharacterModel';
import { createGliderWings } from './GliderWings';

export type PlayerPose = 'idle' | 'run' | 'jump' | 'glide' | 'bike' | 'boat' | 'jetplane';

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
  private wings = createGliderWings();
  private elbows: THREE.Group[] = [];
  private knees: THREE.Group[] = [];

  constructor() {
    this.group.add(this.bodyPivot);
    this.buildCharacter();
    this.bodyPivot.add(this.wings);
  }

  private buildCharacter(): void {
    const model = createCharacter();
    this.head = model.head; this.torso = model.torso;
    this.leftArm = model.leftArm; this.rightArm = model.rightArm;
    this.leftLeg = model.leftLeg; this.rightLeg = model.rightLeg;
    this.elbows = model.elbows; this.knees = model.knees;
    this.bodyPivot.add(this.head, this.torso, this.leftArm, this.rightArm, this.leftLeg, this.rightLeg);
  }

  updateAnimation(dt: number, pose: PlayerPose, speedRatio = 0): void {
    this.animTime += dt * (pose === 'run' ? 10 + speedRatio * 5 : 2.5);

    // Reset base transforms smoothly
    this.bodyPivot.position.y = 0;
    this.bodyPivot.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    const blend = 1 - Math.exp(-12 * dt);
    this.wings.visible=pose==='glide';
    this.wings.scale.x=THREE.MathUtils.lerp(this.wings.scale.x,pose==='glide'?1:0.02,blend);
    const mounted = pose === 'bike' || pose === 'boat' || pose === 'jetplane';
    this.elbows.forEach(elbow => elbow.rotation.x = THREE.MathUtils.lerp(elbow.rotation.x, mounted ? -0.7 : pose === 'run' ? -0.9 : -0.12, blend));
    this.knees.forEach((knee, i) => knee.rotation.x = THREE.MathUtils.lerp(knee.rotation.x, mounted ? 1.25 : pose === 'jump' ? 1.4 : pose === 'run' ? Math.max(0, Math.sin(this.animTime + i * Math.PI)) * 1.35 : 0.06, blend));
    this.leftArm.rotation.z = mounted ? -0.12 : -0.07;
    this.rightArm.rotation.z = mounted ? 0.12 : 0.07;

    if (pose === 'glide') {
      this.bodyPivot.rotation.x=0.95;
      this.head.rotation.x=-0.75;
      this.leftArm.rotation.x=this.rightArm.rotation.x=-0.25;
      this.leftArm.rotation.z=-0.75;this.rightArm.rotation.z=0.75;
      this.leftLeg.rotation.x=0.12;this.rightLeg.rotation.x=0.20;
      this.knees.forEach(knee=>knee.rotation.x=THREE.MathUtils.lerp(knee.rotation.x,0.2,blend));
    } else if (pose === 'idle') {
      const bob = Math.sin(this.animTime) * 0.008;
      this.bodyPivot.position.y = bob;
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, Math.sin(this.animTime) * 0.05, blend);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -Math.sin(this.animTime) * 0.05, blend);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, blend);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, blend);
    } else if (pose === 'run') {
      const swing = Math.sin(this.animTime) * 0.68;
      this.bodyPivot.position.y = Math.abs(Math.cos(this.animTime)) * 0.035;
      this.bodyPivot.rotation.x = 0.12;
      this.leftArm.rotation.x = -swing;
      this.rightArm.rotation.x = swing;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    } else if (pose === 'jump') {
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -2.3, blend);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -2.3, blend);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.55, blend);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.35, blend);
    } else if (pose === 'bike') {
      this.bodyPivot.position.y = -0.15;
      this.bodyPivot.rotation.x = 0.36;
      this.head.rotation.x = -0.2;
      this.leftArm.rotation.x = -1.05;
      this.rightArm.rotation.x = -1.05;
      this.leftLeg.rotation.x = -1.15;
      this.rightLeg.rotation.x = -1.15;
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
