import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Sculpted explorer, retaining the joint pivots used by Player animations. */
export function createCharacter() {
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const teal = '#247d79', trim = '#185b59', cream = '#eee6d1', skin = '#d59a65', hair = '#382b27', pants = '#403c43';
  function add(parent: THREE.Group, geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.83 }));
    const mesh = new THREE.Mesh(geometry, materials.get(color));
    mesh.position.set(x,y,z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh);
    return mesh;
  }
  function box(parent: THREE.Group, color: string, size: [number,number,number], pos: [number,number,number], radius = 0.025) {
    return add(parent, new RoundedBoxGeometry(...size, 2, Math.min(radius, ...size.map(v => v*0.45))), color, ...pos);
  }
  function oval(parent: THREE.Group, color: string, size: [number,number,number], pos: [number,number,number]) {
    const mesh = add(parent, new THREE.SphereGeometry(1,12,8), color, ...pos); mesh.scale.set(...size); return mesh;
  }
  function seam(parent: THREE.Group, color: string, points: number[][], radius: number) {
    return add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0],p[1],p[2]))),12,radius,5,false),color,0,0,0);
  }
  const head = new THREE.Group(); head.position.y = 1.24;
  box(head,skin,[0.45,0.50,0.42],[0,0.28,0],0.115);
  oval(head,'#dfaa7a',[0.18,0.14,0.08],[0,0.14,0.16]);
  for (const side of [-1,1]) {
    oval(head,skin,[0.055,0.085,0.05],[side*0.225,0.25,0]);
    oval(head,'#b87851',[0.026,0.045,0.015],[side*0.25,0.25,0.028]);
    oval(head,'#fff7e6',[0.055,0.071,0.021],[side*0.097,0.31,0.207]);
    oval(head,'#583b28',[0.029,0.05,0.013],[side*0.09,0.305,0.227]);
    oval(head,'#211d1d',[0.018,0.037,0.009],[side*0.087,0.305,0.239]);
    oval(head,'#ffffff',[0.011,0.015,0.006],[side*0.087-0.008,0.326,0.247]);
    const brow=box(head,hair,[0.116,0.026,0.024],[side*0.098,0.403,0.207],0.01); brow.rotation.z=side*-0.13;
  }
  oval(head,'#d08b56',[0.037,0.046,0.037],[0,0.226,0.223]);
  seam(head,'#743e30',[[-0.066,0.16,0.222],[0,0.137,0.235],[0.074,0.172,0.219]],0.012);
  box(head,'#fff0d6',[0.083,0.016,0.012],[0.008,0.157,0.24],0.006);
  oval(head,hair,[0.245,0.22,0.218],[0,0.47,-0.045]);
  oval(head,hair,[0.215,0.19,0.12],[0,0.32,-0.15]);
  for (const [x,y,z,sx,sy,sz,tilt] of [
    [-0.19,0.45,0.08,0.10,0.16,0.12,-0.5],[-0.13,0.59,0.04,0.13,0.10,0.15,-0.45],
    [-0.02,0.64,-0.02,0.14,0.09,0.16,-0.3],[0.11,0.60,0.02,0.13,0.10,0.14,-0.25],
    [0.20,0.49,0.03,0.085,0.14,0.12,0.3],[-0.12,0.46,0.17,0.09,0.14,0.07,-0.65],
    [-0.025,0.51,0.18,0.09,0.13,0.07,-0.6],[0.09,0.52,0.16,0.09,0.12,0.07,-0.6],
    [-0.20,0.31,-0.09,0.07,0.12,0.12,-0.2],[0.20,0.31,-0.09,0.07,0.12,0.12,0.2],
  ]) {
    const lock=add(head,new THREE.SphereGeometry(1,7,5),y>0.55?'#493630':hair,x,y,z);
    lock.scale.set(sx,sy,sz); lock.rotation.z=tilt;
  }
  seam(head,'#30b6a5',[[0.14,0.60,0.15],[0.065,0.53,0.222],[0.025,0.43,0.234],[-0.05,0.38,0.217]],0.029);
  const torso=new THREE.Group(); torso.position.y=0.68;
  box(torso,teal,[0.48,0.48,0.29],[0,0.27,0],0.095);
  box(torso,trim,[0.43,0.065,0.29],[0,0.04,0],0.025);
  box(torso,cream,[0.17,0.40,0.024],[0,0.27,0.147],0.015);
  oval(torso,skin,[0.09,0.10,0.085],[0,0.54,0]);
  for (const side of [-1,1]) {
    const collar=box(torso,trim,[0.10,0.13,0.07],[side*0.092,0.485,0.115],0.02); collar.rotation.z=side*-0.3;
    box(torso,'#206a67',[0.12,0.10,0.035],[side*0.16,0.30,0.153],0.015);
    box(torso,'#5eaaa0',[0.13,0.022,0.04],[side*0.16,0.345,0.16],0.008);
  }
  seam(torso,'#55453b',[[-0.21,0.52,0.12],[-0.02,0.29,0.183],[0.22,0.05,0.16]],0.024);
  seam(torso,'#55453b',[[-0.21,0.52,-0.12],[-0.02,0.29,-0.164],[0.22,0.05,-0.12]],0.024);
  box(torso,'#d9a51d',[0.22,0.18,0.11],[0.25,0.025,0.12],0.035);
  box(torso,'#f1c438',[0.23,0.065,0.12],[0.25,0.097,0.13],0.02);
  box(torso,'#6a5425',[0.033,0.047,0.014],[0.25,0.06,0.198],0.006);
  const elbows: THREE.Group[]=[], knees: THREE.Group[]=[];
  function arm(side:number) {
    const pivot=new THREE.Group(); pivot.position.set(side*0.30,1.14,0);
    const sleeve=box(pivot,teal,[0.21,0.29,0.23],[0,-0.115,0],0.085); sleeve.rotation.z=side*0.08;
    box(pivot,cream,[0.045,0.265,0.04],[side*0.07,-0.11,0.103],0.018);
    const elbow=new THREE.Group(); elbow.position.y=-0.25;
    box(elbow,teal,[0.19,0.22,0.205],[0,-0.08,0],0.07);
    box(elbow,trim,[0.19,0.06,0.21],[0,-0.185,0],0.023);
    oval(elbow,skin,[0.083,0.105,0.075],[0,-0.275,0.01]);
    oval(elbow,'#c98c59',[0.033,0.057,0.039],[-side*0.068,-0.253,0.052]);
    pivot.add(elbow); elbows.push(elbow); return pivot;
  }
  function leg(side:number) {
    const pivot=new THREE.Group(); pivot.position.set(side*0.14,0.68,0);
    box(pivot,pants,[0.25,0.33,0.27],[0,-0.135,0],0.075);
    box(pivot,'#5c5359',[0.065,0.14,0.19],[side*0.12,-0.16,0.015],0.025);
    box(pivot,'#75676c',[0.075,0.025,0.20],[side*0.12,-0.105,0.02],0.008);
    const knee=new THREE.Group(); knee.position.y=-0.30;
    box(knee,pants,[0.22,0.24,0.235],[0,-0.10,0],0.065);
    box(knee,'#60545b',[0.16,0.07,0.028],[0,-0.015,0.115],0.015);
    box(knee,'#b94e3c',[0.225,0.18,0.29],[0,-0.265,0.03],0.05);
    box(knee,'#e1d3b8',[0.24,0.055,0.35],[0,-0.345,0.065],0.022);
    box(knee,cream,[0.215,0.065,0.13],[0,-0.30,0.185],0.025);
    for (const y of [-0.225,-0.26]) box(knee,cream,[0.13,0.018,0.02],[0,y,0.177],0.007);
    pivot.add(knee); knees.push(knee); return pivot;
  }
  const leftArm=arm(1),rightArm=arm(-1),leftLeg=leg(1),rightLeg=leg(-1);
  return {head,torso,leftArm,rightArm,leftLeg,rightLeg,elbows,knees};
}
