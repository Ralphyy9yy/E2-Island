import * as THREE from 'three';
import { VoxelGrid } from '../voxel/VoxelBuilder';
import { softenVoxelSurface } from '../voxel/SoftenVoxelSurface';

const CELL = 0.025;
const C = {
  skin:'#d79c65', skinLight:'#e6ae78', skinShade:'#bc7f51',
  hair:'#2b211f', hairLight:'#40312c', hairEdge:'#514039',
  teal:'#247d77', tealLight:'#388e85', tealDark:'#195e5b', streak:'#2db6a4',
  cream:'#e9e1c9', pants:'#38353b', pocket:'#4c454d', seam:'#655960',
  red:'#ba503e', redLight:'#d26850', sole:'#d8cbb1', gold:'#e4b62b',
};

export function createCharacter() {
  // Small, merged voxels keep every detail on a consistent grid and avoid
  // disconnected smooth primitives or hundreds of individual cube draw calls.
  const build = (grid: VoxelGrid) => {
    const group=grid.build({voxelSize:CELL,colorVariation:0.008,roughness:0.85,metalness:0,faceShading:false,cornerOcclusion:0.035});
    group.traverse(node=>{if(node instanceof THREE.Mesh)softenVoxelSurface(node.geometry);});
    return group;
  };
  function layer(g:VoxelGrid,y:number,w:number,d:number,color:string,offsetZ=0) {
    for(let x=-w;x<=w;x++) for(let z=-d;z<=d;z++) {
      if(Math.abs(x)>w-2 && Math.abs(z)>d-2 && Math.abs(x)+Math.abs(z)>w+d-2) continue;
      g.set(x,y,z+offsetZ,color);
    }
  }
  function tuft(g:VoxelGrid,cx:number,cy:number,cz:number,rx:number,ry:number,rz:number) {
    for(let x=-rx;x<=rx;x++) for(let y=-ry;y<=ry;y++) for(let z=-rz;z<=rz;z++) {
      if((x/rx)**2+(y/ry)**2+(z/rz)**2>1.16) continue;
      const sweptX=cx+x+Math.floor(y*0.45);
      g.set(sweptX,cy+y,cz+z,y>ry-2?C.hairLight:C.hair);
    }
  }

  const face=new VoxelGrid();
  for(let y=0;y<=17;y++) {
    const w=y<2?5:y<4?6:y>15?6:7;
    layer(face,y,w,y<3?5:6,C.skin);
  }
  for(let y=3;y<=13;y++) for(let x=-5;x<=5;x++) face.set(x,y,6,C.skinLight);
  for(const side of [-1,1]) {
    face.box(side*8,6,-1,side*8,10,2,C.skin);
    face.box(side*9,7,0,side*9,9,1,C.skinShade);
    // Small bright eyes sit flush in the face; brows have a clear expression.
    const x=side>0?3:-5;
    face.box(x,8,7,x+2,11,7,C.cream);
    face.box(x+1,8,8,x+2,10,8,'#35291f');
    face.set(x+1,11,8,'#fff8e4');
    face.box(x-1,13,7,x+2,13,7,C.hair);
    face.set(side>0?x-1:x+2,12,7,C.hair);
    face.box(side*6,5,6,side*6,7,6,C.skin);
  }
  face.box(0,6,7,1,8,8,C.skin);
  face.box(-1,3,6,3,4,7,'#713e2d');
  face.box(-1,4,8,2,4,8,'#f6e6c6');
  face.set(3,5,7,C.skinShade);

  // Back and sides form a continuous haircut; overlapping small tufts give
  // the top and fringe the swept silhouette from the supplied reference.
  for(let y=11;y<=19;y++) layer(face,y,y>17?6:8,y>17?5:7,C.hair,-1);
  for(const side of [-1,1]) face.box(side*7,8,-5,side*8,14,1,C.hair);
  face.box(-6,5,-7,6,13,-6,C.hair);
  for(const values of [
    [-6,17,2,4,3,5],[-3,20,0,5,3,5],[2,21,-1,5,3,5],
    [6,18,0,3,4,5],[-6,13,6,3,4,2],[-3,17,6,3,3,3],
    [1,19,5,3,3,3],[5,19,4,3,3,3],[-5,10,-5,3,3,3],[4,10,-5,3,3,3],
  ]) tuft(face,...values as [number,number,number,number,number,number]);
  for(let i=0;i<7;i++) {
    const x=5-Math.floor(i*1.15),y=22-i;
    face.box(x,y,8,x+1,y+1,9,i<3?'#38bda9':C.streak);
  }
  for(let x=-5;x<=5;x+=2) face.box(x,5+(x%3===0?0:1),-8,x+1,7,-7,'#218c80');
  const head=build(face);head.position.set(-CELL/2,1.24,-CELL/2);

  const jacket=new VoxelGrid();
  for(let y=0;y<=19;y++) layer(jacket,y,y<4?7:y<16?8:7,y<3?4:5,y<2?C.tealDark:C.teal);
  jacket.box(-2,2,6,2,16,6,C.cream);
  jacket.box(-7,1,5,7,2,5,C.cream);
  jacket.box(-3,17,-2,3,20,2,C.skin);
  for(const side of [-1,1]) {
    jacket.box(side*4,16,3,side*6,20,5,C.tealDark);
    jacket.box(side*3,16,6,side*3,18,6,C.cream);
    const x=side>0?4:-7;
    jacket.box(x,8,6,x+3,12,6,C.tealDark);
    jacket.box(x,12,7,x+3,13,7,C.tealLight);
    jacket.set(x+1,11,7,'#a5ac8e');
    jacket.box(side*7,4,5,side*7,7,5,C.tealLight);
  }
  for(let i=0;i<20;i++) {
    const x=-7+Math.floor(i*0.75),y=19-i;
    jacket.box(x,y,7,x+1,y,7,'#524333');
    jacket.box(x,y,-6,x+1,y,-6,'#524333');
  }
  jacket.box(7,-2,2,14,3,7,C.gold);
  jacket.box(7,3,2,14,4,8,'#f0c541');
  jacket.box(8,-1,8,13,1,8,'#c59621');
  jacket.box(10,1,9,11,2,9,'#665029');
  jacket.set(10,2,10,'#d8ccb0');
  const torso=build(jacket);torso.position.set(-CELL/2,0.71,-CELL/2);

  const elbows:THREE.Group[]=[],knees:THREE.Group[]=[];
  function arm(side:number) {
    const pivot=new THREE.Group();pivot.position.set(side*0.275,1.15,0);
    const upper=new VoxelGrid();
    for(let y=-9;y<=1;y++) layer(upper,y,y<-6?3:4,4,C.teal);
    for(let y=-8;y<=0;y++) upper.box(side*3,y,3,side*3,y,4,C.cream);
    upper.box(-2,-7,4,2,-6,4,C.tealDark);
    const upperMesh=build(upper);upperMesh.position.set(-CELL/2,0,-CELL/2);pivot.add(upperMesh);
    const elbow=new THREE.Group();elbow.position.y=-0.225;
    const lower=new VoxelGrid();
    for(let y=-7;y<=1;y++) layer(lower,y,y<-4?3:4,3,y<-5?C.tealDark:C.teal);
    for(let y=-4;y<=0;y++) lower.set(side*3,y,3,C.cream);
    for(let y=-12;y<=-8;y++) layer(lower,y,2,2,y===-12?C.skinShade:C.skinLight);
    lower.box(-side*3,-10,1,-side*3,-9,3,C.skin);
    lower.box(-1,-11,3,1,-10,3,C.skin);
    const lowerMesh=build(lower);lowerMesh.position.set(-CELL/2,0,-CELL/2);elbow.add(lowerMesh);
    pivot.add(elbow);elbows.push(elbow);return pivot;
  }
  function leg(side:number) {
    const pivot=new THREE.Group();pivot.position.set(side*0.135,0.71,0);
    const upper=new VoxelGrid();
    for(let y=-11;y<=0;y++) layer(upper,y,4,4,C.pants);
    upper.box(side*4,-8,-1,side*5,-3,3,C.pocket);
    upper.box(side*4,-4,-1,side*5,-3,3,C.seam);
    upper.set(side*5,-5,1,'#9b9284');
    upper.box(-2,-9,4,2,-8,4,C.seam);
    const thigh=build(upper);thigh.position.set(-CELL/2,0,-CELL/2);pivot.add(thigh);
    const knee=new THREE.Group();knee.position.y=-0.275;
    const lower=new VoxelGrid();
    for(let y=-11;y<=0;y++) layer(lower,y,y<-8?3:4,3,C.pants);
    lower.box(-2,-2,4,2,0,4,C.pocket);
    lower.box(-3,-10,-3,3,-9,3,C.seam);
    for(let y=-16;y<=-11;y++) layer(lower,y,3,5,y===-16?C.sole:C.red,1);
    lower.box(-3,-15,5,3,-14,6,C.cream);
    lower.box(-3,-16,-4,3,-16,6,C.sole);
    lower.box(-2,-11,-2,2,-10,2,C.redLight);
    for(const y of [-12,-13]) lower.box(-2,y,5,2,y,5,C.cream);
    lower.box(side*3,-13,-1,side*3,-12,2,C.cream);
    const shin=build(lower);shin.position.set(-CELL/2,0,-CELL/2);knee.add(shin);
    pivot.add(knee);knees.push(knee);return pivot;
  }
  const leftArm=arm(1),rightArm=arm(-1),leftLeg=leg(1),rightLeg=leg(-1);
  return {head,torso,leftArm,rightArm,leftLeg,rightLeg,elbows,knees};
}
