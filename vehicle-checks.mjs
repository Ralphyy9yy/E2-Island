import { build } from 'esbuild';

const result = await build({
  stdin: {
    contents: `
      import assert from 'node:assert/strict';
      import { E2Island } from './src/world/E2Island.ts';
      import { waterHeight } from './src/world/Ocean.ts';
      import RAPIER from '@dimforge/rapier3d-compat';
      import * as THREE from 'three';
      import { GameEngine } from './src/game/GameEngine.ts';
      import { supportHeight, hullIsClear, flightBlocked } from './src/game/VehicleSurfaces.ts';
      import { Player } from './src/entities/Player.ts';
      import { VoxelBike, VoxelBoat, VoxelJetplane } from './src/entities/Vehicles.ts';
      const island = new E2Island();
      await RAPIER.init();
      const engine = new GameEngine({}, () => {});
      engine.scene = new THREE.Scene();
      engine.setupPhysics();
      engine.setupEntities();
      // Exercise the real bike controller at all four formerly trapping lips.
      for (const [x,z,yaw,axis,sign] of [
        [74,38,-Math.PI/2,'x',1], [-74,38,Math.PI/2,'x',-1],
        [-40,64,Math.PI,'z',1], [-40,-68,0,'z',-1],
      ]) {
        engine.bike.group.position.set(x,1.26,z);
        engine.bike.group.rotation.y = yaw;
        engine.bike.speed = 0;
        engine.lastBikeGround.copy(engine.bike.group.position);
        engine.playerBody.setTranslation({x,y:2.11,z}, true);
        engine.playerBody.setNextKinematicTranslation({x,y:2.11,z});
        engine.keys.add('KeyW');
        for (let i=0; i<75; i++) { engine.world.step(); engine.updateBike(1/60); }
        assert.ok(engine.bike.group.position[axis] * sign < (axis === 'x' ? 67 : sign > 0 ? 57 : 61), 'bike returns from beach onto plateau: ' + JSON.stringify({start:[x,z], end:engine.bike.group.position}));
        assert.ok(engine.bike.group.position.y > 1.95, 'tires reach grass height: ' + JSON.stringify({start:[x,z], end:engine.bike.group.position}));
        engine.keys.clear();
        engine.keys.add('KeyS');
        for (let i=0; i<360; i++) { engine.world.step(); engine.updateBike(1/60); }
        assert.ok(engine.bike.group.position[axis] * sign > (axis === 'x' ? 72 : sign > 0 ? 62 : 66), 'bike can reverse back down to beach');
        assert.equal(supportHeight(engine.island.colliders, engine.bike.group.position.x, engine.bike.group.position.z), null, 'bike can reverse from shore onto water');
        assert.ok(engine.bike.speed < -5, 'water does not stop the bike');
        assert.ok(engine.bike.group.position.y >= engine.island.getWaterHeightAt(engine.bike.group.position.x,engine.bike.group.position.z,0), 'bike floats above waves');
        engine.keys.clear();
      }
      const prepareJump=(x=0,z=20,speed=0)=>{
        engine.keys.clear();engine.setTouchMove(0,0);
        engine.bike.group.position.set(x,2.16,z);engine.bike.group.rotation.y=0;engine.bike.speed=speed;
        engine.lastBikeGround.copy(engine.bike.group.position);
        engine.bikeAirborne=false;engine.bikeJumpHeld=false;engine.bikeVerticalVel=0;engine.bikeFlying=false;engine.bikeFlightRequested=false;
        engine.playerBody.setTranslation({x,y:3.01,z},true);
        engine.playerBody.setNextKinematicTranslation({x,y:3.01,z});engine.world.step();
      };
      const bikeFrame=()=>{engine.world.step();engine.updateBike(1/60);};
      prepareJump();engine.keys.add('Space');bikeFrame();engine.keys.delete('Space');
      for(let i=0;i<600;i++)bikeFrame();
      assert.equal(engine.bikeFlying,true,'single Space tap keeps flight enabled for ten seconds');
      assert.ok(engine.bike.group.position.y>6.9,'bike reaches and holds takeoff altitude');
      const hoverHeight=engine.bike.group.position.y;
      engine.setTouchAction('KeyQ',true);
      for(let i=0;i<120;i++)bikeFrame();
      engine.setTouchAction('KeyQ',false);
      assert.ok(engine.bike.group.position.y>hoverHeight+12,'mobile Up climbs');
      engine.setTouchAction('ShiftLeft',true);
      for(let i=0;i<60;i++)bikeFrame();
      engine.setTouchAction('ShiftLeft',false);
      assert.ok(engine.bike.group.position.y<hoverHeight+13,'mobile Down descends');
      engine.keys.add('Space');bikeFrame();
      for(let i=0;i<240;i++)bikeFrame();
      assert.equal(engine.bikeFlying,false,'second Space press disables flight, holding does not retrigger');
      assert.equal(engine.bikeAirborne,false,'bike lands on road');
      prepareJump(200,200,18);engine.keys.add('KeyW');
      for(let i=0;i<120;i++)bikeFrame();
      assert.ok(engine.bike.group.position.z>220,'bike rides forward on open water');
      assert.ok(Math.abs(engine.bike.group.position.y-engine.island.getWaterHeightAt(200,engine.bike.group.position.z,0)-0.32)<0.05,'water landing floats without teleporting');
      engine.keys.clear();engine.mode='bike';engine.toggleBikeFlight();bikeFrame();
      for(let i=0;i<180;i++)bikeFrame();
      assert.equal(engine.bikeFlying,true,'mobile Fly starts flight from water');
      assert.ok(engine.bike.group.position.y>4.5,'takeoff clears water');
      engine.toggleBikeFlight();bikeFrame();
      for(let i=0;i<180;i++)bikeFrame();
      assert.equal(engine.bikeAirborne,false,'mobile Land settles on water');
      assert.ok(engine.bike.group.position.z>220,'water landing keeps location');
      prepareJump(200,200,0);engine.mode='bike';engine.toggleBikeFlight();bikeFrame();
      for(let i=0;i<180;i++)bikeFrame();
      const wall=engine.world.createCollider(RAPIER.ColliderDesc.cuboid(8,20,0.5).setTranslation(200,10,212));
      engine.keys.add('KeyW');
      for(let i=0;i<180;i++)bikeFrame();
      assert.ok(engine.bike.group.position.z<211.3,'sustained flight still collides with walls');
      engine.world.removeCollider(wall,true);
      engine.mode='walk';engine.keys.clear();

      engine.sound.init=()=>{};
      engine.jetplane.group.position.set(200,50,200);engine.jetplane.yaw=0;engine.jetplane.speed=28;
      engine.switchMode('jetplane');engine.switchMode('walk');
      assert.equal(engine.gliding,true,'airborne plane exit automatically deploys glider');
      const exitAltitude=engine.playerPos.y;
      for(let i=0;i<60;i++){engine.world.step();engine.updateWalk(1/60);}
      assert.ok(engine.playerPos.y<exitAltitude-2,'glider descends rather than hovering');
      assert.ok(engine.player.wings.visible,'wings are visible during glide');
      engine.keys.add('Space');
      const flareAltitude=engine.playerPos.y;
      for(let i=0;i<60;i++){engine.world.step();engine.updateWalk(1/60);}
      assert.ok(engine.playerPos.y<flareAltitude-2,'flaring cannot gain altitude');
      engine.keys.clear();
      engine.playerPos.set(-48,43,-49);engine.playerYaw=0;
      engine.playerBody.setTranslation({x:-48,y:43,z:-49},true);
      engine.playerBody.setNextKinematicTranslation({x:-48,y:43,z:-49});
      engine.verticalVel=-3;engine.glideSpeed=12;
      for(let i=0;i<90;i++){engine.world.step();engine.updateWalk(1/60);}
      assert.equal(engine.gliding,false,'gliding lands on floating island');
      assert.equal(engine.player.wings.visible,false,'wings fold on landing');
      engine.jetplane.group.position.set(47,3.2,16);engine.jetplane.speed=0;
      engine.switchMode('jetplane');engine.switchMode('walk');
      assert.equal(engine.gliding,false,'grounded plane exit stays on foot');
      engine.bike.group.position.set(200,18,200);engine.bike.group.rotation.y=Math.PI/2;engine.bike.speed=25;
      engine.switchMode('bike');engine.bikeFlying=true;engine.interact();
      assert.equal(engine.mode,'walk','Exit jumps off the flying motorcycle');
      assert.equal(engine.gliding,true,'airborne motorcycle exit deploys wings');
      assert.ok(Math.abs(engine.playerYaw-Math.PI/2)<0.001,'glide follows motorcycle heading');
      const bikeExitAltitude=engine.playerPos.y,bikeExitX=engine.playerPos.x;
      for(let i=0;i<60;i++){engine.world.step();engine.updateWalk(1/60);}
      assert.ok(engine.player.wings.visible,'motorcycle exit shows glider wings');
      assert.ok(engine.playerPos.y<bikeExitAltitude-2,'motorcycle glide descends');
      assert.ok(engine.playerPos.x>bikeExitX+8,'motorcycle glide carries player forward');
      engine.bike.group.position.set(5.5,2.16,26);engine.bike.speed=0;
      engine.switchMode('bike');engine.interact();
      assert.equal(engine.gliding,false,'grounded motorcycle exit does not deploy wings');
      engine.bike.group.position.set(200,0.32,200);
      engine.switchMode('bike');engine.interact();
      assert.equal(engine.gliding,false,'floating motorcycle exit does not deploy wings');
      engine.world.free();
      engine.setTouchMove(0.5, -0.25);
      assert.equal(engine.getInputAxes().forward, 0.5, 'analog mobile throttle');
      assert.equal(engine.getInputAxes().turn, -0.25, 'analog mobile steering');
      engine.sound.init = () => {};
      engine.setTouchAction('Space', true);
      engine.setTouchAction('ShiftLeft', true);
      assert.equal(engine.getInputAxes().space, true, 'mobile jump/boost');
      assert.equal(engine.getInputAxes().shift, true, 'mobile sprint/brake');
      engine.setTouchAction('Space', false);
      assert.equal(engine.getInputAxes().shift, true, 'releasing boost preserves brake');
      engine.renderer = { domElement: { setPointerCapture() {} } };
      const cameraEvent = (id,x,y,type='pointermove') => ({pointerId:id,clientX:x,clientY:y,pointerType:'touch',type,preventDefault(){}});
      const initialYaw = engine.camYaw;
      engine.onTouchCamera(cameraEvent(1,100,100,'pointerdown'));
      engine.onTouchCamera(cameraEvent(1,130,100));
      assert.notEqual(engine.camYaw, initialYaw, 'swipe rotates camera');
      assert.equal(engine.getInputAxes().forward, 0.5, 'camera swipe preserves joystick');
      engine.onTouchCamera(cameraEvent(2,200,100,'pointerdown'));
      const initialZoom = engine.camDistance;
      engine.onTouchCamera(cameraEvent(2,240,100));
      assert.ok(engine.camDistance < initialZoom, 'pinch out zooms closer');
      engine.onTouchCameraEnd(cameraEvent(2,240,100,'pointercancel'));
      assert.equal(engine.cameraTouches.size, 1, 'cancel releases only its camera touch');
      engine.clearInput();
      assert.deepEqual(engine.getInputAxes(), {forward:0,turn:0,shift:false,space:false}, 'focus loss releases mobile input');
      engine.keys.add('KeyW');
      assert.equal(engine.getInputAxes().forward, 1, 'desktop keyboard still works');
      engine.keys.clear();
      for (const [x,z,t] of [[0,0,0], [24,80,10], [-150,90,123], [350,-350,9999]]) {
        const h = waterHeight(x,z,t);
        assert.ok(Number.isFinite(h) && Math.abs(h) <= 0.356, 'bounded ocean swells');
        assert.equal(island.getWaterHeightAt(x,z,t), h, 'boat buoyancy uses rendered wave spectrum');
      }
      assert.equal(supportHeight(island.colliders, 100, 100), null, 'ocean cannot support tires');
      assert.equal(supportHeight(island.colliders, 0, 74), 2.1, 'bridge supports tires above water');
      assert.equal(supportHeight(island.colliders, 47, 10), 2.15, 'runway elevation');
      assert.equal(hullIsClear(island.colliders, 24, 80, Math.PI), true, 'harbor spawn clears dock');
      assert.equal(hullIsClear(island.colliders, 0, 20, 0), false, 'boat blocked by land');
      assert.equal(hullIsClear(island.colliders, 24, 74, 0), false, 'hull blocked by dock');
      assert.equal(hullIsClear(island.colliders, 110, 100, 0), true, 'open water navigable');
      assert.equal(flightBlocked(island.colliders, {x:-40,y:8,z:-20}, {x:10,y:8,z:-20}), true, 'swept jet catches building at speed');
      assert.equal(flightBlocked(island.colliders, {x:100,y:90,z:100}, {x:130,y:90,z:130}), false, 'open sky navigable');
      const player = new Player();
      let characterMeshes=0;
      player.group.traverse(node=>{
        if(!node.isMesh)return;
        characterMeshes++;
        assert.ok(node.material.vertexColors, 'character keeps voxel surface colors');
        assert.ok(node.geometry.userData.softenedVoxels, 'character surfaces receive corner smoothing');
        const normals=node.geometry.attributes.normal;
        let roundedNormals=0;
        for(let i=0;i<normals.count;i++) {
          const length=Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i));
          assert.ok(Math.abs(length-1)<0.001, 'smoothed surface normals remain normalized');
          if(Math.abs(normals.getX(i))>0.1 && Math.abs(normals.getY(i))>0.1)roundedNormals++;
        }
        assert.ok(roundedNormals>0, 'surface shading blends across voxel corners');
      });
      assert.ok(characterMeshes<=12, 'character details remain merged for mobile rendering');
      for (const pose of ['idle', 'run', 'jump', 'glide', 'bike', 'boat', 'jetplane']) player.updateAnimation(1/60, pose, 1);
      for (const model of [player, new VoxelBike(), new VoxelBoat(), new VoxelJetplane()]) {
        model.group.updateMatrixWorld(true);
        let vertices = 0;
        model.group.traverse(node => {
          if (!node.isMesh) return;
          const pos = node.geometry.attributes.position;
          vertices += pos.count;
          assert.ok(Array.from(pos.array).every(Number.isFinite), 'finite model geometry');
        });
        assert.ok(vertices > 1000, 'detailed model generated');
      }
      const particles = { emit() {} };
      const bike = new VoxelBike();
      bike.update(1/60, 0, {forward:0, turn:1, boost:false, brake:false}, particles);
      assert.equal(bike.group.rotation.y, 0, 'stationary motorcycle cannot spin in place');
      bike.speed = 20;
      bike.update(0.1, 0, {forward:0, turn:0, boost:false, brake:true}, particles);
      assert.ok(bike.speed < 10, 'motorcycle brake slows wheels');
      const boat = new VoxelBoat();
      boat.speed = 15;
      boat.update(0.1, 0, {forward:0, turn:0, boost:false, brake:true}, particles, () => 0);
      assert.ok(boat.speed < 10, 'boat brake applies water drag');
      const jet = new VoxelJetplane();
      jet.speed = 28;
      for (let i=0; i<240; i++) jet.update(1/60, i/60, {forward:0, turn:0, boost:false, brake:true}, particles);
      assert.ok(jet.speed < 1, 'jet can decelerate to stop for landing');
      assert.ok(jet.gear.visible && jet.gear.scale.y > 0.95, 'landing gear extends at landing speed');
      jet.group.position.y = 50;
      jet.speed = 28;
      for(let i=0;i<120;i++) jet.update(1/60,i/60,{forward:0,turn:0.5,boost:false,brake:false},particles);
      assert.equal(jet.gear.visible, false, 'landing gear retracts in cruise');
      assert.ok(Math.abs(jet.ailerons[0].rotation.x)>0.1, 'ailerons respond to steering');
      console.log('PASS: shoreline, bridge, dock, open-water, swept-flight collisions and all character/vehicle geometry.');
    `,
    resolveDir: process.cwd(),
    sourcefile: 'vehicle-checks.ts',
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
try {
  await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

