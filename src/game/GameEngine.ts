import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { E2Island } from '../world/E2Island';
import { Player, PlayerPose } from '../entities/Player';
import { BaseVehicle, VehicleType, VoxelBike, VoxelBoat, VoxelJetplane } from '../entities/Vehicles';
import { VoxelParticleSystem } from '../voxel/VoxelBuilder';
import { SoundEngine } from '../audio/SoundEngine';
import { supportHeight, hullIsClear, flightBlocked } from './VehicleSurfaces';

export type GameMode = 'walk' | VehicleType;
export type BiomeName = 'Main Street' | 'E2 Island' | 'Ocean' | 'Sky' | 'Retro Arcade' | 'Harbor Docks' | 'Airstrip';

export interface HudState {
  mode: GameMode;
  gliding: boolean;
  bikeFlying: boolean;
  biome: BiomeName;
  speedKmh: number;
  altitude: number;
  nearbyVehicle: { type: VehicleType; label: string } | null;
  nearArcade: boolean;
  playerX: number;
  playerZ: number;
  headingRad: number;
  muted: boolean;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;

  private world!: RAPIER.World;
  private playerBody!: RAPIER.RigidBody;
  private playerCollider!: RAPIER.Collider;
  private charController!: RAPIER.KinematicCharacterController;

  private island!: E2Island;
  private player!: Player;
  private bike!: VoxelBike;
  private boat!: VoxelBoat;
  private jetplane!: VoxelJetplane;
  private particles!: VoxelParticleSystem;
  readonly sound = new SoundEngine();

  private mode: GameMode = 'walk';
  private gliding=false;
  private glideSpeed=18;
  private bikeAirborne=false;
  private bikeVerticalVel=0;
  private bikeJumpHeld=false;
  private bikeFlying=false;
  private bikeFlightRequested=false;
  private bikeFlightHeight=0;
  private bikeSuspension=0;
  private lastBikeGround = new THREE.Vector3(5.5, 2.15, 26);
  private playerPos = new THREE.Vector3(0, 3.6, 62);
  private playerYaw = Math.PI; // facing -Z across Stone Bridge toward E2 WORLD Arch & Citadel
  private verticalVel = 0;
  private isGrounded = false;

  // Camera orbit state (0 = camera behind player at +Z, looking -Z toward the city)
  private camYaw = 0;
  private camPitch = 0.34;
  private camDistance = 9.5;
  private camTarget = new THREE.Vector3();
  private isDragging = false;
  private lastMouse = { x: 0, y: 0 };

  // Input state
  private keys = new Set<string>();
  private touchMove = { forward: 0, turn: 0 };
  private touchActions = new Set<string>();
  private cameraTouches = new Map<number, { x: number; y: number }>();
  private clock = new THREE.Clock();
  private elapsedTime = 0;
  private animFrameId = 0;
  private lastHudEmit = 0;
  private wasNearArcade = false;
  private disposed = false;
  private onHudUpdate: (state: HudState) => void;

  constructor(container: HTMLElement, onHudUpdate: (state: HudState) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
  }

  async init(): Promise<void> {
    await RAPIER.init();
    if (this.disposed) return;
    this.setupRendererAndScene();
    this.setupPhysics();
    this.setupEntities();
    // Start behind the player; interpolating from the world origin sends the
    // first frames through the street and bridge.
    this.camTarget.copy(this.playerPos).add(new THREE.Vector3(0, 1.15, 0));
    this.setupEvents();
    this.animate();
  }

