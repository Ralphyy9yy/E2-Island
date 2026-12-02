import * as THREE from 'three';
import { VoxelGrid } from '../voxel/VoxelBuilder';

const FONT: Record<string, string[]> = {
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  '2': ['01110','10001','00001','00010','00100','01000','11111'],
  W: ['10001','10001','10001','10101','10101','11011','10001'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  D: ['11110','10001','10001','10001','10001','10001','11110'],
};

export function createWelcomeSign(): THREE.Group {
  const root = new THREE.Group(); root.name = 'Welcome arch'; root.position.set(0,2,44);
  const frame = new VoxelGrid();
  for (const side of [-1,1]) {
    const x = side*21;
    frame.box(x-2,0,-1,x+2,17,1,'#c1b398');
    frame.box(x-3,0,-2,x+3,2,2,'#9c927e');
    frame.box(x-3,15,-2,x+3,17,2,'#ded0af');
    for (let y=4;y<15;y+=3) frame.box(x-2,y,-1,x+2,y,1,'#ad9f87');
    frame.box(x-1,18,-1,x+1,20,1,'#2f3432');
    frame.set(x,19,1,'#ffdaa0',true);
    frame.set(x,19,-1,'#ffdaa0',true);
  }
  for(let x=-23;x<=23;x++) {
    const rise=Math.round(3*(1-(x/23)**2));
    frame.box(x,15+rise,-2,x,24+rise,2,'#503b2b');
    frame.box(x,15+rise,-2,x,15+rise,2,'#a88a54');
    frame.box(x,24+rise,-2,x,24+rise,2,'#b49a63');
  }
  // A round, stepped globe crest, rather than a flat green rectangle.
  for(let x=-3;x<=3;x++) for(let y=-3;y<=3;y++) for(let z=-2;z<=2;z++) {
    if(x*x+y*y+z*z<=11) frame.set(x,31+y,z, (x<0&&y>0)||(x>0&&y<1) ? '#5b9956' : '#468fae');
  }
  frame.box(-4,27,-1,4,27,1,'#b49a63');
  root.add(frame.build({voxelSize:0.5,colorVariation:0.045}));

  const message='E2 WORLD';
  const width=[...message].reduce((sum,char)=>sum+(char===' '?3:6),-1);
  const letters = new VoxelGrid();
  let cursor=0;
  for(const char of message) {
    if(char===' ') {cursor+=3;continue;}
    const glyph=FONT[char];
    for(let row=0;row<7;row++) for(let col=0;col<5;col++) {
      if(glyph[row][col]!=='1')continue;
      const x=cursor+col;
      const rise=Math.round(3.75*(1-((x-width/2)/(width/2))**2));
      for(const side of [-1,1]) letters.set(x,6-row+rise,side*3,'#ffe1a0',true);
    }
    cursor+=6;
  }
  const text=letters.build({voxelSize:0.4,colorVariation:0});
  text.position.set(-width*0.2,8.4,0);
  text.name='E2 WORLD lettering';
  root.add(text);

  const positions: THREE.Vector3[]=[];
  for(let x=-10.5;x<=10.5;x+=1.05) {
    const rise=1.5*(1-(x/11.5)**2);
    for(const z of [-1.15,1.65]) for(const y of [8.05+rise,11.6+rise]) positions.push(new THREE.Vector3(x,y,z));
  }
  const bulbs=new THREE.InstancedMesh(new THREE.SphereGeometry(0.085,6,4),new THREE.MeshStandardMaterial({color:0xffe4b1,emissive:0xffbd60,emissiveIntensity:3,roughness:0.4}),positions.length);
  const transform=new THREE.Matrix4();
  positions.forEach((position,index)=>bulbs.setMatrixAt(index,transform.makeTranslation(position.x,position.y,position.z)));
  bulbs.name='Warm marquee bulbs';root.add(bulbs);
  // Only three local lights; individual bulbs share one instanced draw call.
  for(const x of [-10.5,10.5]) {
    const lamp=new THREE.PointLight(0xffca85,95,10,2); lamp.position.set(x,9.6,1.5); root.add(lamp);
  }
  const wash=new THREE.PointLight(0xffd49a,100,15,2);wash.position.set(0,10.5,3.5);root.add(wash);
  return root;
}
