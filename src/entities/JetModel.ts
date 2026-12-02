import * as THREE from 'three';

export function createJetModel() {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xd8e2e7, metalness: 0.45, roughness: 0.35 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x295971, metalness: 0.35, roughness: 0.4 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x7d8990, metalness: 0.75, roughness: 0.3 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x20272b, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x17242b, roughness: 0.65 });
  function mesh(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x=0,y=0,z=0) {
    const item = new THREE.Mesh(geometry, material);item.position.set(x,y,z);
    item.castShadow=item.receiveShadow=true; parent.add(item);return item;
  }
  const profile=[[-3.65,0.08],[-3.1,0.25],[-2.1,0.44],[-0.7,0.52],[1.1,0.51],[2.1,0.4],[2.9,0.26],[3.55,0.07],[3.75,0]];
  const hull=mesh(group,new THREE.LatheGeometry(profile.map(([z,r])=>new THREE.Vector2(r,z)),24),paint,0,0.18,0);
  hull.rotation.x=Math.PI/2; hull.scale.z=0.88;
  // Cockpit tub, clear canopy, seat and instrument coaming.
  mesh(group,new THREE.BoxGeometry(0.56,0.12,1.55),dark,0,0.51,0.95);
  mesh(group,new THREE.BoxGeometry(0.32,0.36,0.14),dark,0,0.58,0.3);
  mesh(group,new THREE.BoxGeometry(0.38,0.18,0.22),dark,0,0.62,1.7);
  const glass=new THREE.MeshPhysicalMaterial({color:0x739cac,metalness:0.15,roughness:0.12,transparent:true,opacity:0.38,depthWrite:false,side:THREE.DoubleSide});
  const canopy=mesh(group,new THREE.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2),glass,0,0.53,0.95);
  canopy.scale.set(0.43,0.82,1.15);canopy.castShadow=false;
  for(const z of [0.05,1.55]) {
    const frame=mesh(group,new THREE.TorusGeometry(1,0.018,5,20,Math.PI),metal,0,0.53,z);
    frame.scale.set(0.40,z<1?0.64:0.52,1);
  }
  function wing(points: number[][], y:number, material:THREE.Material, thickness=0.075) {
    const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,z)));
    const part=mesh(group,new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:0.025,bevelThickness:0.018}),material,0,y,0);
    part.rotation.x=Math.PI/2;return part;
  }
  const ailerons: THREE.Group[]=[];
  for(const side of [-1,1]) {
    wing([[side*0.43,0.9],[side*3.55,-1.15],[side*3.7,-1.8],[side*3.2,-2.02],[side*0.45,-0.85]],0.17,paint);
    wing([[side*0.22,-2.45],[side*1.6,-3.18],[side*1.65,-3.55],[side*0.2,-3.25]],0.49,blue,0.055);
    const winglet=mesh(group,new THREE.BoxGeometry(0.055,0.4,0.52),blue,side*3.55,0.36,-1.57);
    winglet.rotation.z=side*-0.28;
    const control=new THREE.Group(); control.position.set(side*2.55,0.18,-1.54);
    control.rotation.y=side*0.4;
    mesh(control,new THREE.BoxGeometry(1.05,0.045,0.22),blue,0,0,-0.12);group.add(control);ailerons.push(control);
    // Rear-mounted turbofans with open intakes and visible fan blades.
    mesh(group,new THREE.BoxGeometry(0.5,0.08,0.45),blue,side*0.65,0.14,-2.15);
    const engine=mesh(group,new THREE.CylinderGeometry(0.31,0.25,1.4,20,1,true),paint,side*0.94,0.14,-2.2);engine.rotation.x=Math.PI/2;
    const intake=mesh(group,new THREE.TorusGeometry(0.285,0.035,6,20),metal,side*0.94,0.14,-1.5);
    const fan=new THREE.Group();fan.position.set(side*0.94,0.14,-1.56);group.add(fan);
    mesh(fan,new THREE.CircleGeometry(0.26,20),dark);
    for(let blade=0;blade<9;blade++) {
      const angle=blade*Math.PI*2/9;
      const vane=mesh(fan,new THREE.BoxGeometry(0.055,0.18,0.014),metal,Math.sin(angle)*0.14,Math.cos(angle)*0.14,0.012);vane.rotation.z=-angle+0.25;
    }
    mesh(fan,new THREE.SphereGeometry(0.075,10,6),metal,0,0,0.035);
    const nozzle=mesh(group,new THREE.CylinderGeometry(0.19,0.23,0.28,16,1,true),metal,side*0.94,0.14,-2.98);nozzle.rotation.x=Math.PI/2;
    const lightMaterial=new THREE.MeshBasicMaterial({color:side>0?0xff5145:0x70e4a0,toneMapped:false});
    mesh(group,new THREE.SphereGeometry(0.045,6,4),lightMaterial,side*3.65,0.22,-1.8);
  }
  // Swept vertical stabilizer.
  const fin=new THREE.Shape([new THREE.Vector2(-3.45,0.35),new THREE.Vector2(-3.3,1.65),new THREE.Vector2(-2.9,1.7),new THREE.Vector2(-2.1,0.4)]);
  const vertical=mesh(group,new THREE.ExtrudeGeometry(fin,{depth:0.065,bevelEnabled:false}),blue);
  vertical.rotation.y=-Math.PI/2;vertical.position.x=0.0325;
  const gear=new THREE.Group();group.add(gear);
  for(const [x,z] of [[-0.78,-0.45],[0.78,-0.45],[0,2]]) {
    mesh(gear,new THREE.CylinderGeometry(0.032,0.04,0.48,8),metal,x,-0.28,z);
    const tire=mesh(gear,new THREE.TorusGeometry(0.135,0.055,7,14),rubber,x,-0.53,z);tire.rotation.y=Math.PI/2;
    const hub=mesh(gear,new THREE.CylinderGeometry(0.075,0.075,0.12,10),metal,x,-0.53,z);hub.rotation.z=Math.PI/2;
  }
  return {group,gear,ailerons};
}
