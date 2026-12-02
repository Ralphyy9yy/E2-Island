import * as THREE from 'three';
import { VoxelGrid } from '../voxel/VoxelBuilder';

export function createCharacter() {
  const skin = '#c58a58', lightSkin = '#e4ac74', teal = '#217c79', cream = '#e7e3cc';
  const mesh = (grid: VoxelGrid) => grid.build({ voxelSize: 0.05, colorVariation: 0.035, centerX: true, centerZ: true });
  const headGrid = new VoxelGrid();
  headGrid.box(0, 1, 0, 10, 10, 9, skin);
  headGrid.box(1, 0, 2, 9, 9, 10, lightSkin);
  for (const x of [2, 7]) {
    headGrid.box(x, 5, 11, x + 1, 7, 11, '#fff5d9');
    headGrid.box(x + 1, 5, 12, x + 1, 7, 12, '#2c2521');
    headGrid.box(x - 1, 8, 11, x + 2, 8, 11, '#372a24');
    headGrid.set(x + 1, 7, 13, '#fff9e5');
  }
  headGrid.box(4, 4, 11, 5, 5, 12, '#d79760');
  headGrid.box(4, 2, 11, 7, 2, 11, '#6b3827');
  headGrid.box(4, 3, 11, 6, 3, 11, '#fff0d5');
  headGrid.box(-1, 4, 4, 0, 6, 6, skin);
  headGrid.box(10, 4, 4, 11, 6, 6, skin);
  // Layered dark swept hair: overlapping angular locks rather than a cube cap.
  headGrid.box(-1, 9, -1, 11, 12, 9, '#342b29');
  for (const [x, y, z, w, h, d] of [[-2, 10, 2, 4, 3, 6], [0, 13, 0, 5, 3, 7], [4, 13, 1, 5, 3, 6],
    [7, 11, 5, 5, 3, 5], [-2, 6, 0, 3, 4, 5], [9, 7, 0, 3, 5, 4], [1, 10, 8, 4, 2, 4], [-1, 8, 9, 3, 3, 3]]) {
    headGrid.box(x, y, z, x + w, y + h, z + d, '#3f302c');
    headGrid.box(x, y + h, z + 1, x + w - 1, y + h, z + d - 1, '#51403a');
  }
  for (let i = 0; i < 5; i++) headGrid.box(8 - i, 14 - i * 2, 11, 9 - i, 15 - i * 2, 12, '#35b4a4');
  const head = mesh(headGrid); head.position.y = 1.22;

  const torsoGrid = new VoxelGrid();
  torsoGrid.box(0, 0, 0, 9, 10, 5, teal);
  torsoGrid.box(3, 1, 6, 6, 9, 6, cream);
  torsoGrid.box(0, 0, 0, 9, 1, 5, '#165b59');
  torsoGrid.box(0, 9, 0, 2, 11, 5, '#155955');
  torsoGrid.box(7, 9, 0, 9, 11, 5, '#155955');
  for (const x of [0, 7]) {
    torsoGrid.box(x, 5, 6, x + 2, 7, 7, '#286b67');
    torsoGrid.box(x, 7, 6, x + 2, 7, 7, '#61a39a');
  }
  for (let i = 0; i < 10; i++) {
    torsoGrid.box(i, 10 - i, 7, i, 11 - i, 7, '#50453a');
    torsoGrid.set(i, 10 - i, -1, '#51463b');
  }
  torsoGrid.box(7, -2, 4, 12, 2, 8, '#d9a920');
  torsoGrid.box(7, 2, 4, 12, 3, 8, '#f4cd43');
  torsoGrid.box(9, 0, 9, 10, 1, 9, '#6d582b');
  const torso = mesh(torsoGrid); torso.position.y = 0.66;

  const elbows: THREE.Group[] = [], knees: THREE.Group[] = [];
  function arm(side: number) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.35, 1.14, 0);
    const upper = new VoxelGrid().box(0, -5, 0, 3, 0, 3, teal);
    upper.box(side > 0 ? 3 : 0, -5, 1, side > 0 ? 3 : 0, 0, 2, cream);
    pivot.add(mesh(upper));
    const elbow = new THREE.Group(); elbow.position.y = -0.25;
    const lower = new VoxelGrid().box(0, -4, 0, 3, 0, 3, teal);
    lower.box(0, -4, 0, 3, -3, 3, '#185d5b');
    lower.box(0, -7, 0, 3, -5, 3, lightSkin);
    lower.box(0, -6, 4, 1, -5, 4, skin);
    elbow.add(mesh(lower)); pivot.add(elbow); elbows.push(elbow);
    return pivot;
  }
  function leg(side: number) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.16, 0.68, 0);
    const thigh = new VoxelGrid().box(0, -6, 0, 4, 0, 4, '#3c393d');
    thigh.box(side > 0 ? 4 : -1, -5, 1, side > 0 ? 5 : 0, -2, 4, '#595158');
    thigh.box(0, -1, 5, 4, -1, 5, '#75666a');
    pivot.add(mesh(thigh));
    const knee = new THREE.Group(); knee.position.y = -0.3;
    const shin = new VoxelGrid().box(0, -5, 0, 4, 0, 4, '#444045');
    shin.box(0, -2, 4, 4, -1, 5, '#62565b');
    shin.box(0, -7, 0, 4, -5, 6, '#b95440');
    shin.box(0, -8, 0, 4, -8, 7, '#d9cbb1');
    shin.box(0, -7, 5, 4, -6, 7, '#e7ddc4');
    for (const y of [-5, -6]) shin.box(1, y, 6, 3, y, 6, cream);
    knee.add(mesh(shin)); pivot.add(knee); knees.push(knee);
    return pivot;
  }
  const leftArm = arm(1), rightArm = arm(-1), leftLeg = leg(1), rightLeg = leg(-1);
  return { head, torso, leftArm, rightArm, leftLeg, rightLeg, elbows, knees };
}
