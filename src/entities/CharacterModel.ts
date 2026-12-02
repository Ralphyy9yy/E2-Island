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
  // Beveled cross sections shape the jaw and temples without a cubic head
  // or the inflated cheeks of the previous model.
  function sculpt(parent: THREE.Group, color: string, rings: number[][]) {
    const vertices: number[] = [], indices: number[] = [];
    for (const [y,w,d] of rings) {
      const bevel=Math.min(w,d)*0.28;
      for (const [x,z] of [[-w+bevel,-d],[w-bevel,-d],[w,-d+bevel],[w,d-bevel],[w-bevel,d],[-w+bevel,d],[-w,d-bevel],[-w,-d+bevel]]) vertices.push(x,y,z);
    }
    for(let r=0;r<rings.length-1;r++) for(let i=0;i<8;i++) {
      const a=r*8+i,b=r*8+(i+1)%8,c=(r+1)*8+i,d=(r+1)*8+(i+1)%8;
      indices.push(a,c,b,b,c,d);
    }
    for(let i=1;i<7;i++) { indices.push(0,i,i+1); const n=(rings.length-1)*8; indices.push(n,n+i+1,n+i); }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    return add(parent,geometry,color,0,0,0);
  }
  const head=new THREE.Group(); head.position.y=1.24;
  sculpt(head,skin,[[0.04,0.125,0.13],[0.08,0.18,0.175],[0.20,0.215,0.20],[0.40,0.22,0.20],[0.49,0.18,0.17]]);
  for(const side of [-1,1]) {
    box(head,skin,[0.065,0.095,0.065],[side*0.22,0.255,-0.005],0.018);
    box(head,'#b87851',[0.022,0.046,0.015],[side*0.25,0.255,0.032],0.006);
    box(head,'#fff4da',[0.066,0.095,0.014],[side*0.092,0.30,0.202],0.009);
    box(head,'#382b23',[0.032,0.076,0.012],[side*0.085,0.296,0.214],0.004);
    box(head,'#ffffff',[0.012,0.023,0.007],[side*0.085-0.006,0.32,0.224],0.002);
    const brow=box(head,hair,[0.096,0.026,0.024],[side*0.093,0.373,0.207],0.005);
    brow.rotation.z=side*-0.17;
  }
  box(head,'#d08b56',[0.042,0.052,0.044],[0,0.229,0.211],0.012);
  const smile=box(head,'#743e30',[0.092,0.038,0.016],[0.014,0.157,0.193],0.009); smile.rotation.z=0.12;
  const teeth=box(head,'#fff0d6',[0.073,0.014,0.012],[0.011,0.169,0.207],0.003); teeth.rotation.z=0.12;
  // Compact swept locks, with individually beveled planes like the reference.
  box(head,hair,[0.43,0.27,0.38],[0,0.47,-0.055],0.055);
  box(head,hair,[0.37,0.23,0.11],[0,0.28,-0.168],0.025);
  for(const [x,y,z,w,h,d,tilt] of [
    [-0.19,0.43,0.055,0.14,0.23,0.22,-0.45],[-0.15,0.55,0.08,0.19,0.13,0.24,-0.4],
    [-0.07,0.62,0.01,0.20,0.12,0.28,-0.3],[0.07,0.60,-0.02,0.20,0.13,0.29,-0.35],
    [0.18,0.51,0.015,0.13,0.20,0.22,0.2],[-0.14,0.43,0.185,0.11,0.22,0.10,-0.6],
    [-0.055,0.49,0.185,0.11,0.19,0.10,-0.6],[0.045,0.53,0.17,0.12,0.16,0.11,-0.6],
    [-0.21,0.30,-0.09,0.085,0.16,0.17,-0.2],[0.21,0.30,-0.09,0.085,0.16,0.17,0.2],
    [-0.13,0.38,-0.19,0.14,0.15,0.09,-0.35],[0.08,0.42,-0.19,0.17,0.17,0.10,-0.3],
  ]) {
    const lock=box(head,y>0.55?'#47352e':hair,[w,h,d],[x,y,z],0.014); lock.rotation.z=tilt;
  }
  for(const [x,y,z,angle] of [[0.12,0.56,0.204,-0.25],[0.085,0.50,0.239,-0.2],[0.035,0.46,0.247,-0.8],[-0.005,0.41,0.251,-0.2],[-0.045,0.375,0.23,-0.65]]) {
    const streak=box(head,'#30b6a5',[0.052,0.076,0.025],[x,y,z],0.005); streak.rotation.z=angle;
  }
  for (let i=0;i<5;i++) {
    const tip=box(head,i%2?'#218a80':'#30a99b',[0.047,0.063,0.035],[-0.115+i*0.055,0.185+(i%2)*0.025,-0.225],0.006);
    tip.rotation.z=-0.25;
  }
  const torso=new THREE.Group(); torso.position.y=0.68;
  sculpt(torso,teal,[[0.025,0.19,0.13],[0.12,0.20,0.14],[0.40,0.24,0.145],[0.50,0.19,0.12]]);
  box(torso,trim,[0.43,0.065,0.29],[0,0.04,0],0.025);
  box(torso,cream,[0.115,0.40,0.024],[0,0.27,0.147],0.015);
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
    const sleeve=box(pivot,teal,[0.20,0.29,0.22],[0,-0.115,0],0.035); sleeve.rotation.z=side*0.08;
    box(pivot,cream,[0.045,0.265,0.04],[side*0.07,-0.11,0.103],0.018);
    const elbow=new THREE.Group(); elbow.position.y=-0.25;
    box(elbow,teal,[0.18,0.22,0.195],[0,-0.08,0],0.03);
    box(elbow,trim,[0.19,0.06,0.21],[0,-0.185,0],0.023);
    oval(elbow,skin,[0.083,0.105,0.075],[0,-0.275,0.01]);
    oval(elbow,'#c98c59',[0.033,0.057,0.039],[-side*0.068,-0.253,0.052]);
    pivot.add(elbow); elbows.push(elbow); return pivot;
  }
  function leg(side:number) {
    const pivot=new THREE.Group(); pivot.position.set(side*0.14,0.68,0);
    box(pivot,pants,[0.24,0.33,0.255],[0,-0.135,0],0.035);
    box(pivot,'#5c5359',[0.065,0.14,0.19],[side*0.12,-0.16,0.015],0.025);
    box(pivot,'#75676c',[0.075,0.025,0.20],[side*0.12,-0.105,0.02],0.008);
    const knee=new THREE.Group(); knee.position.y=-0.30;
    box(knee,pants,[0.21,0.24,0.225],[0,-0.10,0],0.03);
    box(knee,'#60545b',[0.16,0.07,0.028],[0,-0.015,0.115],0.015);
    box(knee,'#b94e3c',[0.22,0.18,0.29],[0,-0.265,0.03],0.025);
    box(knee,'#e1d3b8',[0.24,0.055,0.35],[0,-0.345,0.065],0.022);
    box(knee,cream,[0.215,0.065,0.13],[0,-0.30,0.185],0.025);
    for (const y of [-0.225,-0.26]) box(knee,cream,[0.13,0.018,0.02],[0,y,0.177],0.007);
    pivot.add(knee); knees.push(knee); return pivot;
  }
  const leftArm=arm(1),rightArm=arm(-1),leftLeg=leg(1),rightLeg=leg(-1);
  return {head,torso,leftArm,rightArm,leftLeg,rightLeg,elbows,knees};
}
