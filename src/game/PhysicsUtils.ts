import * as THREE from 'three';
import { ColliderBox } from '../types';

export function resolveCircleMovement(
  pos: THREE.Vector3,
  radius: number,
  bodyHeight: number,
  colliders: ColliderBox[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): { groundY: number } {
  let groundY = 0;

  // 1. Clamp to outer arena perimeter
  pos.x = THREE.MathUtils.clamp(pos.x, bounds.minX + radius, bounds.maxX - radius);
  pos.z = THREE.MathUtils.clamp(pos.z, bounds.minZ + radius, bounds.maxZ - radius);

  const stepTolerance = 0.56;

  // 2. Two-pass collision resolution so indoor corners, doorways & stair sides never snag or clip
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (pos.x + radius <= c.minX || pos.x - radius >= c.maxX) continue;
      if (pos.z + radius <= c.minZ || pos.z - radius >= c.maxZ) continue;

      if (c.isRamp) {
        let t = 0;
        if (c.rampAxis === 'z') {
          t = (pos.z - c.minZ) / Math.max(0.001, c.maxZ - c.minZ);
        } else {
          t = (pos.x - c.minX) / Math.max(0.001, c.maxX - c.minX);
        }
        t = THREE.MathUtils.clamp(c.rampSlope === 1 ? t : 1 - t, 0, 1);
        const rampY = c.minY + t * (c.maxY - c.minY);

        // If player/bot feet are at or near the stair slope surface, stand ON TOP of the stairs!
        if (pos.y >= rampY - 0.72 && pos.y <= c.maxY + 0.35) {
          if (rampY > groundY) groundY = rampY;
          continue;
        }

        // If approaching the side/back of a solid staircase below step height, block horizontally so you don't walk inside it!
        if (!c.hollowUnder && pos.y + bodyHeight > c.minY && pos.y < rampY - 0.72) {
          pushOutHorizontal(pos, radius, c);
        }
        continue;
      }

      // Walkable top surface if feet are within step-up height or above platform top
      if (pos.y >= c.maxY - stepTolerance && pos.y <= c.maxY + 0.35) {
        if (c.maxY > groundY) groundY = c.maxY;
        continue;
      }

      // Skip if completely above top OR safely underneath an upper floor/ceiling
      if (pos.y >= c.maxY || pos.y + bodyHeight <= c.minY) continue;

      pushOutHorizontal(pos, radius, c);
    }
  }

  return { groundY };
}

function pushOutHorizontal(pos: THREE.Vector3, radius: number, c: ColliderBox): void {
  const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
  const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq < radius * radius) {
    if (distSq > 0.00001) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    } else {
      const penLeft = Math.abs(pos.x - c.minX);
      const penRight = Math.abs(c.maxX - pos.x);
      const penFront = Math.abs(pos.z - c.minZ);
      const penBack = Math.abs(c.maxZ - pos.z);
      const minPen = Math.min(penLeft, penRight, penFront, penBack);
      if (minPen === penLeft) pos.x = c.minX - radius;
      else if (minPen === penRight) pos.x = c.maxX + radius;
      else if (minPen === penFront) pos.z = c.minZ - radius;
      else pos.z = c.maxZ + radius;
    }
  }
}

/**
 * Fast slab-method segment vs AABB intersection for AI line-of-sight & bullet obstruction.
 */
export function hasLineOfSight(
  from: THREE.Vector3,
  to: THREE.Vector3,
  colliders: ColliderBox[]
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.isRamp) continue;

    let tmin = 0;
    let tmax = 1;

    // X slab
    if (Math.abs(dx) < 1e-6) {
      if (from.x < b.minX || from.x > b.maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (b.minX - from.x) * inv;
      let t2 = (b.maxX - from.x) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Y slab
    if (Math.abs(dy) < 1e-6) {
      if (from.y < b.minY || from.y > b.maxY) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (b.minY - from.y) * inv;
      let t2 = (b.maxY - from.y) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Z slab
    if (Math.abs(dz) < 1e-6) {
      if (from.z < b.minZ || from.z > b.maxZ) continue;
    } else {
      const inv = 1 / dz;
      let t1 = (b.minZ - from.z) * inv;
      let t2 = (b.maxZ - from.z) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0.01 && tmin < 0.99) {
      return false;
    }
  }
  return true;
}

/**
 * Returns the highest walkable ground/platform/ramp Y at world (x, z), or 0 for floor.
 */
export function sampleSurfaceHeight(
  x: number,
  z: number,
  colliders: ColliderBox[],
  maxCeilingY = 8
): number {
  let y = 0;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
    if (c.isRamp) {
      let t =
        c.rampAxis === 'z'
          ? (z - c.minZ) / Math.max(0.001, c.maxZ - c.minZ)
          : (x - c.minX) / Math.max(0.001, c.maxX - c.minX);
      t = THREE.MathUtils.clamp(c.rampSlope === 1 ? t : 1 - t, 0, 1);
      const ry = c.minY + t * (c.maxY - c.minY);
      if (ry <= maxCeilingY && ry > y) y = ry;
      continue;
    }
    if (c.maxY <= maxCeilingY && c.maxY > y) {
      y = c.maxY;
    }
  }
  return y;
}

/**
 * Returns true if there is an elevated roof/wall collider within radius around (x, z).
 */
export function hasOverheadCoverOrObstacle(
  x: number,
  z: number,
  colliders: ColliderBox[],
  radius = 1.15
): boolean {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (x + radius <= c.minX || x - radius >= c.maxX) continue;
    if (z + radius <= c.minZ || z - radius >= c.maxZ) continue;
    if (c.maxY > 0.65) {
      return true;
    }
  }
  return false;
}
