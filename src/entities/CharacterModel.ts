import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** An original soft-voxel explorer, with ten merged meshes on the existing rig. */
export function createCharacter() {
  const skin='#dca66f', lightSkin='#e9b985', hair='#302b29', teal='#277f7a';
  const cream='#eee7d5', darkTeal='#1a5e5b', charcoal='#363740';
  const batches=new Map<THREE.Group,THREE.BufferGeometry[]>();
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.78,metalness:0});
  function part(parent:THREE.Group,geometry:THREE.BufferGeometry,color:string,position:number[],rotation:number[]=[0,0,0]) {
    // Bake colors and transforms before merging: no floating overlays, texture
    // requests or separate draw calls for buttons, fingers and hair locks.
    const source=geometry.index?geometry.toNonIndexed():geometry;
    if(source!==geometry)geometry.dispose();
    source.deleteAttribute('uv');
    const transform=new THREE.Matrix4().compose(new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rotation[0],rotation[1],rotation[2])),new THREE.Vector3(1,1,1));
    source.applyMatrix4(transform);
    const count=source.getAttribute('position').count;
    const rgb=new THREE.Color(color),colors=new Float32Array(count*3);
    for(let i=0;i<count;i++)rgb.toArray(colors,i*3);
    source.setAttribute('color',new THREE.BufferAttribute(colors,3));
    if(!batches.has(parent))batches.set(parent,[]);
    batches.get(parent)!.push(source);
  }
  function block(parent:THREE.Group,color:string,size:number[],position:number[],radius=0.018,rotation:number[]=[0,0,0]) {
    part(parent,new RoundedBoxGeometry(size[0],size[1],size[2],2,Math.min(radius,...size.map(n=>n*0.44))),color,position,rotation);
  }
  function curve(parent:THREE.Group,color:string,points:number[][],radius:number) {
    part(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),12,radius,6,false),color,[0,0,0]);
  }
  const head=new THREE.Group();head.name='Head';head.position.y=1.18;
  block(head,skin,[0.56,0.51,0.43],[0,0.29,0],0.065);
  block(head,lightSkin,[0.49,0.40,0.035],[0,0.275,0.205],0.04);
  for(const side of [-1,1]) {
    block(head,skin,[0.075,0.13,0.095],[side*0.285,0.24,0],0.025);
    block(head,'#c98f60',[0.025,0.066,0.024],[side*0.312,0.24,0.043],0.01);
    // A friendly expression drawn along the face instead of bulging eye cubes.
    const cx=side*0.116;
    curve(head,'#313637',[[cx-0.049,0.281,0.237],[cx-0.027,0.315,0.239],[cx+0.013,0.32,0.239],[cx+0.045,0.286,0.237]],0.012);
    curve(head,hair,[[cx-0.05,0.397,0.23],[cx-0.012,0.412,0.236],[cx+0.044,0.40,0.231]],0.015);
    block(head,'#e1a477',[0.067,0.027,0.012],[side*0.174,0.232,0.23],0.012);
  }
  block(head,'#efc495',[0.051,0.044,0.034],[0,0.238,0.241],0.014);
  // Curved open smile, inset teeth and a small tongue.
  const smile=new THREE.Shape();
  smile.moveTo(-0.085,0.16);smile.quadraticCurveTo(0,0.143,0.085,0.16);
  smile.quadraticCurveTo(0.074,0.068,0,0.067);smile.quadraticCurveTo(-0.075,0.075,-0.085,0.16);
  part(head,new THREE.ExtrudeGeometry(smile,{depth:0.008,bevelEnabled:false,curveSegments:14}),'#59332b',[0,0,0.229]);
  block(head,'#fff1d7',[0.125,0.022,0.012],[0,0.143,0.24],0.007);
  block(head,'#dc8b80',[0.066,0.021,0.011],[0,0.084,0.241],0.01);

  // A compact asymmetric haircut built from interlocking beveled voxel locks.
  block(head,hair,[0.585,0.22,0.455],[0,0.515,-0.015],0.04);
  block(head,hair,[0.51,0.26,0.12],[0,0.32,-0.195],0.025);
  for(const [x,y,z,w,h,d,tilt] of [
    [-0.25,0.40,0.04,0.09,0.22,0.28,-0.12],[0.25,0.41,0.01,0.10,0.22,0.30,0.08],
    [-0.21,0.56,0.015,0.17,0.17,0.42,-0.13],[-0.095,0.63,-0.005,0.17,0.14,0.41,-0.17],
    [0.045,0.645,-0.025,0.17,0.13,0.38,-0.12],[0.18,0.60,-0.025,0.16,0.17,0.38,-0.13],
    [-0.19,0.47,0.20,0.12,0.18,0.065,-0.33],[-0.09,0.51,0.21,0.12,0.16,0.07,-0.30],
    [0.01,0.55,0.20,0.12,0.16,0.08,-0.32],[0.12,0.56,0.18,0.12,0.15,0.09,-0.27],
    [-0.18,0.26,-0.19,0.13,0.12,0.10,-0.12],[0.17,0.28,-0.20,0.14,0.12,0.11,0.07],
  ])block(head,y>0.60?'#413a35':hair,[w,h,d],[x,y,z],0.012,[0,0,tilt]);
  for(const [x,y,z,tilt] of [[0.14,0.62,0.185,-0.13],[0.105,0.57,0.228,-0.25],[0.07,0.52,0.247,-0.35]])
    block(head,'#35b5a6',[0.052,0.08,0.022],[x,y,z],0.006,[0,0,tilt]);

  const torso=new THREE.Group();torso.name='Jacket and messenger bag';torso.position.y=0.70;
  block(torso,teal,[0.45,0.47,0.265],[0,0.245,0],0.035);
  block(torso,darkTeal,[0.445,0.045,0.27],[0,0.025,0],0.012);
  block(torso,cream,[0.117,0.405,0.019],[0,0.25,0.139],0.01);
  block(torso,skin,[0.115,0.10,0.11],[0,0.49,0],0.023);
  for(const side of [-1,1]) {
    block(torso,darkTeal,[0.088,0.12,0.058],[side*0.078,0.445,0.126],0.012,[0,0,-side*0.24]);
    block(torso,'#216d69',[0.105,0.095,0.023],[side*0.149,0.28,0.142],0.012);
    block(torso,'#44958c',[0.115,0.019,0.028],[side*0.149,0.32,0.148],0.006);
    block(torso,'#b0b6a2',[0.012,0.012,0.012],[side*0.149,0.30,0.161],0.003);
  }
  block(torso,'#514238',[0.034,0.56,0.022],[0,0.26,0.166],0.006,[0,0,0.68]);
  block(torso,'#514238',[0.034,0.56,0.019],[0,0.26,-0.142],0.006,[0,0,0.68]);
  block(torso,'#d9a927',[0.19,0.135,0.105],[0.205,0.045,0.13],0.019);
  block(torso,'#efc442',[0.20,0.045,0.115],[0.205,0.103,0.137],0.012);
  block(torso,'#715b2a',[0.025,0.036,0.012],[0.205,0.074,0.201],0.004);

  const elbows:THREE.Group[]=[],knees:THREE.Group[]=[];
  function arm(side:number) {
    const pivot=new THREE.Group();pivot.name=side>0?'Left upper arm':'Right upper arm';pivot.position.set(side*0.282,1.14,0);
    block(pivot,teal,[0.175,0.255,0.19],[0,-0.10,0],0.035);
    block(pivot,cream,[0.032,0.226,0.018],[side*0.048,-0.10,0.096],0.008);
    const elbow=new THREE.Group();elbow.name='Forearm and hand';elbow.position.y=-0.225;
    block(elbow,teal,[0.16,0.185,0.174],[0,-0.075,0],0.027);
    block(elbow,darkTeal,[0.17,0.047,0.18],[0,-0.158,0],0.013);
    block(elbow,skin,[0.108,0.105,0.085],[0,-0.235,0.005],0.024);
    block(elbow,lightSkin,[0.036,0.065,0.055],[-side*0.052,-0.222,0.025],0.014,[0,0,-side*0.18]);
    for(let finger=0;finger<3;finger++)block(elbow,lightSkin,[0.024,0.028,0.027],[-0.027+finger*0.027,-0.283,0.026],0.008);
    pivot.add(elbow);elbows.push(elbow);return pivot;
  }
  function leg(side:number) {
    const pivot=new THREE.Group();pivot.name='Cargo thigh';pivot.position.set(side*0.122,0.70,0);
    block(pivot,charcoal,[0.205,0.315,0.235],[0,-0.133,0],0.024);
    block(pivot,'#4b4850',[0.043,0.12,0.14],[side*0.102,-0.16,0.013],0.012);
    block(pivot,'#646069',[0.047,0.024,0.148],[side*0.105,-0.11,0.013],0.006);
    const knee=new THREE.Group();knee.name='Lower leg and sneaker';knee.position.y=-0.275;
    block(knee,charcoal,[0.182,0.25,0.21],[0,-0.105,0],0.022);
    block(knee,'#49464e',[0.132,0.049,0.016],[0,-0.012,0.107],0.008);
    block(knee,'#b94e3f',[0.188,0.15,0.265],[0,-0.295,0.035],0.025);
    block(knee,'#d9ccb3',[0.205,0.046,0.293],[0,-0.382,0.047],0.014);
    block(knee,cream,[0.173,0.045,0.091],[0,-0.33,0.142],0.014);
    for(const y of [-0.271,-0.296])block(knee,cream,[0.10,0.012,0.014],[0,y,0.171],0.004);
    block(knee,cream,[0.013,0.035,0.078],[side*0.095,-0.29,0.026],0.006,[0,side*0.2,0]);
    pivot.add(knee);knees.push(knee);return pivot;
  }
  const leftArm=arm(1),rightArm=arm(-1),leftLeg=leg(1),rightLeg=leg(-1);
  for(const [parent,geometries] of batches) {
    const geometry=mergeGeometries(geometries,false)!;
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    geometry.userData.softenedVoxels=true;
    const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
    geometries.forEach(item=>item.dispose());
  }
  return {head,torso,leftArm,rightArm,leftLeg,rightLeg,elbows,knees};
}