  private setupRendererAndScene(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xf4dec2, 0.00145);

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 850);

    // Golden-hour sky gradient dome (#6BB4EB zenith -> #FCE2B8 warm horizon)
    const skyGeom = new THREE.SphereGeometry(480, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#87abb8') },
        midColor: { value: new THREE.Color('#c5d1cc') },
        bottomColor: { value: new THREE.Color('#FCE2B8') },
        sunDir: { value: new THREE.Vector3(0.55, 0.28, -0.78).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPosition;
        void main() {
          vec3 dir = normalize(vWorldPosition);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(bottomColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.28, 0.85, h));
          float sunAmt = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.88, 0.62) * pow(sunAmt, 14.0) * 0.45;
          col += vec3(1.0, 0.96, 0.85) * smoothstep(0.996, 0.999, sunAmt) * 0.9;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeom, skyMat));

    // Hemisphere sky lighting + warm golden-hour sunlight (#FFE0A8)
    const hemi = new THREE.HemisphereLight(0xdceafa, 0x827353, 1.2);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffdfad, 3.1);
    this.sunLight.position.set(-85, 95, 65);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(4096, 4096);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    const d = 75;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  private setupPhysics(): void {
    this.world = new RAPIER.World({ x: 0, y: -24, z: 0 });
    this.island = new E2Island();
    this.scene.add(this.island.group);

    for (const c of this.island.colliders) {
      const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(c.cx, c.cy, c.cz);
      const body = this.world.createRigidBody(bodyDesc);
      const colDesc = RAPIER.ColliderDesc.cuboid(c.hx, c.hy, c.hz);
      this.world.createCollider(colDesc, body);
    }

    // Player kinematic character controller
    const pBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z
    );
    this.playerBody = this.world.createRigidBody(pBodyDesc);
    this.playerCollider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(0.5, 0.35),
      this.playerBody
    );
    this.charController = this.world.createCharacterController(0.06);
    this.charController.enableAutostep(0.55, 0.25, true);
    this.charController.enableSnapToGround(0.35);
  }

  private setupEntities(): void {
    this.particles = new VoxelParticleSystem(480);
    this.scene.add(this.particles.mesh);

    this.player = new Player();
    this.player.group.position.copy(this.playerPos);
    this.scene.add(this.player.group);

    // Spawn Bike on Main Street near Courier HQ
    this.bike = new VoxelBike();
    this.bike.group.position.set(5.5, 2.15, 26);
    this.bike.group.rotation.y = Math.PI;
    this.scene.add(this.bike.group);

    // Spawn Boat at Coastal Harbor Dock
    this.boat = new VoxelBoat();
    this.boat.group.position.set(24, 0.2, 80);
    this.boat.group.rotation.y = Math.PI;
    this.scene.add(this.boat.group);

    // Spawn Jetplane on Coastal Airstrip
    this.jetplane = new VoxelJetplane();
    this.jetplane.group.position.set(47, 3.2, 16);
    this.jetplane.yaw = Math.PI;
    this.jetplane.group.rotation.y = Math.PI;
    this.scene.add(this.jetplane.group);
  }

  private setupEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearInput);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.onTouchCamera);
    dom.addEventListener('pointermove', this.onTouchCamera);
    dom.addEventListener('pointerup', this.onTouchCameraEnd);
    dom.addEventListener('pointercancel', this.onTouchCameraEnd);
    dom.addEventListener('lostpointercapture', this.onTouchCameraEnd);
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.sound.init();
    const code = e.code;
    this.keys.add(code);

    if (code === 'KeyE' && !e.repeat) this.toggleMountNearest();
    else if (code === 'KeyR') this.respawnMainStreet();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  setTouchMove(forward: number, turn: number): void {
    this.touchMove = { forward: THREE.MathUtils.clamp(forward, -1, 1), turn: THREE.MathUtils.clamp(turn, -1, 1) };
  }

  toggleBikeFlight(): void {
    if(this.mode==='bike')this.bikeFlightRequested=true;
  }

  setTouchAction(action: 'Space' | 'ShiftLeft' | 'KeyQ', held: boolean): void {
    if (held) { this.sound.init(); this.touchActions.add(action); }
    else this.touchActions.delete(action);
  }

  interact(): void {
    if (this.player) this.toggleMountNearest();
  }

  private clearInput = (): void => {
    this.keys.clear();
    this.touchActions.clear();
    this.touchMove = { forward: 0, turn: 0 };
    this.cameraTouches.clear();
    this.isDragging = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) this.clearInput();
  };

  private onTouchCamera = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') return;
    event.preventDefault();
    const previous = this.cameraTouches.get(event.pointerId);
    if (event.type === 'pointerdown') {
      this.sound.init();
      this.renderer.domElement.setPointerCapture(event.pointerId);
    }
    if (previous && this.cameraTouches.size === 1) {
      this.camYaw -= (event.clientX - previous.x) * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + (event.clientY - previous.y) * 0.0045, 0.05, 1.25);
    } else if (previous && this.cameraTouches.size === 2) {
      const other = [...this.cameraTouches.entries()].find(([id]) => id !== event.pointerId)?.[1];
      if (other) {
        const before = Math.hypot(previous.x - other.x, previous.y - other.y);
        const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
        this.camDistance = THREE.MathUtils.clamp(this.camDistance + (before - after) * 0.035, 4.5, 24);
      }
    }
    this.cameraTouches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.isDragging = true;
  };

  private onTouchCameraEnd = (event: PointerEvent): void => {
    this.cameraTouches.delete(event.pointerId);
    this.isDragging = this.cameraTouches.size > 0;
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.sound.init();
    this.isDragging = true;
    this.lastMouse = { x: e.clientX, y: e.clientY };
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastMouse.x;
    const dy = e.clientY - this.lastMouse.y;
    this.lastMouse = { x: e.clientX, y: e.clientY };

    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.05, 1.25);
  };

  private onMouseUp = (): void => {
    this.isDragging = false;
  };

  private onWheel = (e: WheelEvent): void => {
    this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.008, 4.5, 24);
  };

  resetCameraZoom(): void {
    this.camDistance = 9.5;
    this.camPitch = 0.34;
  }

  respawnMainStreet(): void {
    this.switchMode('walk');
    this.gliding=false;
    this.bikeAirborne=false;this.bikeVerticalVel=0;this.bikeJumpHeld=false;this.bikeFlying=false;this.bikeFlightRequested=false;
    this.playerPos.set(0, 3.6, 62);
    this.playerYaw = Math.PI;
    this.camYaw = 0;
    this.verticalVel = 0;
    this.playerBody.setNextKinematicTranslation({ x: 0, y: 3.6, z: 62 });
  }

  private getVehicles(): BaseVehicle[] {
    return [this.bike, this.boat, this.jetplane];
  }

  private getVehicleByType(type: VehicleType): BaseVehicle {
    if (type === 'bike') return this.bike;
    if (type === 'boat') return this.boat;
    return this.jetplane;
  }

  private findNearbyVehicle(): BaseVehicle | null {
    if (this.mode !== 'walk' || this.gliding) return null;
    let best: BaseVehicle | null = null;
    let bestDist = 4.8;
    for (const v of this.getVehicles()) {
      const d = v.group.position.distanceTo(this.playerPos);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  private toggleMountNearest(): void {
    if (this.mode !== 'walk') {
      this.switchMode('walk');
      return;
    }
    const near = this.findNearbyVehicle();
    if (near) {
      this.switchMode(near.type);
    }
  }

  switchMode(target: GameMode): void {
    if (target === this.mode) return;
    this.sound.init();
    const leavingPlane=this.mode==='jetplane' && target==='walk';
    const leavingBike=this.mode==='bike' && target==='walk';
    this.gliding=false;

    // Detach player from previous vehicle if mounted
    if (this.mode !== 'walk') {
      const prevVehicle = this.getVehicleByType(this.mode);
      const exitPos = prevVehicle.group.position.clone().add(new THREE.Vector3(1.8, 0.8, 0));
      this.scene.add(this.player.group);
      this.playerPos.copy(exitPos);
      this.player.group.position.copy(this.playerPos);
      this.player.group.rotation.set(0, this.playerYaw, 0);
      this.playerBody.setNextKinematicTranslation({
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
      });
      this.verticalVel = 0;
      if(leavingPlane || leavingBike) {
        const ground=supportHeight(this.island.colliders,exitPos.x,exitPos.z,exitPos.y) ?? this.island.getWaterHeightAt(exitPos.x,exitPos.z,this.elapsedTime);
        if(exitPos.y-ground>(leavingBike?2:5)) {
          this.gliding=true;
          this.glideSpeed=THREE.MathUtils.clamp(Math.abs(prevVehicle.speed)*0.65,12,28);
          this.verticalVel=-3;
          this.playerYaw=leavingPlane?this.jetplane.yaw:prevVehicle.group.rotation.y+(prevVehicle.speed<0?Math.PI:0);
          this.playerBody.setTranslation({x:exitPos.x,y:exitPos.y,z:exitPos.z},true);
        }
      }
    }

    this.mode = target;
    this.sound.playMount();

    if (target !== 'walk') {
      const v = this.getVehicleByType(target);
      if (target === 'bike') {
        const support=supportHeight(this.island.colliders,v.group.position.x,v.group.position.z,v.group.position.y+0.15);
        this.bikeAirborne=support===null || v.group.position.y-support>0.35;
        if(!this.bikeAirborne)this.lastBikeGround.copy(v.group.position);
        this.bikeVerticalVel=this.bikeAirborne?-2:0;
        this.bikeFlying=false;this.bikeFlightRequested=false;
        this.bikeJumpHeld=this.getInputAxes().space;
      }

      // Mount player inside vehicle seatAnchor
      v.seatAnchor.add(this.player.group);
      this.player.group.position.set(0, 0, 0);
      this.player.group.rotation.set(0, 0, 0);
      this.camYaw = v.group.rotation.y + Math.PI;
    }
  }

  private getInputAxes() {
    const keyboardForward =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const keyboardTurn =
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
    const forward = Math.abs(this.touchMove.forward) > 0 ? this.touchMove.forward : keyboardForward;
    const turn = Math.abs(this.touchMove.turn) > 0 ? this.touchMove.turn : keyboardTurn;
    const shift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchActions.has('ShiftLeft');
    const space = this.keys.has('Space') || this.touchActions.has('Space');
    return { forward, turn, shift, space };
  }

  private updateWalk(dt: number): number {
    if(this.gliding)return this.updateGlide(dt);
    this.charController.enableAutostep(0.55, 0.25, true);
    this.charController.enableSnapToGround(0.35);
    const { forward, turn, shift, space } = this.getInputAxes();
    const moveSpeed = shift ? 13.5 : 8.2;

    // Camera-relative movement direction
    const camForward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const camRight = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    const moveDir = new THREE.Vector3()
      .addScaledVector(camForward, forward)
      .addScaledVector(camRight, -turn);

    const isMoving = moveDir.lengthSq() > 0.01;
    if (isMoving) {
      moveDir.clampLength(0, 1);
      const targetYaw = Math.atan2(moveDir.x, moveDir.z);
      // Shortest angle lerp
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, 12 * dt);
    }

    if (this.isGrounded && space) {
      this.verticalVel = 10.5;
      this.isGrounded = false;
      this.sound.playJump();
    } else if (!this.isGrounded) {
      this.verticalVel -= 26 * dt;
    } else {
      this.verticalVel = -2.0;
    }

    const desired = {
      x: moveDir.x * moveSpeed * dt,
      y: this.verticalVel * dt,
      z: moveDir.z * moveSpeed * dt,
    };

    this.charController.computeColliderMovement(this.playerCollider, desired);
    const corrected = this.charController.computedMovement();
    this.isGrounded = this.charController.computedGrounded();

    const cur = this.playerBody.translation();
    const nextX = cur.x + corrected.x;
    let nextY = cur.y + corrected.y;
    const nextZ = cur.z + corrected.z;

    // Keep player above shallow ocean floor if wading
    if (nextY < 0.25) {
      nextY = 0.25;
      this.verticalVel = 0;
      this.isGrounded = true;
    }

    this.playerBody.setNextKinematicTranslation({ x: nextX, y: nextY, z: nextZ });
    this.playerPos.set(nextX, nextY, nextZ);

    this.player.group.position.set(nextX, nextY - 0.85, nextZ);
    this.player.group.rotation.y = this.playerYaw;

    const pose: PlayerPose = !this.isGrounded ? 'jump' : isMoving ? 'run' : 'idle';
    this.player.updateAnimation(dt, pose, isMoving ? (shift ? 1.0 : 0.6) : 0);

    return isMoving ? moveSpeed : 0;
  }

  private updateGlide(dt:number):number {
    const {forward,turn,space,shift}=this.getInputAxes();
    this.charController.disableAutostep();this.charController.disableSnapToGround();
    const targetSpeed=space?10:shift?28:18+forward*6;
    this.glideSpeed=THREE.MathUtils.lerp(this.glideSpeed,targetSpeed,1-Math.exp(-2*dt));
    // A flare slows descent, but never creates lift or infinite hovering.
    const sink=space?2.5:shift?11:4.5+forward*2.5;
    this.verticalVel=THREE.MathUtils.lerp(this.verticalVel,-sink,1-Math.exp(-3*dt));
    this.playerYaw+=turn*1.15*dt;
    const current=this.playerBody.translation();
    const desired={
      x:THREE.MathUtils.clamp(current.x+Math.sin(this.playerYaw)*this.glideSpeed*dt,-350,350)-current.x,
      y:this.verticalVel*dt,
      z:THREE.MathUtils.clamp(current.z+Math.cos(this.playerYaw)*this.glideSpeed*dt,-350,350)-current.z,
    };
    this.charController.computeColliderMovement(this.playerCollider,desired);
    const movement=this.charController.computedMovement();
    const next={x:current.x+movement.x,y:current.y+movement.y,z:current.z+movement.z};
    const water=this.island.getWaterHeightAt(next.x,next.z,this.elapsedTime);
    const landed=this.charController.computedGrounded()||next.y<water+0.95;
    if(next.y<water+0.95)next.y=water+0.95;
    this.playerBody.setNextKinematicTranslation(next);
    this.playerPos.set(next.x,next.y,next.z);
    this.player.group.position.set(next.x,next.y-0.85,next.z);
    this.player.group.rotation.y=this.playerYaw;
    this.player.updateAnimation(dt,landed?'idle':'glide');
    if(landed) {this.gliding=false;this.verticalVel=0;this.isGrounded=true;}
    return Math.hypot(movement.x,movement.y,movement.z)/Math.max(dt,0.001);
  }

  private updateBike(dt: number): number {
    const {forward,turn,shift,space}=this.getInputAxes();
    if((space && !this.bikeJumpHeld) || this.bikeFlightRequested) {
      this.bikeFlying=!this.bikeFlying;
      this.bikeFlightRequested=false;
      if(this.bikeFlying) {
        this.bikeAirborne=true;
        this.bikeFlightHeight=this.bike.group.position.y+5;
        this.sound.playJump();
      }
    }
    this.bikeJumpHeld=space;
    const ground=supportHeight(this.island.colliders,this.bike.group.position.x,this.bike.group.position.z,this.bike.group.position.y+0.15);
    const onWater=ground===null && !this.bikeAirborne;
    if(this.bikeFlying) {
      const rise=this.keys.has('KeyQ') || this.touchActions.has('KeyQ');
      this.bikeFlightHeight=THREE.MathUtils.clamp(this.bikeFlightHeight+((rise?1:0)-(shift?1:0))*9*dt,0.5,120);
      this.bikeVerticalVel=THREE.MathUtils.clamp((this.bikeFlightHeight-this.bike.group.position.y)*3,-9,9);
    } else if(this.bikeAirborne) this.bikeVerticalVel-=22*dt;
    else this.bikeVerticalVel=-12;
    if(this.bikeAirborne || onWater) {
      this.charController.disableAutostep();this.charController.disableSnapToGround();
    } else {
      this.charController.enableAutostep(0.55,0.25,true);this.charController.enableSnapToGround(0.35);
    }
    this.bike.update(dt,this.elapsedTime,{forward,turn,boost:this.bikeFlying,brake:shift && !this.bikeFlying,airborne:this.bikeAirborne,onWater},this.particles);
    const dir=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),this.bike.group.rotation.y);
    if(!this.bikeAirborne && Math.abs(this.bike.speed)>0.02) {
      const lookAhead=Math.sign(this.bike.speed)*(0.45+Math.abs(this.bike.speed)*dt);
      const step=supportHeight(this.island.colliders,this.bike.group.position.x+dir.x*lookAhead,
        this.bike.group.position.z+dir.z*lookAhead,this.bike.group.position.y+0.55);
      if(step!==null && step>this.bike.group.position.y)this.bike.group.position.y=step+0.06;
    }
    this.playerBody.setTranslation({x:this.bike.group.position.x,y:this.bike.group.position.y+0.85,z:this.bike.group.position.z},true);
    this.world.propagateModifiedBodyPositionsToColliders();
    const desired={x:dir.x*this.bike.speed*dt,y:this.bikeVerticalVel*dt,z:dir.z*this.bike.speed*dt};
    this.charController.computeColliderMovement(this.playerCollider,desired);
    const corrected=this.charController.computedMovement();
    const next=this.bike.group.position.clone().add(new THREE.Vector3(corrected.x,corrected.y,corrected.z));
    const yaw=this.bike.group.rotation.y;
    const tiresSupported=[-1.15,1.35].every(offset=>supportHeight(this.island.colliders,
      next.x+Math.sin(yaw)*offset,next.z+Math.cos(yaw)*offset,next.y+0.65)!==null);
    this.bike.group.position.copy(next);
    const surface=this.island.getWaterHeightAt(next.x,next.z,this.elapsedTime)+0.32;
    const nextGround=supportHeight(this.island.colliders,next.x,next.z,next.y+0.65);
    if(nextGround===null && next.y<=surface) {
      // Amphibious hover pads support the bike on waves without a shore teleport.
      this.bike.group.position.y=surface;
      this.bikeVerticalVel=0;
      this.bikeAirborne=this.bikeFlying;
    } else if(this.bikeAirborne && this.bikeVerticalVel<=0 && this.charController.computedGrounded()) {
      this.bikeSuspension=Math.min(0.15,Math.abs(this.bikeVerticalVel)*0.012);
      this.bikeAirborne=this.bikeFlying;this.bikeVerticalVel=0;
      if(tiresSupported)this.lastBikeGround.copy(next);
    } else if(!this.bikeAirborne) {
      if(tiresSupported)this.lastBikeGround.copy(next);
      else if(next.y>surface+0.15)this.bikeAirborne=true;
    }
    // Stop pushing a hover target through ceilings or the altitude limit.
    if(this.bikeFlying && Math.abs(corrected.y-desired.y)>0.02)
      this.bikeFlightHeight=this.bike.group.position.y;
    const bodyPosition={x:this.bike.group.position.x,y:this.bike.group.position.y+0.85,z:this.bike.group.position.z};
    this.playerBody.setTranslation(bodyPosition,true);this.playerBody.setNextKinematicTranslation(bodyPosition);
    const desiredHoriz=Math.hypot(desired.x,desired.z),actualHoriz=Math.hypot(corrected.x,corrected.z);
    if(desiredHoriz>0.05 && actualHoriz<desiredHoriz*0.35)this.bike.speed*=0.4;
    this.bikeSuspension*=Math.exp(-12*dt);
    this.bike.visualPivot.position.y=-this.bikeSuspension;
    const pitch=this.bikeAirborne?THREE.MathUtils.clamp(-this.bikeVerticalVel*0.025,-0.2,0.22):0;
    this.bike.visualPivot.rotation.x=THREE.MathUtils.lerp(this.bike.visualPivot.rotation.x,pitch,1-Math.exp(-8*dt));
    this.playerPos.copy(this.bike.group.position);this.player.updateAnimation(dt,'bike');
    return Math.abs(this.bike.speed);
  }

  private updateBoat(dt: number): number {
    const { forward, turn, shift, space } = this.getInputAxes();
    const previousYaw = this.boat.group.rotation.y;
    this.boat.update(
      dt,
      this.elapsedTime,
      { forward, turn, boost: space, brake: shift },
      this.particles,
      (x, z, t) => this.island.getWaterHeightAt(x, z, t)
    );

    if (!hullIsClear(this.island.colliders, this.boat.group.position.x,
      this.boat.group.position.z, this.boat.group.rotation.y)) {
      this.boat.group.rotation.y = previousYaw;
    }

    const dir = new THREE.Vector3(0, 0, 1).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      this.boat.group.rotation.y
    );
    const nextX = this.boat.group.position.x + dir.x * this.boat.speed * dt;
    const nextZ = this.boat.group.position.z + dir.z * this.boat.speed * dt;

    // Keep boat out of main island landmass
    if (hullIsClear(this.island.colliders, nextX, nextZ, this.boat.group.rotation.y)) {
      this.boat.group.position.x = nextX;
      this.boat.group.position.z = nextZ;
    } else {
      this.boat.speed = 0;
    }

    this.playerPos.copy(this.boat.group.position);
    this.player.updateAnimation(dt, 'boat');
    return Math.abs(this.boat.speed);
  }

  private updateJetplane(dt: number): number {
    const { forward, turn, shift, space } = this.getInputAxes();
    this.jetplane.update(
      dt,
      this.elapsedTime,
      { forward, turn, boost: space, brake: shift },
      this.particles
    );

    const previous = this.jetplane.group.position.clone();
    const next = previous.clone().addScaledVector(this.jetplane.velocity, dt);
    const runway = this.island.colliders.find(box => box.tag === 'runway');
    const runwayTop = runway ? runway.cy + runway.hy + 0.85 : 3;
    const overRunway = runway && Math.abs(next.x - runway.cx) < runway.hx - 3.9 &&
      Math.abs(next.z - runway.cz) < runway.hz - 3.9;
    const gentleLanding = overRunway && this.jetplane.speed < 19 &&
      Math.abs(this.jetplane.pitch) < 0.2 && Math.abs(this.jetplane.roll) < 0.2 &&
      next.y <= runwayTop + 0.2 && previous.y >= runwayTop - 0.2;

    if (gentleLanding) {
      next.y = runwayTop;
      this.jetplane.pitch = 0;
      this.jetplane.roll = 0;
      this.jetplane.group.position.copy(next);
    } else if (next.y < this.island.getWaterHeightAt(next.x, next.z, this.elapsedTime) + 0.7 ||
      flightBlocked(this.island.colliders, previous, next)) {
      // An impact returns the aircraft to the runway; never float on water or
      // teleport onto the roof of a floating island after clipping its side.
      this.jetplane.group.position.set(47, 3.2, 16);
      this.jetplane.speed = 0;
      this.jetplane.velocity.set(0, 0, 0);
      this.jetplane.pitch = 0;
      this.jetplane.roll = 0;
      this.jetplane.yaw = Math.PI;
      this.jetplane.group.rotation.set(0, Math.PI, 0);
    } else {
      this.jetplane.group.position.copy(next);
    }

    this.jetplane.group.position.x = THREE.MathUtils.clamp(this.jetplane.group.position.x, -360, 360);
    this.jetplane.group.position.z = THREE.MathUtils.clamp(this.jetplane.group.position.z, -360, 360);
    this.jetplane.group.position.y = Math.min(this.jetplane.group.position.y, 160);

    this.playerPos.copy(this.jetplane.group.position);
    this.player.updateAnimation(dt, 'jetplane');
    return Math.abs(this.jetplane.speed);
  }

  private updateCamera(speed: number): void {
    const targetOffsetY = this.mode === 'walk' ? 1.15 : 1.4;
    const desiredTarget = new THREE.Vector3(
      this.playerPos.x,
      this.playerPos.y + targetOffsetY,
      this.playerPos.z
    );
    this.camTarget.lerp(desiredTarget, 0.18);

    // Dynamic pullback based on vehicle speed
    const speedPullback = this.mode === 'jetplane' ? 4.5 + speed * 0.12 : speed * 0.14;
    const dist = this.camDistance + speedPullback;

    // Gentle auto-follow behind vehicle when not dragging
    if (!this.isDragging && (this.mode !== 'walk' || this.gliding)) {
      const vehicleYaw =
        this.mode === 'walk' ? this.playerYaw : this.mode === 'jetplane'
          ? this.jetplane.yaw
          : this.getVehicleByType(this.mode).group.rotation.y;
      const behindYaw = vehicleYaw + Math.PI;
      let diff = behindYaw - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * 0.045;
    }

    const offsetX = Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
    const offsetY = Math.sin(this.camPitch) * dist;
    const offsetZ = Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;

    const desiredPosition = new THREE.Vector3(
      this.camTarget.x + offsetX,
      this.camTarget.y + offsetY,
      this.camTarget.z + offsetZ
    );
    const ground = supportHeight(this.island.colliders, desiredPosition.x, desiredPosition.z, desiredPosition.y + 1);
    desiredPosition.y = Math.max(desiredPosition.y, (ground ?? 0) + 0.5);

    // Keep the camera in front of solid scenery instead of inside a deck,
    // railing or building. A padded ray also protects the camera near plane.
    const direction = desiredPosition.clone().sub(this.camTarget);
    let distance = direction.length();
    const ray = new THREE.Ray(this.camTarget, direction.normalize());
    const hit = new THREE.Vector3();
    for (const box of this.island.colliders) {
      const bounds = new THREE.Box3(
        new THREE.Vector3(box.cx - box.hx - 0.3, box.cy - box.hy - 0.3, box.cz - box.hz - 0.3),
        new THREE.Vector3(box.cx + box.hx + 0.3, box.cy + box.hy + 0.3, box.cz + box.hz + 0.3)
      );
      if (!bounds.containsPoint(this.camTarget) && ray.intersectBox(bounds, hit)) {
        distance = Math.min(distance, Math.max(0.35, this.camTarget.distanceTo(hit) - 0.25));
      }
    }
    this.camera.position.copy(ray.at(distance, hit));
    this.camera.lookAt(this.camTarget);
  }

  private detectBiome(): BiomeName {
    if (this.playerPos.y > 22) return 'Sky';
    if (this.island.arcadeZone.containsPoint(this.playerPos)) return 'Retro Arcade';
    if (this.playerPos.x >= 35 && this.playerPos.x <= 60 && this.playerPos.z >= -45 && this.playerPos.z <= 36) {
      return 'Airstrip';
    }
    if (this.playerPos.z >= 58 && this.playerPos.z <= 86 && Math.abs(this.playerPos.x) <= 22) {
      return 'Harbor Docks';
    }
    if (Math.abs(this.playerPos.x) <= 15 && Math.abs(this.playerPos.z) <= 60) {
      return 'Main Street';
    }
    if (Math.abs(this.playerPos.x) > 76 || Math.abs(this.playerPos.z) > 70) {
      return 'Ocean';
    }
    return 'E2 Island';
  }

  private animate = (): void => {
    this.animFrameId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsedTime += dt;

    this.world.step();

    let speed = 0;
    if (this.mode === 'walk') speed = this.updateWalk(dt);
    else if (this.mode === 'bike') speed = this.updateBike(dt);
    else if (this.mode === 'boat') speed = this.updateBoat(dt);
    else if (this.mode === 'jetplane') speed = this.updateJetplane(dt);

    this.island.update(dt, this.elapsedTime, this.particles);
    this.particles.update(dt);
    this.updateCamera(speed);

    // Keep shadow frustum centered near player
    this.sunLight.position.set(this.playerPos.x - 85, 95, this.playerPos.z + 65);
    this.sunLight.target.position.set(this.playerPos.x, 2, this.playerPos.z);

    // Sound engine continuous update
    const maxRef = this.mode === 'jetplane' ? 48 : this.mode === 'bike' ? 32 : 24;
    this.sound.updateContinuous(this.mode, speed / maxRef, this.getInputAxes().space);

    // Arcade proximity chime
    const nearArcade = this.island.arcadeZone.containsPoint(this.playerPos);
    if (nearArcade && !this.wasNearArcade) {
      this.sound.playArcadeChime();
    }
    this.wasNearArcade = nearArcade;

    this.renderer.render(this.scene, this.camera);

    // Emit HUD state at ~15Hz
    if (this.elapsedTime - this.lastHudEmit > 0.065) {
      this.lastHudEmit = this.elapsedTime;
      const nearby = this.findNearbyVehicle();
      const heading =
        this.mode === 'walk'
          ? this.playerYaw
          : this.mode === 'jetplane'
            ? this.jetplane.yaw
            : this.getVehicleByType(this.mode).group.rotation.y;

      this.onHudUpdate({
        mode: this.mode,
        gliding: this.gliding,
        bikeFlying: this.mode==='bike' && this.bikeFlying,
        biome: this.detectBiome(),
        speedKmh: Math.round(speed * 3.6),
        altitude: Math.max(0, Math.round(this.playerPos.y)),
        nearbyVehicle: nearby ? { type: nearby.type, label: nearby.label } : null,
        nearArcade,
        playerX: this.playerPos.x,
        playerZ: this.playerPos.z,
        headingRad: heading,
        muted: this.sound.isMuted(),
      });
    }
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearInput);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.clearInput();
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    if (this.renderer && this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      this.renderer.dispose();
    }
  }
}
