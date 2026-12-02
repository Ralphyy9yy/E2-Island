import * as THREE from 'three';

/** Round a merged voxel surface once at construction time, preserving colors. */
export function softenVoxelSurface(geometry: THREE.BufferGeometry): void {
  const positions = geometry.getAttribute('position');
  const index = geometry.index;
  if (!index) return;
  const lookup = new Map<string, number>();
  const nodes: THREE.Vector3[] = [];
  const links: Set<number>[] = [];
  const vertexNode: number[] = [];
  // Weld by position, independently of material colors and original face normals.
  for (let i=0;i<positions.count;i++) {
    const p = new THREE.Vector3().fromBufferAttribute(positions,i);
    const key = [p.x,p.y,p.z].map(v=>Math.round(v*100000)).join(',');
    let node = lookup.get(key);
    if (node === undefined) { node=nodes.length;lookup.set(key,node);nodes.push(p);links.push(new Set()); }
    vertexNode.push(node);
  }
  // VoxelBuilder emits each quad as two triangles. Use its four outer edges
  // so the smoothing does not lean toward a triangulation diagonal.
  for (let i=0;i<index.count;i+=6) {
    const corners=[0,1,2,5].map(offset=>vertexNode[index.getX(i+offset)]);
    for(let edge=0;edge<4;edge++) {
      const a=corners[edge],b=corners[(edge+1)%4];
      links[a].add(b);links[b].add(a);
    }
  }
  // Alternating smoothing and inflation softens corners without shrinking
  // thin details, changing the rig, or adding rendering work each frame.
  for(let iteration=0;iteration<4;iteration++) for(const strength of [0.5,-0.52]) {
    const next=nodes.map((point,i)=>{
      if(!links[i].size)return point.clone();
      const average=new THREE.Vector3();
      for(const neighbor of links[i])average.add(nodes[neighbor]);
      return point.clone().lerp(average.multiplyScalar(1/links[i].size),strength);
    });
    next.forEach((p,i)=>nodes[i].copy(p));
  }
  for(let i=0;i<positions.count;i++) {
    const p=nodes[vertexNode[i]];positions.setXYZ(i,p.x,p.y,p.z);
  }
  const sums=nodes.map(()=>new THREE.Vector3());
  const ab=new THREE.Vector3(),ac=new THREE.Vector3();
  for(let i=0;i<index.count;i+=3) {
    const ids=[0,1,2].map(offset=>vertexNode[index.getX(i+offset)]);
    const normal=ab.subVectors(nodes[ids[1]],nodes[ids[0]]).cross(ac.subVectors(nodes[ids[2]],nodes[ids[0]]));
    ids.forEach(id=>sums[id].add(normal));
  }
  sums.forEach(normal=>normal.normalize());
  const normals=new Float32Array(positions.count*3);
  vertexNode.forEach((node,i)=>sums[node].toArray(normals,i*3));
  geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));
  positions.needsUpdate=true;
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  geometry.userData.softenedVoxels=true;
}
