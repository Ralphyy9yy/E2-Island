import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Sculpted explorer, retaining the joint pivots used by Player animations. */
export function createCharacter() {
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const teal = '#247d79', trim = '#185b59', cream = '#eee6d1', skin = '#d59a65', hair = '#382b27', pants = '#403c43';
  function add(parent: THREE.Group, geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: color === skin ? 0.64 : color === hair ? 0.7 : 0.88 }));
    const mesh = new THREE.Mesh(geometry, materials.get(color));
    mesh.position.set(x,y,z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh);
    return mesh;
  }
  function box(parent: THREE.Group, color: string, size: [number,number,number], pos: [number,number,number], radius = 0.025) {
    return add(parent, new RoundedBoxGeometry(...size, 2, Math.min(radius, ...size.map(v => v*0.45))), color, ...pos);
  }
  function oval(parent: THREE.Group, color: string, size: [number,number,number], pos: [number,number,number]) {
    const mesh = add(parent, new THREE.SphereGeometry(1,16,12), color, ...pos); mesh.scale.set(...size); return mesh;
  }
  function seam(parent: THREE.Group, color: string, points: number[][], radius: number) {
    return add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0],p[1],p[2]))),12,radius,5,false),color,0,0,0);
  }
  // Beveled cross sections shape the jaw and temples without a cubic head
  // or the inflated cheeks of the previous model.
  function sculpt(parent: THREE.Group, color: string, rings: number[][]) {
    const vertices: number[] = [], indices: number[] = [];
    for (const [y,w,d] of rings) {
      for(let i=0;i<24;i++) {
        const angle=i*Math.PI*2/24;
        vertices.push(Math.cos(angle)*w,y,Math.sin(angle)*d);
      }
    }
    for(let r=0;r<rings.length-1;r++) for(let i=0;i<24;i++) {
      const a=r*24+i,b=r*24+(i+1)%24,c=(r+1)*24+i,d=(r+1)*24+(i+1)%24;
      indices.push(a,c,b,b,c,d);
    }
    for(let i=1;i<23;i++) { indices.push(0,i+1,i); const n=(rings.length-1)*24; indices.push(n,n+i,n+i+1); }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    return add(parent,geometry,color,0,0,0);
  }
  const head=new THREE.Group(); head.position.y=1.24;
  sculpt(head,skin,[[0.04,0.10,0.12],[0.08,0.15,0.155],[0.17,0.195,0.19],[0.27,0.215,0.20],[0.38,0.21,0.19],[0.46,0.175,0.155],[0.50,0.10,0.09]]);
  for(const side of [-1,1]) {
    oval(head,skin,[0.037,0.057,0.035],[side*0.21,0.255,-0.005]);
    box(head,'#b87851',[0.022,0.046,0.015],[side*0.25,0.255,0.032],0.006);
    oval(head,'#e8ddd0',[0.038,0.021,0.012],[side*0.088,0.30,0.183]);
    oval(head,'#513b29',[0.014,0.018,0.008],[side*0.085,0.30,0.194]);
    oval(head,'#201d1c',[0.007,0.012,0.005],[side*0.085,0.30,0.201]);
    seam(head,'#985e40',[[side*0.05,0.314,0.19],[side*0.088,0.325,0.19],[side*0.122,0.312,0.166]],0.005);
    box(head,'#ffffff',[0.006,0.007,0.004],[side*0.085-0.003,0.305,0.207],0.002);
    const brow=box(head,hair,[0.085,0.014,0.015],[side*0.09,0.352,0.18],0.005);
    brow.rotation.z=side*-0.17;
  }
  oval(head,'#ca8d5e',[0.025,0.055,0.026],[0,0.245,0.204]);
  oval(head,skin,[0.031,0.023,0.025],[0,0.219,0.225]);
  seam(head,'#985c48',[[-0.05,0.157,0.183],[0,0.153,0.199],[0.05,0.16,0.183]],0.007);
  seam(head,'#b87860',[[-0.04,0.149,0.183],[0,0.14,0.196],[0.04,0.151,0.183]],0.007);
  // Compact swept locks, with individually beveled planes like the reference.
  oval(head,hair,[0.225,0.17,0.205],[0,0.46,-0.035]);
  oval(head,hair,[0.19,0.16,0.085],[0,0.30,-0.155]);
  for(const [x,y,z,w,h,d,tilt] of [
    [-0.19,0.43,0.055,0.14,0.23,0.22,-0.45],[-0.15,0.55,0.08,0.19,0.13,0.24,-0.4],
    [-0.07,0.62,0.01,0.20,0.12,0.28,-0.3],[0.07,0.60,-0.02,0.20,0.13,0.29,-0.35],
    [0.18,0.51,0.015,0.13,0.20,0.22,0.2],[-0.14,0.43,0.185,0.11,0.22,0.10,-0.6],
    [-0.055,0.49,0.185,0.11,0.19,0.10,-0.6],[0.045,0.53,0.17,0.12,0.16,0.11,-0.6],
    [-0.21,0.30,-0.09,0.085,0.16,0.17,-0.2],[0.21,0.30,-0.09,0.085,0.16,0.17,0.2],
    [-0.13,0.38,-0.19,0.14,0.15,0.09,-0.35],[0.08,0.42,-0.19,0.17,0.17,0.10,-0.3],
  ]) {
    const lock=oval(head,y>0.55?'#47352e':hair,[w*0.55,h*0.6,d*0.55],[x,y-0.025,z]); lock.rotation.z=tilt;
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
  for(const side of [-1,1]) {
    seam(torso,'#398a83',[[side*0.08,0.46,0.14],[side*0.07,0.28,0.151],[side*0.06,0.08,0.135]],0.004);
    seam(torso,'#1c6965',[[side*0.21,0.16,0.07],[side*0.17,0.13,0.10],[side*0.19,0.10,0.11]],0.006);
  }
  const elbows: THREE.Group[]=[], knees: THREE.Group[]=[];
  function arm(side:number) {
    const pivot=new THREE.Group(); pivot.position.set(side*0.30,1.14,0);
    const sleeve=sculpt(pivot,teal,[[-0.25,0.075,0.085],[-0.14,0.092,0.10],[-0.03,0.105,0.105],[0.025,0.075,0.08]]); sleeve.rotation.z=side*0.08;
    box(pivot,cream,[0.045,0.265,0.04],[side*0.07,-0.11,0.103],0.018);
    const elbow=new THREE.Group(); elbow.position.y=-0.25;
    sculpt(elbow,teal,[[-0.18,0.07,0.08],[-0.08,0.085,0.09],[0.02,0.08,0.085]]);
    box(elbow,trim,[0.19,0.06,0.21],[0,-0.185,0],0.023);
    oval(elbow,skin,[0.083,0.105,0.075],[0,-0.275,0.01]);
    oval(elbow,'#c98c59',[0.033,0.057,0.039],[-side*0.068,-0.253,0.052]);
    pivot.add(elbow); elbows.push(elbow); return pivot;
  }
  function leg(side:number) {
    const pivot=new THREE.Group(); pivot.position.set(side*0.14,0.68,0);
    sculpt(pivot,pants,[[-0.30,0.092,0.105],[-0.17,0.12,0.128],[-0.03,0.115,0.125],[0.025,0.10,0.11]]);
    box(pivot,'#5c5359',[0.065,0.14,0.19],[side*0.12,-0.16,0.015],0.025);
    box(pivot,'#75676c',[0.075,0.025,0.20],[side*0.12,-0.105,0.02],0.008);
    const knee=new THREE.Group(); knee.position.y=-0.30;
    sculpt(knee,pants,[[-0.22,0.075,0.09],[-0.10,0.095,0.11],[0.02,0.09,0.10]]);
    box(knee,'#60545b',[0.16,0.07,0.028],[0,-0.015,0.115],0.015);
    box(knee,'#b94e3c',[0.22,0.18,0.29],[0,-0.265,0.03],0.025);
    box(knee,'#e1d3b8',[0.24,0.055,0.35],[0,-0.345,0.065],0.022);
    box(knee,cream,[0.215,0.065,0.13],[0,-0.30,0.185],0.025);
    for (const y of [-0.225,-0.26]) box(knee,cream,[0.13,0.018,0.02],[0,y,0.177],0.007);
    pivot.add(knee); knees.push(knee); return pivot;
  }
  const leftArm=arm(1),rightArm=arm(-1),leftLeg=leg(1),rightLeg=leg(-1);
  head.scale.set(0.64,0.65,0.67); head.position.y=1.40;
  torso.position.y=0.87; torso.scale.set(0.95,1.04,0.95);
  for(const arm of [leftArm,rightArm]) {
    arm.position.y=1.35; arm.position.x*=0.88; arm.scale.set(0.85,1.12,0.9);
  }
  for(const leg of [leftLeg,rightLeg]) {
    leg.position.y=0.87; leg.scale.set(0.88,1.25,0.9);
  }
  return {head,torso,leftArm,rightArm,leftLeg,rightLeg,elbows,knees};
}
