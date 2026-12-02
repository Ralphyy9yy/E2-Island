import type { StaticBoxCollider } from '../world/E2Island';

/** Ground footprint shared by spawning, tires and hull clearance. */
export function supportHeight(boxes: readonly StaticBoxCollider[], x: number, z: number, below = Infinity): number | null {
  let height: number | null = null;
  for (const box of boxes) {
    if (box.tag === 'building') continue;
    const top = box.cy + box.hy;
    if (top > below || Math.abs(x - box.cx) > box.hx || Math.abs(z - box.cz) > box.hz) continue;
    height = Math.max(height ?? -Infinity, top);
  }
  return height;
}

export function hullIsClear(boxes: readonly StaticBoxCollider[], x: number, z: number, yaw: number): boolean {
  // Sample the complete hull footprint rather than only its center.
  for (const side of [-1.2, 0, 1.2]) for (const length of [-2.5, 0, 2.5]) {
    const px = x + Math.cos(yaw) * side + Math.sin(yaw) * length;
    const pz = z - Math.sin(yaw) * side + Math.cos(yaw) * length;
    if (boxes.some(b => b.cy - b.hy < 1.1 && b.cy + b.hy > -0.7 &&
      Math.abs(px - b.cx) < b.hx + 0.15 && Math.abs(pz - b.cz) < b.hz + 0.15)) return false;
  }
  return true;
}

/** Swept volume collision; slab intersection prevents tunneling at boost speed. */
export function flightBlocked(boxes: readonly StaticBoxCollider[], from: {x: number; y: number; z: number}, to: {x: number; y: number; z: number}): boolean {
  return boxes.some(b => {
    let entry = 0, exit = 1;
    for (const [axis, center, half, radius] of [
      ['x', b.cx, b.hx, 3.9], ['y', b.cy, b.hy, 1.75], ['z', b.cz, b.hz, 3.9],
    ] as const) {
      const delta = to[axis] - from[axis];
      // The fin extends above the fuselage; landing gear extends only 0.75m below it.
      const low = center - half - radius, high = center + half + (axis === 'y' ? 0.75 : radius);
      if (Math.abs(delta) < 1e-8) {
        if (from[axis] <= low || from[axis] >= high) return false;
      } else {
        const a = (low - from[axis]) / delta, c = (high - from[axis]) / delta;
        entry = Math.max(entry, Math.min(a, c));
        exit = Math.min(exit, Math.max(a, c));
        if (entry > exit) return false;
      }
    }
    return exit > 0 && entry <= 1;
  });
}
