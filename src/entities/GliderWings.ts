import * as THREE from 'three';
import { VoxelGrid } from '../voxel/VoxelBuilder';
import { softenVoxelSurface } from '../voxel/SoftenVoxelSurface';

export function createGliderWings(): THREE.Group {
  const wings=new THREE.Group();wings.name='Deployable glider wings';
  for(const side of [-1,1]) {
    const grid=new VoxelGrid();
    for(let x=0;x<=28;x++) {
      const top=3-Math.floor(x*0.22),bottom=-18+Math.floor(x*0.35);
      for(let y=bottom;y<=top;y++) {
        const border=y===top||y===bottom||x===28;
        const rib=x%7===0;
        grid.set(side*x,y,0,border?'#92d0c9':rib?'#33494f':(x+Math.floor(y/4))%3===0?'#337f86':'#286a77');
        if(border||rib)grid.set(side*x,y,-1,border?'#528e95':'#33494f');
      }
    }
    const wing=grid.build({voxelSize:0.035,colorVariation:0.01,faceShading:false,cornerOcclusion:0.035});
    wing.position.set(side*0.10,1.06,-0.19);
    wing.rotation.y=side*0.10;
    wing.traverse(node=>{if(node instanceof THREE.Mesh)softenVoxelSurface(node.geometry);});
    wings.add(wing);
  }
  wings.visible=false;
  return wings;
}
