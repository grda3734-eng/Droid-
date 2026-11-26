import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ColliderBox, MapBuildResult, MapId } from '../types';
import { TextureBundle } from '../graphics/ProceduralTextures';
import {
  buildArmoredHumvee,
  buildForklift,
  buildRoundedMilitaryTruck,
  buildRoundedSchoolBus,
  buildRoundedSedan,
  VehicleHelpers,
} from './VehicleBuilder';

type TrackGeo = <T extends THREE.BufferGeometry>(g: T) => T;
type TrackMat = <T extends THREE.Material>(m: T) => T;

interface OpeningSpec {
  start: number;
  end: number;
  bottomY: number;
  topY: number;
}

class StaticBatcher {
  private buckets = new Map<
    string,
    {
      mat: THREE.Material;
      castShadow: boolean;
      receiveShadow: boolean;
      geos: THREE.BufferGeometry[];
    }
  >();
  private matIds = new WeakMap<THREE.Material, number>();
  private nextMatId = 1;

  public push(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true
  ): void {
    let mid = this.matIds.get(mat);
    if (!mid) {
      mid = this.nextMatId++;
      this.matIds.set(mat, mid);
    }
    const key = `${mid}_${castShadow ? 1 : 0}_${receiveShadow ? 1 : 0}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { mat, castShadow, receiveShadow, geos: [] };
      this.buckets.set(key, bucket);
    }

    const nonIdx = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals();
    if (!nonIdx.getAttribute('uv')) {
      const count = nonIdx.getAttribute('position').count;
      nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Keep only position, normal, uv so every geometry in bucket has identical layout
    for (const attr of Object.keys(nonIdx.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
        nonIdx.deleteAttribute(attr);
      }
    }
    bucket.geos.push(nonIdx);
  }

  public flush(group: THREE.Group, trackGeo: TrackGeo): void {
    for (const bucket of this.buckets.values()) {
      if (bucket.geos.length === 0) continue;
      const merged =
        bucket.geos.length === 1
          ? bucket.geos[0]
          : mergeGeometries(bucket.geos, false);
      if (bucket.geos.length > 1) {
        for (const g of bucket.geos) g.dispose();
      }
      if (!merged) continue;
      trackGeo(merged);
      const mesh = new THREE.Mesh(merged, bucket.mat);
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      group.add(mesh);
    }
    this.buckets.clear();
  }
}

interface BuilderCtx {
  group: THREE.Group;
  colliders: ColliderBox[];
  textures: TextureBundle;
  trackGeo: TrackGeo;
  trackMat: TrackMat;
  batcher: StaticBatcher;
  vehicles: VehicleHelpers;
  addBox: (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide?: boolean,
    castShadow?: boolean,
    receiveShadow?: boolean
  ) => void;
  addDirectBox: (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide?: boolean,
    castShadow?: boolean,
    receiveShadow?: boolean
  ) => THREE.Mesh;
  addWallWithOpenings: (
    axis: 'x' | 'z',
    fixedCoord: number,
    spanStart: number,
    spanEnd: number,
    yBottom: number,
    height: number,
    thickness: number,
    openings: OpeningSpec[],
    mat: THREE.Material,
    castShadow?: boolean
  ) => void;
  addRamp: (
    w: number,
    h: number,
    d: number,
    x: number,
    yBottom: number,
    z: number,
    axis: 'x' | 'z',
    slope: 1 | -1,
    mat: THREE.Material,
    trimMat?: THREE.Material
  ) => void;
  addDetailedBarrel: (bx: number, by: number, bz: number, mat: THREE.Material, collide?: boolean) => void;
  addRailing: (
    axis: 'x' | 'z',
    fixedCoord: number,
    spanStart: number,
    spanEnd: number,
    yBottom: number,
    height: number,
    mat: THREE.Material
  ) => void;
}

export function buildMap(mapId: MapId, textures: TextureBundle): MapBuildResult {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const batcher = new StaticBatcher();

  const trackGeo: TrackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat: TrackMat = (m) => {
    materials.push(m);
    return m;
  };

  // Cache unit box geometry so addBox clones/scales without reallocating new topologies every call
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number, // bottom Y!
    z: number,
    mat: THREE.Material,
    collide = true,
    castShadow = true,
    receiveShadow = true
  ) => {
    const g = unitBoxGeo.clone();
    g.scale(w, h, d);
    g.translate(x, y + h / 2, z);
    batcher.push(g, mat, castShadow, receiveShadow);
    g.dispose();

    if (collide) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y,
        maxY: y + h,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
  };

  const addDirectBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide = true,
    castShadow = true,
    receiveShadow = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
    if (collide) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y,
        maxY: y + h,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return mesh;
  };

  /**
   * Builds a wall along axis ('z' means wall runs along Z at fixed X; 'x' means wall runs along X at fixed Z)
   * with guaranteed walkable doorways and shoot-through windows!
   */
  const addWallWithOpenings = (
    axis: 'x' | 'z',
    fixedCoord: number,
    spanStart: number,
    spanEnd: number,
    yBottom: number,
    height: number,
    thickness: number,
    openings: OpeningSpec[],
    mat: THREE.Material,
    castShadow = true
  ) => {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cursor = spanStart;

    const emitSegment = (s0: number, s1: number, segY: number, segH: number) => {
      const len = s1 - s0;
      if (len < 0.05 || segH < 0.05) return;
      const mid = (s0 + s1) / 2;
      if (axis === 'z') {
        addBox(thickness, segH, len, fixedCoord, segY, mid, mat, true, castShadow, true);
      } else {
        addBox(len, segH, thickness, mid, segY, fixedCoord, mat, true, castShadow, true);
      }
    };

    for (const op of sorted) {
      if (op.start > cursor) {
        emitSegment(cursor, op.start, yBottom, height);
      }
      // Sill below window
      if (op.bottomY > yBottom) {
        emitSegment(op.start, op.end, yBottom, op.bottomY - yBottom);
      }
      // Header lintel above doorway or window
      const wallTop = yBottom + height;
      if (op.topY < wallTop) {
        emitSegment(op.start, op.end, op.topY, wallTop - op.topY);
      }
      cursor = Math.max(cursor, op.end);
    }

    if (cursor < spanEnd) {
      emitSegment(cursor, spanEnd, yBottom, height);
    }
  };

  const addRamp = (
    w: number,
    h: number,
    d: number,
    x: number,
    yBottom: number,
    z: number,
    axis: 'x' | 'z',
    slope: 1 | -1,
    mat: THREE.Material,
    trimMat?: THREE.Material
  ) => {
    const steps = 12;
    const stepH = h / steps;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const fillH = (i + 1) * stepH;
      if (axis === 'z') {
        const sz = z - d / 2 + (slope === 1 ? t : 1 - t) * d;
        addBox(w, fillH, d / steps + 0.03, x, yBottom, sz, mat, false, true, true);
      } else {
        const sx = x - w / 2 + (slope === 1 ? t : 1 - t) * w;
        addBox(w / steps + 0.03, fillH, d, sx, yBottom, z, mat, false, true, true);
      }
    }

    // Side stair stringers/rails for clear visual readability
    if (trimMat) {
      if (axis === 'z') {
        for (const ox of [-w / 2 + 0.06, w / 2 - 0.06]) {
          addBox(0.1, h * 0.45 + 0.35, 0.14, x + ox, yBottom, z - d / 2 + 0.1, trimMat, false, false);
          addBox(0.1, h * 0.45 + 0.35, 0.14, x + ox, yBottom, z + d / 2 - 0.1, trimMat, false, false);
        }
      } else {
        for (const oz of [-d / 2 + 0.06, d / 2 - 0.06]) {
          addBox(0.14, h * 0.45 + 0.35, 0.1, x - w / 2 + 0.1, yBottom, z + oz, trimMat, false, false);
          addBox(0.14, h * 0.45 + 0.35, 0.1, x + w / 2 - 0.1, yBottom, z + oz, trimMat, false, false);
        }
      }
    }

    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: yBottom,
      maxY: yBottom + h,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      isRamp: true,
      rampAxis: axis,
      rampSlope: slope,
      hollowUnder: false,
    });
  };

  const addRailing = (
    axis: 'x' | 'z',
    fixedCoord: number,
    spanStart: number,
    spanEnd: number,
    yBottom: number,
    height: number,
    mat: THREE.Material
  ) => {
    const len = spanEnd - spanStart;
    const mid = (spanStart + spanEnd) / 2;
    const posts = Math.max(2, Math.round(len / 1.8) + 1);
    if (axis === 'x') {
      addBox(len, 0.08, 0.08, mid, yBottom + height - 0.08, fixedCoord, mat, false, false);
      addBox(len, 0.06, 0.06, mid, yBottom + height * 0.48, fixedCoord, mat, false, false);
      for (let i = 0; i < posts; i++) {
        const px = spanStart + (i / (posts - 1)) * len;
        addBox(0.07, height, 0.07, px, yBottom, fixedCoord, mat, false, false);
      }
      colliders.push({
        minX: spanStart,
        maxX: spanEnd,
        minY: yBottom,
        maxY: yBottom + height,
        minZ: fixedCoord - 0.08,
        maxZ: fixedCoord + 0.08,
      });
    } else {
      addBox(0.08, 0.08, len, fixedCoord, yBottom + height - 0.08, mid, mat, false, false);
      addBox(0.06, 0.06, len, fixedCoord, yBottom + height * 0.48, mid, mat, false, false);
      for (let i = 0; i < posts; i++) {
        const pz = spanStart + (i / (posts - 1)) * len;
        addBox(0.07, height, 0.07, fixedCoord, yBottom, pz, mat, false, false);
      }
      colliders.push({
        minX: fixedCoord - 0.08,
        maxX: fixedCoord + 0.08,
        minY: yBottom,
        maxY: yBottom + height,
        minZ: spanStart,
        maxZ: spanEnd,
      });
    }
  };

  // Detailed 3D ribbed steel oil barrel (batched per material!)
  const steelRimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.38, metalness: 0.8 })
  );
  const barrelBodyGeo = new THREE.CylinderGeometry(0.41, 0.41, 1.14, 16);
  const barrelRingGeo = new THREE.TorusGeometry(0.422, 0.022, 6, 16);
  barrelRingGeo.rotateX(Math.PI / 2);
  const barrelCapGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 8);

  const addDetailedBarrel = (
    bx: number,
    by: number,
    bz: number,
    mat: THREE.Material,
    collide = true
  ) => {
    const b = barrelBodyGeo.clone().translate(bx, by + 0.57, bz);
    batcher.push(b, mat, true, true);
    b.dispose();

    for (const ry of [0.06, 0.38, 0.76, 1.08]) {
      const r = barrelRingGeo.clone().translate(bx, by + ry, bz);
      batcher.push(r, steelRimMat, false, true);
      r.dispose();
    }
    const c1 = barrelCapGeo.clone().translate(bx + 0.18, by + 1.15, bz + 0.08);
    const c2 = barrelCapGeo.clone().translate(bx - 0.16, by + 1.15, bz - 0.1);
    batcher.push(c1, steelRimMat, false, true);
    batcher.push(c2, steelRimMat, false, true);
    c1.dispose();
    c2.dispose();

    if (collide) {
      colliders.push({
        minX: bx - 0.45,
        maxX: bx + 0.45,
        minY: by,
        maxY: by + 1.16,
        minZ: bz - 0.45,
        maxZ: bz + 0.45,
      });
    }
  };

  const ctx: BuilderCtx = {
    group,
    colliders,
    textures,
    trackGeo,
    trackMat,
    batcher,
    vehicles: { group, colliders, textures, trackGeo, trackMat },
    addBox,
    addDirectBox,
    addWallWithOpenings,
    addRamp,
    addDetailedBarrel,
    addRailing,
  };

  let res: MapBuildResult;
  if (mapId === 'nuketown') res = buildNuketown(ctx, geometries, materials);
  else if (mapId === 'cargo') res = buildCargo(ctx, geometries, materials);
  else if (mapId === 'killhouse') res = buildKillhouse(ctx, geometries, materials);
  else res = buildBazaar(ctx, geometries, materials);

  // Flush all static geometry batches into minimal draw-call meshes!
  batcher.flush(group, trackGeo);
  unitBoxGeo.dispose();
  barrelBodyGeo.dispose();
  barrelRingGeo.dispose();
  barrelCapGeo.dispose();

  return res;
}

function createPerimeterWalls(
  ctx: BuilderCtx,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  height: number,
  mat: THREE.Material
): void {
  const t = 1.6;
  const w = maxX - minX + t * 2;
  const d = maxZ - minZ + t * 2;
  ctx.addBox(w, height, t, (minX + maxX) / 2, 0, minZ - t / 2, mat, true, false);
  ctx.addBox(w, height, t, (minX + maxX) / 2, 0, maxZ + t / 2, mat, true, false);
  ctx.addBox(t, height, d, minX - t / 2, 0, (minZ + maxZ) / 2, mat, true, false);
  ctx.addBox(t, height, d, maxX + t / 2, 0, (minZ + maxZ) / 2, mat, true, false);
}

/* ========================================================================
 * MAP 1: NUKETOWN '84 (Enterable 2-Story Blue & Yellow Houses + Rounded Vehicles)
 * ======================================================================== */
function buildNuketown(
  ctx: BuilderCtx,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): MapBuildResult {
  const {
    group,
    colliders,
    textures,
    trackGeo,
    trackMat,
    addBox,
    addWallWithOpenings,
    addRamp,
    addDetailedBarrel,
    addRailing,
    vehicles,
  } = ctx;

  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltMap,
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.9,
      metalness: 0.06,
    })
  );
  const curbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa2a6ad, roughness: 0.86 }));
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.dockConcreteMap,
      color: 0x5c7442,
      roughness: 0.95,
    })
  );
  const blueStuccoMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.stuccoBlueMap, roughness: 0.85 })
  );
  const yellowStuccoMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.stuccoYellowMap, roughness: 0.85 })
  );
  const plasterMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.plasterWallMap, roughness: 0.84 })
  );
  const oakFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodOakMap,
      bumpMap: textures.woodOakBump,
      bumpScale: 0.015,
      roughness: 0.65,
    })
  );
  const brickMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.brickMap,
      bumpMap: textures.brickBump,
      bumpScale: 0.035,
      roughness: 0.88,
    })
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.roofShingleMap, roughness: 0.92 })
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.03,
      roughness: 0.78,
    })
  );
  const trimWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd6d2c9, roughness: 0.75 }));
  const windowMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.windowFrameMap,
      roughness: 0.3,
      metalness: 0.25,
    })
  );
  const barrelRedMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.barrelRedMap, roughness: 0.45, metalness: 0.55 })
  );
  const barrelBlueMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.barrelBlueMap, roughness: 0.48, metalness: 0.55 })
  );
  const barrelHazardMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.barrelHazardMap, roughness: 0.46, metalness: 0.5 })
  );

  const worldBounds = { minX: -38, maxX: 38, minZ: -24, maxZ: 24 };

  // Ground asphalt + side lawns + center lane stripes
  const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(112, 82)), roadMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  addBox(23, 0.05, 50, -27.5, 0, 0, grassMat, false, false, true);
  addBox(23, 0.05, 50, 27.5, 0, 0, grassMat, false, false, true);
  addBox(1.1, 0.07, 48, -16.2, 0, 0, curbMat, false, false, true);
  addBox(1.1, 0.07, 48, 16.2, 0, 0, curbMat, false, false, true);

  const stripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdfb13d, roughness: 0.82 }));
  for (let z = -20; z <= 20; z += 4) {
    addBox(0.28, 0.02, 2.2, 0, 0, z, stripeMat, false, false, false);
  }

  createPerimeterWalls(ctx, worldBounds.minX, worldBounds.maxX, worldBounds.minZ, worldBounds.maxZ, 6.2, brickMat);

  // Iconic Center Street Vehicles (Non-boxy sculpted profiles!)
  buildRoundedSchoolBus(vehicles, -2.6, -2.0, 0.24);
  buildRoundedMilitaryTruck(vehicles, 3.8, 3.0, -0.32);
  buildRoundedSedan(vehicles, -9.2, 12.2, 0.42, 0x5f9ea0);
  buildRoundedSedan(vehicles, 9.6, -12.0, -0.45, 0xb83b36);

  // Welcome Sign
  const signMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.nuketownSignMap, roughness: 0.65 }));
  addBox(0.25, 3.4, 0.25, -1.6, 0, -17.5, woodMat);
  addBox(0.25, 3.4, 0.25, 1.6, 0, -17.5, woodMat);
  addBox(3.8, 1.9, 0.16, 0, 1.8, -17.5, signMat);

  // Helper to build an Enterable 2-Story House!
  const buildEnterableHouse = (isBlue: boolean) => {
    const sign = isBlue ? -1 : 1; // Blue on -X, Yellow on +X
    const extMat = isBlue ? blueStuccoMat : yellowStuccoMat;
    const xInner = sign * 17.0; // street-facing wall
    const xOuter = sign * 29.0; // backyard wall
    const xMid = sign * 23.0; // interior partition
    const xMin = Math.min(xInner, xOuter);
    const xMax = Math.max(xInner, xOuter);

    // Ground Floor Hardwood + Porch + Patio
    addBox(12.2, 0.08, 18.0, (xInner + xOuter) / 2, 0, 0, oakFloorMat, false, false, true);
    addBox(2.8, 0.12, 8.0, xInner - sign * 1.4, 0, 0, curbMat, false, false, true);

    // Ground Floor Perimeter Walls (y: 0 -> 3.25) with wide Front/Back/Side doors & shoot-through windows
    addWallWithOpenings(
      'z',
      xInner,
      -9,
      9,
      0,
      3.25,
      0.42,
      [
        { start: -6.4, end: -3.2, bottomY: 1.0, topY: 2.4 },
        { start: -1.6, end: 1.6, bottomY: 0, topY: 2.55 },
        { start: 3.2, end: 6.4, bottomY: 1.0, topY: 2.4 },
      ],
      extMat
    );
    addWallWithOpenings(
      'z',
      xOuter,
      -9,
      9,
      0,
      3.25,
      0.42,
      [
        { start: -1.7, end: 1.7, bottomY: 0, topY: 2.55 },
        { start: 3.4, end: 6.4, bottomY: 1.0, topY: 2.4 },
      ],
      extMat
    );
    addWallWithOpenings(
      'x',
      -9,
      xMin + 0.2,
      xMax - 0.2,
      0,
      3.25,
      0.42,
      isBlue
        ? [{ start: -24.5, end: -21.5, bottomY: 0, topY: 2.55 }]
        : [{ start: 21.5, end: 24.5, bottomY: 1.0, topY: 2.4 }],
      extMat
    );
    addWallWithOpenings(
      'x',
      9,
      xMin + 0.2,
      xMax - 0.2,
      0,
      3.25,
      0.42,
      isBlue
        ? [{ start: -24.5, end: -21.5, bottomY: 1.0, topY: 2.4 }]
        : [{ start: 21.5, end: 24.5, bottomY: 0, topY: 2.55 }],
      extMat
    );

    // Interior Divider Wall with central room archway & flank doorway
    addWallWithOpenings(
      'z',
      xMid,
      -8.6,
      8.6,
      0,
      3.25,
      0.34,
      [
        { start: -6.5, end: -4.2, bottomY: 0, topY: 2.55 },
        { start: -1.8, end: 1.8, bottomY: 0, topY: 2.6 },
      ],
      plasterMat
    );

    // Interior Furniture Cover (Dining table, kitchen island, crates)
    addBox(2.2, 0.88, 1.3, sign * 20.0, 0, -4.5, woodMat);
    addBox(1.5, 1.15, 1.5, sign * 20.2, 0, 4.8, woodMat);
    addBox(2.0, 0.95, 1.2, sign * 25.4, 0, -5.0, oakFloorMat);

    // 2nd Floor Slab (y = 3.25 -> 3.48) with stairwell cutout!
    // Stairwell lives at x: sign*(26.2 .. 28.6), z: (isBlue ? 1.5..8.5 : -8.5..-1.5)
    const stairWellZ0 = isBlue ? 1.5 : -8.5;
    const stairWellZ1 = isBlue ? 8.5 : -1.5;
    // Main floor slab on inner half (xInner .. xMid)
    addBox(6.2, 0.24, 18.2, (xInner + xMid) / 2, 3.24, 0, oakFloorMat, true, true, true);
    // Outer half slab excluding stairwell cutout
    const slabCenterZ = isBlue ? -3.75 : 3.75;
    addBox(6.0, 0.24, 10.5, (xMid + xOuter) / 2, 3.24, slabCenterZ, oakFloorMat, true, true, true);
    // Narrow landing next to stairwell on outer half
    const landingX = sign * 24.5;
    addBox(3.1, 0.24, 7.2, landingX, 3.24, (stairWellZ0 + stairWellZ1) / 2, oakFloorMat, true, true, true);

    // Interior Staircase climbing from ground floor up to 2nd floor landing!
    const stairX = sign * 27.35;
    addRamp(2.4, 3.48, 6.8, stairX, 0, (stairWellZ0 + stairWellZ1) / 2, 'z', isBlue ? -1 : 1, oakFloorMat, woodMat);
    //Wait: verify direction! If isBlue: top at z=1.5? Or top at z=8.5?
    // For isBlue, slabCenterZ = -3.75 covers z = -9.0 .. +1.5! So top MUST be at z = 1.5 (the smaller Z)!
    // slope = -1 has TOP at minZ (z=1.5) and BOTTOM at maxZ (z=8.3)! That matches slabCenterZ (-9..+1.5) flush!
    // For yellow (!isBlue), slabCenterZ = +3.75 covers z = -1.5 .. +9.0! So top MUST be at z = -1.5 (the larger Z = maxZ)!
    // slope = +1 has TOP at maxZ (z=-1.5) and BOTTOM at minZ (z=-8.3)! Flush!

    // Exterior Balcony & Wide Side Staircase (clear landing at top, no blocking walls!)
    const extBalconyZ = isBlue ? 10.6 : -10.6;
    const extStairZ = isBlue ? 14.9 : -14.9;
    addBox(5.2, 0.24, 3.4, xMid, 3.24, extBalconyZ, woodMat, true, true, true);
    addRamp(3.2, 3.48, 5.4, xMid, 0, extStairZ, 'z', isBlue ? -1 : 1, woodMat, brickMat);
    addRailing('z', xMid - 2.5, Math.min(extBalconyZ - 1.6, extBalconyZ + 1.6), Math.max(extBalconyZ - 1.6, extBalconyZ + 1.6), 3.48, 0.95, trimWhiteMat);
    addRailing('z', xMid + 2.5, Math.min(extBalconyZ - 1.6, extBalconyZ + 1.6), Math.max(extBalconyZ - 1.6, extBalconyZ + 1.6), 3.48, 0.95, trimWhiteMat);

    // 2nd Floor Front Sniper Balcony facing center street (y = 3.48)
    const frontBalcX = xInner - sign * 1.45;
    addBox(2.9, 0.24, 11.4, frontBalcX, 3.24, 0, woodMat, true, true, true);
    addRailing('z', xInner - sign * 2.8, -5.6, 5.6, 3.48, 0.96, trimWhiteMat);
    addRailing('x', -5.6, Math.min(xInner, frontBalcX - sign * 1.4), Math.max(xInner, frontBalcX - sign * 1.4), 3.48, 0.96, trimWhiteMat);
    addRailing('x', 5.6, Math.min(xInner, frontBalcX - sign * 1.4), Math.max(xInner, frontBalcX - sign * 1.4), 3.48, 0.96, trimWhiteMat);

    // 2nd Floor Walls (y: 3.48 -> 6.6) with open doorway to Front Balcony & Exterior Stair Balcony!
    addWallWithOpenings(
      'z',
      xInner,
      -9,
      9,
      3.48,
      3.1,
      0.38,
      [
        { start: -5.2, end: -2.6, bottomY: 4.35, topY: 5.8 },
        { start: -1.5, end: 1.5, bottomY: 3.48, topY: 6.0 },
        { start: 2.6, end: 5.2, bottomY: 4.35, topY: 5.8 },
      ],
      extMat
    );
    addWallWithOpenings(
      'z',
      xOuter,
      -9,
      9,
      3.48,
      3.1,
      0.38,
      [{ start: -4.2, end: -1.4, bottomY: 4.35, topY: 5.8 }],
      extMat
    );
    addWallWithOpenings(
      'x',
      -9,
      xMin + 0.2,
      xMax - 0.2,
      3.48,
      3.1,
      0.38,
      !isBlue ? [{ start: 21.4, end: 24.6, bottomY: 3.48, topY: 6.0 }] : [],
      extMat
    );
    addWallWithOpenings(
      'x',
      9,
      xMin + 0.2,
      xMax - 0.2,
      3.48,
      3.1,
      0.38,
      isBlue ? [{ start: -24.6, end: -21.4, bottomY: 3.48, topY: 6.0 }] : [],
      extMat
    );

    // Decorative closed side windows on facade
    const winMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.5, 1.4)), windowMat);
    winMesh.rotation.y = isBlue ? Math.PI / 2 : -Math.PI / 2;
    winMesh.position.set(xInner - sign * 0.22, 5.1, isBlue ? -7.2 : 7.2);
    group.add(winMesh);

    // Pitched Roof Slopes (high above 2nd floor ceiling y = 6.58 -> 8.6)
    const roofW = 7.4;
    const pitchL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roofW, 0.24, 19.6)), roofMat);
    pitchL.position.set(xMid - 3.1, 7.6, 0);
    pitchL.rotation.z = 0.34;
    pitchL.castShadow = true;
    const pitchR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roofW, 0.24, 19.6)), roofMat);
    pitchR.position.set(xMid + 3.1, 7.6, 0);
    pitchR.rotation.z = -0.34;
    pitchR.castShadow = true;
    group.add(pitchL, pitchR);
    addBox(12.2, 0.22, 18.2, xMid, 6.55, 0, trimWhiteMat, true, false, true);
  };

  buildEnterableHouse(true);
  buildEnterableHouse(false);

  // Yard Wooden Fences & Tactical Cover Crates / Barrels
  addBox(1.2, 1.3, 1.2, -11.5, 0, -5.5, woodMat);
  addBox(1.2, 1.3, 1.2, -11.5, 0, -4.1, woodMat);
  addBox(1.2, 1.3, 1.2, 11.5, 0, 5.5, woodMat);
  addBox(1.2, 1.3, 1.2, 11.5, 0, 4.1, woodMat);

  addDetailedBarrel(-13.8, 0, 6.5, barrelRedMat);
  addDetailedBarrel(-14.6, 0, 7.3, barrelHazardMat);
  addDetailedBarrel(13.8, 0, -6.5, barrelBlueMat);
  addDetailedBarrel(14.6, 0, -7.3, barrelRedMat);
  addDetailedBarrel(0.6, 0, 9.2, barrelHazardMat);
  addDetailedBarrel(-0.8, 0, -9.2, barrelRedMat);

  // Back garden wooden fences with flanking gaps
  addBox(0.28, 1.75, 11.0, -33.2, 0, -14.5, woodMat);
  addBox(0.28, 1.75, 11.0, -33.2, 0, 14.5, woodMat);
  addBox(0.28, 1.75, 11.0, 33.2, 0, -14.5, woodMat);
  addBox(0.28, 1.75, 11.0, 33.2, 0, 14.5, woodMat);

  const blueSpawns = [
    new THREE.Vector3(-34, 0, -4),
    new THREE.Vector3(-34, 0, 4),
    new THREE.Vector3(-31, 0, -14),
    new THREE.Vector3(-31, 0, 14),
  ];
  const redSpawns = [
    new THREE.Vector3(34, 0, 4),
    new THREE.Vector3(34, 0, -4),
    new THREE.Vector3(31, 0, 14),
    new THREE.Vector3(31, 0, -14),
  ];
  const ffaSpawns = [
    new THREE.Vector3(-34, 0, -16),
    new THREE.Vector3(34, 0, 16),
    new THREE.Vector3(-34, 0, 16),
    new THREE.Vector3(34, 0, -16),
    new THREE.Vector3(0, 0, -20),
    new THREE.Vector3(0, 0, 20),
  ];

  // Waypoints cover street, house ground interiors, balconies, AND 2nd-floor rooms via stairs!
  const waypoints = [
    new THREE.Vector3(0, 0, -13),
    new THREE.Vector3(0, 0, 13),
    new THREE.Vector3(-9, 0, 0),
    new THREE.Vector3(9, 0, 0),
    new THREE.Vector3(-19.5, 0, 0),
    new THREE.Vector3(-25, 0, -4),
    new THREE.Vector3(19.5, 0, 0),
    new THREE.Vector3(25, 0, 4),
    new THREE.Vector3(-23, 3.48, 10.6),
    new THREE.Vector3(-15.5, 3.48, 0),
    new THREE.Vector3(23, 3.48, -10.6),
    new THREE.Vector3(15.5, 3.48, 0),
    new THREE.Vector3(-13, 0, -15),
    new THREE.Vector3(13, 0, 15),
  ];

  const coverPoints = [
    new THREE.Vector3(-11.5, 0, -6.5),
    new THREE.Vector3(11.5, 0, 6.5),
    new THREE.Vector3(-6, 0, 6),
    new THREE.Vector3(6, 0, -6),
    new THREE.Vector3(-20, 0, -2.5),
    new THREE.Vector3(20, 0, 2.5),
    new THREE.Vector3(-15.5, 3.48, 3.2),
    new THREE.Vector3(15.5, 3.48, -3.2),
  ];

  return {
    group,
    colliders,
    blueSpawns,
    redSpawns,
    ffaSpawns,
    waypoints,
    coverPoints,
    worldBounds,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

/* ========================================================================
 * MAP 2: CARGO TERMINAL (Walk-Through Containers + Enterable Harbor Office + Catwalks)
 * ======================================================================== */
function buildCargo(
  ctx: BuilderCtx,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): MapBuildResult {
  const {
    group,
    colliders,
    textures,
    trackGeo,
    trackMat,
    addBox,
    addWallWithOpenings,
    addRamp,
    addDetailedBarrel,
    addRailing,
    vehicles,
  } = ctx;

  const dockMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.dockConcreteMap,
      roughnessMap: textures.dockConcreteRoughness,
      roughness: 0.78,
      metalness: 0.14,
    })
  );
  const redC = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.containerRedMap,
      bumpMap: textures.containerBump,
      bumpScale: 0.04,
      roughness: 0.56,
      metalness: 0.42,
    })
  );
  const blueC = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.containerBlueMap,
      bumpMap: textures.containerBump,
      bumpScale: 0.04,
      roughness: 0.56,
      metalness: 0.42,
    })
  );
  const yellowC = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.containerYellowMap,
      bumpMap: textures.containerBump,
      bumpScale: 0.04,
      roughness: 0.54,
      metalness: 0.42,
    })
  );
  const greenC = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.containerGreenMap,
      bumpMap: textures.containerBump,
      bumpScale: 0.04,
      roughness: 0.56,
      metalness: 0.42,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.gunMetalMap,
      color: 0x3b444f,
      roughness: 0.45,
      metalness: 0.82,
    })
  );
  const treadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.treadPlateMap,
      roughness: 0.52,
      metalness: 0.76,
    })
  );
  const hazardMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.hazardStripeMap, roughness: 0.72 }));
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.03,
      roughness: 0.78,
    })
  );
  const concreteWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.tacticalConcreteMap,
      bumpMap: textures.tacticalConcreteBump,
      bumpScale: 0.03,
      roughness: 0.88,
    })
  );
  const tileMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.interiorTileMap, roughness: 0.68 }));
  const barrelRedMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.barrelRedMap, roughness: 0.46, metalness: 0.55 })
  );
  const barrelBlueMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.barrelBlueMap, roughness: 0.48, metalness: 0.55 })
  );
  const barrelHazardMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.barrelHazardMap, roughness: 0.46, metalness: 0.52 })
  );

  const worldBounds = { minX: -40, maxX: 40, minZ: -26, maxZ: 26 };

  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(118, 86)), dockMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Ocean beyond dockside (+Z)
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0e2f44, roughness: 0.16, metalness: 0.75 })
  );
  const water = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(240, 120)), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.42, -88);
  group.add(water);

  // Moored Cargo Ship & Crane Backdrop on -Z
  addBox(46, 5.4, 13, 0, -0.4, -36.5, steelMat, false, false);
  addBox(12, 8.2, 8, -14, 5.0, -36.5, blueC, false, false);
  addBox(10, 4.0, 6, 12, 5.0, -36.5, redC, false, false);
  addBox(1.5, 16, 1.5, -18, 0, -28.5, yellowC, false, false);
  addBox(1.5, 16, 1.5, 18, 0, -28.5, yellowC, false, false);
  addBox(42, 1.8, 2.2, 0, 15.2, -28.5, yellowC, false, false);

  createPerimeterWalls(ctx, worldBounds.minX, worldBounds.maxX, worldBounds.minZ, worldBounds.maxZ, 6.2, steelMat);

  // Helper: Walk-Through Open Container (open on both ends along Z or X!)
  const addWalkThroughContainer = (
    cx: number,
    cy: number,
    cz: number,
    length: number,
    axis: 'x' | 'z',
    mat: THREE.Material
  ) => {
    const w = 3.0;
    const h = 3.05;
    const t = 0.18;
    if (axis === 'z') {
      addBox(t, h, length, cx - w / 2, cy, cz, mat);
      addBox(t, h, length, cx + w / 2, cy, cz, mat);
      addBox(w + 0.15, 0.22, length, cx, cy + h - 0.22, cz, mat);
      addBox(w - 0.2, 0.08, length, cx, cy, cz, treadMat, false, false, true);
    } else {
      addBox(length, h, t, cx, cy, cz - w / 2, mat);
      addBox(length, h, t, cx, cy, cz + w / 2, mat);
      addBox(length, 0.22, w + 0.15, cx, cy + h - 0.22, cz, mat);
      addBox(length, 0.08, w - 0.2, cx, cy, cz, treadMat, false, false, true);
    }
  };

  // Walk-through containers in mid-lanes!
  addWalkThroughContainer(-14.5, 0, 4.5, 8.6, 'x', redC);
  addWalkThroughContainer(14.5, 0, -4.5, 8.6, 'x', blueC);
  addWalkThroughContainer(0, 0, -14.5, 8.2, 'z', greenC);
  addWalkThroughContainer(0, 0, 14.5, 8.2, 'z', yellowC);

  // Solid Stacked Cargo Containers forming sightlines & cover
  addBox(3.1, 3.05, 8.6, -24, 0, 10, yellowC);
  addBox(3.1, 3.05, 8.6, -24, 3.05, 10, greenC);
  addBox(3.1, 3.05, 8.6, 24, 0, -10, redC);
  addBox(3.1, 3.05, 8.6, 24, 3.05, -10, yellowC);

  addBox(8.6, 3.05, 3.1, -18, 0, -16, blueC);
  addBox(8.6, 3.05, 3.1, 18, 0, 16, greenC);

  // Central Elevated Steel Catwalk & Double Treadplate Stairs (y = 3.06)
  addBox(11.0, 0.26, 8.4, 0, 2.8, 0, treadMat);
  // Wide flush stairs connecting dock floor (y=0) smoothly to central catwalk (y=3.06)
  addRamp(5.0, 3.06, 2.8, -8.0, 0, 0, 'x', 1, treadMat, hazardMat);
  addRamp(5.0, 3.06, 2.8, 8.0, 0, 0, 'x', -1, treadMat, hazardMat);
  // Railings along N/S edges of central catwalk (leaving E/W stair landings open)
  addRailing('x', -4.1, -5.3, 5.3, 3.06, 0.96, hazardMat);
  addRailing('x', 4.1, -5.3, 5.3, 3.06, 0.96, hazardMat);
  // Cargo crates on top of catwalk for cover
  addBox(1.5, 1.1, 1.5, -1.8, 3.06, -1.6, woodMat);
  addBox(1.5, 1.1, 1.5, 1.8, 3.06, 1.6, woodMat);

  // Enterable Harbor Dispatch Warehouse (South-West Quadrant x: -34..-22, z: -14..-4)
  addBox(12.2, 0.08, 10.2, -28, 0, -9, tileMat, false, false, true);
  addWallWithOpenings('z', -22, -14, -4, 0, 3.3, 0.4, [{ start: -10.6, end: -7.4, bottomY: 0, topY: 2.55 }], concreteWallMat);
  addWallWithOpenings('z', -34, -14, -4, 0, 3.3, 0.4, [{ start: -10.5, end: -7.5, bottomY: 0, topY: 2.55 }], concreteWallMat);
  addWallWithOpenings('x', -4, -34, -22, 0, 3.3, 0.4, [{ start: -29.5, end: -26.5, bottomY: 0, topY: 2.55 }], concreteWallMat);
  addWallWithOpenings('x', -14, -34, -22, 0, 3.3, 0.4, [{ start: -29.5, end: -26.5, bottomY: 0.95, topY: 2.35 }], concreteWallMat);
  addBox(12.4, 0.24, 10.4, -28, 3.3, -9, treadMat);
  addBox(1.8, 0.95, 1.1, -28, 0, -9, woodMat);
  // Exterior ramp onto Harbor Warehouse roof (x=-22..-17, center=-19.5, z=-9)
  addRamp(5.0, 3.54, 2.8, -19.5, 0, -9, 'x', -1, treadMat, hazardMat);
  addRailing('x', -4.0, -33.6, -22.4, 3.54, 0.92, hazardMat);

  // Enterable East Customs Office (x: +22..+34, z: +4..+14)
  addBox(12.2, 0.08, 10.2, 28, 0, 9, tileMat, false, false, true);
  addWallWithOpenings('z', 22, 4, 14, 0, 3.3, 0.4, [{ start: 7.4, end: 10.6, bottomY: 0, topY: 2.55 }], concreteWallMat);
  addWallWithOpenings('z', 34, 4, 14, 0, 3.3, 0.4, [{ start: 7.4, end: 10.6, bottomY: 0, topY: 2.55 }], concreteWallMat);
  addWallWithOpenings('x', 4, 22, 34, 0, 3.3, 0.4, [{ start: 26.5, end: 29.5, bottomY: 0, topY: 2.55 }], concreteWallMat);
  addWallWithOpenings('x', 14, 22, 34, 0, 3.3, 0.4, [{ start: 26.5, end: 29.5, bottomY: 0.95, topY: 2.35 }], concreteWallMat);
  addBox(12.4, 0.24, 10.4, 28, 3.3, 9, treadMat);
  addBox(1.8, 0.95, 1.1, 28, 0, 9, woodMat);
  addRamp(5.0, 3.54, 2.8, 19.5, 0, 9, 'x', 1, treadMat, hazardMat);
  addRailing('x', 4.0, 22.4, 33.6, 3.54, 0.92, hazardMat);

  // Vehicles & Props (Non-boxy Forklifts + Military Truck + Barrels)
  buildForklift(vehicles, -11.5, -6.5, 0.5);
  buildForklift(vehicles, 11.5, 6.5, -2.6);
  buildRoundedMilitaryTruck(vehicles, 28, -20, 1.57, 0x3b4856);

  addBox(1.4, 1.35, 1.4, -12, 0, 16, woodMat);
  addBox(1.4, 1.35, 1.4, 12, 0, -16, woodMat);
  addDetailedBarrel(-5.5, 0, -7.2, barrelRedMat);
  addDetailedBarrel(-6.4, 0, -6.4, barrelHazardMat);
  addDetailedBarrel(5.5, 0, 7.2, barrelBlueMat);
  addDetailedBarrel(6.4, 0, 6.4, barrelRedMat);
  addDetailedBarrel(-17, 0, 0, barrelHazardMat);
  addDetailedBarrel(17, 0, 0, barrelBlueMat);

  const blueSpawns = [
    new THREE.Vector3(-36, 0, 16),
    new THREE.Vector3(-36, 0, 0),
    new THREE.Vector3(-35, 0, -19),
    new THREE.Vector3(-30, 0, 19),
  ];
  const redSpawns = [
    new THREE.Vector3(36, 0, -16),
    new THREE.Vector3(36, 0, 0),
    new THREE.Vector3(35, 0, 19),
    new THREE.Vector3(30, 0, -19),
  ];
  const ffaSpawns = [
    new THREE.Vector3(-35, 0, -19),
    new THREE.Vector3(35, 0, 19),
    new THREE.Vector3(-35, 0, 19),
    new THREE.Vector3(35, 0, -19),
    new THREE.Vector3(0, 0, -21),
    new THREE.Vector3(0, 0, 21),
  ];

  const waypoints = [
    new THREE.Vector3(0, 3.06, 0),
    new THREE.Vector3(-14.5, 0, 4.5),
    new THREE.Vector3(14.5, 0, -4.5),
    new THREE.Vector3(0, 0, -14.5),
    new THREE.Vector3(0, 0, 14.5),
    new THREE.Vector3(-28, 0, -9),
    new THREE.Vector3(-28, 3.54, -9),
    new THREE.Vector3(28, 0, 9),
    new THREE.Vector3(28, 3.54, 9),
    new THREE.Vector3(-14, 0, -10),
    new THREE.Vector3(14, 0, 10),
    new THREE.Vector3(-14, 0, 14),
    new THREE.Vector3(14, 0, -14),
  ];

  const coverPoints = [
    new THREE.Vector3(-14.5, 0, 4.5),
    new THREE.Vector3(14.5, 0, -4.5),
    new THREE.Vector3(-28, 0, -9),
    new THREE.Vector3(28, 0, 9),
    new THREE.Vector3(-12, 0, 16),
    new THREE.Vector3(12, 0, -16),
    new THREE.Vector3(-1.8, 3.06, -3.0),
    new THREE.Vector3(1.8, 3.06, 3.0),
  ];

  return {
    group,
    colliders,
    blueSpawns,
    redSpawns,
    ffaSpawns,
    waypoints,
    coverPoints,
    worldBounds,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

/* ========================================================================
 * MAP 3: KILLHOUSE (Multi-Room CQB Breach Compound + Elevated Catwalks)
 * ======================================================================== */
function buildKillhouse(
  ctx: BuilderCtx,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): MapBuildResult {
  const {
    group,
    colliders,
    textures,
    trackGeo,
    trackMat,
    addBox,
    addWallWithOpenings,
    addRamp,
    addDetailedBarrel,
    addRailing,
    vehicles,
  } = ctx;

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltMap,
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.88,
    })
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.tacticalConcreteMap,
      bumpMap: textures.tacticalConcreteBump,
      bumpScale: 0.035,
      roughness: 0.86,
    })
  );
  const plyWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.03,
      roughness: 0.8,
    })
  );
  const indoorTileMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.interiorTileMap, roughness: 0.7 }));
  const treadMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.treadPlateMap, roughness: 0.5, metalness: 0.78 })
  );
  const hazardMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.hazardStripeMap, roughness: 0.72 }));
  const barrelHazardMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.barrelHazardMap, roughness: 0.45, metalness: 0.55 })
  );
  const barrelRedMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.barrelRedMap, roughness: 0.45, metalness: 0.55 })
  );
  const targetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.65 })
  );

  const worldBounds = { minX: -36, maxX: 36, minZ: -26, maxZ: 26 };

  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(110, 84)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  createPerimeterWalls(ctx, worldBounds.minX, worldBounds.maxX, worldBounds.minZ, worldBounds.maxZ, 6.2, concreteMat);

  // Central 2-Story CQB Breach House (x: -10..+10, z: -9..+9) with 4 interconnected rooms!
  addBox(20.2, 0.08, 18.2, 0, 0, 0, indoorTileMat, false, false, true);

  // Exterior Breach Walls with doorways on all 4 sides + shoot-through breach windows
  addWallWithOpenings(
    'z',
    -10,
    -9,
    9,
    0,
    3.2,
    0.38,
    [
      { start: -6.5, end: -3.5, bottomY: 0, topY: 2.5 },
      { start: 3.5, end: 6.5, bottomY: 0, topY: 2.5 },
    ],
    plyWoodMat
  );
  addWallWithOpenings(
    'z',
    10,
    -9,
    9,
    0,
    3.2,
    0.38,
    [
      { start: -6.5, end: -3.5, bottomY: 0, topY: 2.5 },
      { start: 3.5, end: 6.5, bottomY: 0, topY: 2.5 },
    ],
    plyWoodMat
  );
  addWallWithOpenings(
    'x',
    -9,
    -10,
    10,
    0,
    3.2,
    0.38,
    [
      { start: -2.2, end: 2.2, bottomY: 0, topY: 2.5 },
      { start: 4.5, end: 7.8, bottomY: 1.0, topY: 2.35 },
    ],
    concreteMat
  );
  addWallWithOpenings(
    'x',
    9,
    -10,
    10,
    0,
    3.2,
    0.38,
    [
      { start: -2.2, end: 2.2, bottomY: 0, topY: 2.5 },
      { start: -7.8, end: -4.5, bottomY: 1.0, topY: 2.35 },
    ],
    concreteMat
  );

  // Interior Cross-Walls dividing the Breach House into 4 tactical rooms with interior doorways!
  addWallWithOpenings(
    'x',
    0,
    -9.6,
    9.6,
    0,
    3.2,
    0.32,
    [
      { start: -7.2, end: -4.2, bottomY: 0, topY: 2.55 },
      { start: 4.2, end: 7.2, bottomY: 0, topY: 2.55 },
    ],
    plyWoodMat
  );
  addWallWithOpenings(
    'z',
    0,
    -8.6,
    8.6,
    0,
    3.2,
    0.32,
    [
      { start: -6.8, end: -3.8, bottomY: 0, topY: 2.55 },
      { start: 3.8, end: 6.8, bottomY: 0, topY: 2.55 },
    ],
    plyWoodMat
  );

  // 2nd-Story Tactical Overwatch Gallery above Breach House (y = 3.2) with central open atrium/stairwell!
  // North Deck (z: -9..-2.5), South Deck (z: +2.5..+9), West Bridge (x: -10..-3.5), East Bridge (x: +3.5..+10)
  addBox(20.4, 0.24, 6.6, 0, 3.0, -5.8, treadMat);
  addBox(20.4, 0.24, 6.6, 0, 3.0, 5.8, treadMat);
  addBox(6.6, 0.24, 5.2, -6.8, 3.0, 0, treadMat);
  addBox(6.6, 0.24, 5.2, 6.8, 3.0, 0, treadMat);

  // Double Exterior Steel Staircases onto 2nd-Story Overwatch (open landings!)
  addRamp(2.8, 3.24, 5.2, 0, 0, -11.6, 'z', 1, treadMat, hazardMat);
  addRamp(2.8, 3.24, 5.2, 0, 0, 11.6, 'z', -1, treadMat, hazardMat);

  // Perimeter chest-high cover parapets & atrium railings on 2nd story
  addRailing('x', -9.0, -10.0, -1.6, 3.24, 0.96, hazardMat);
  addRailing('x', -9.0, 1.6, 10.0, 3.24, 0.96, hazardMat);
  addRailing('x', 9.0, -10.0, -1.6, 3.24, 0.96, hazardMat);
  addRailing('x', 9.0, 1.6, 10.0, 3.24, 0.96, hazardMat);
  addRailing('z', -10.0, -9.0, 9.0, 3.24, 0.96, hazardMat);
  addRailing('z', 10.0, -9.0, 9.0, 3.24, 0.96, hazardMat);

  // West & East Watchtowers with flush staircases (y = 3.1)
  addBox(6.5, 0.28, 6.5, -24, 2.82, -13, treadMat);
  addBox(0.4, 3.0, 0.4, -27, 0, -16, concreteMat);
  addBox(0.4, 3.0, 0.4, -21, 0, -16, concreteMat);
  addBox(0.4, 3.0, 0.4, -27, 0, -10, concreteMat);
  addBox(0.4, 3.0, 0.4, -21, 0, -10, concreteMat);
  addRamp(2.8, 3.1, 5.6, -24, 0, -7.0, 'z', -1, treadMat, hazardMat);
  addRailing('x', -16.1, -27.1, -20.9, 3.1, 0.95, hazardMat);
  addRailing('z', -20.8, -16.1, -9.9, 3.1, 0.95, hazardMat);

  addBox(6.5, 0.28, 6.5, 24, 2.82, 13, treadMat);
  addBox(0.4, 3.0, 0.4, 27, 0, 16, concreteMat);
  addBox(0.4, 3.0, 0.4, 21, 0, 16, concreteMat);
  addBox(0.4, 3.0, 0.4, 27, 0, 10, concreteMat);
  addBox(0.4, 3.0, 0.4, 21, 0, 10, concreteMat);
  addRamp(2.8, 3.1, 5.6, 24, 0, 7.0, 'z', 1, treadMat, hazardMat);
  addRailing('x', 16.1, 20.9, 27.1, 3.1, 0.95, hazardMat);
  addRailing('z', 20.8, 9.9, 16.1, 3.1, 0.95, hazardMat);

  // Outer CQB Zigzag Breach Partitions & Training Targets
  addBox(0.35, 2.5, 7.5, -18, 0, 10, plyWoodMat);
  addBox(5.5, 2.5, 0.35, -20.5, 0, 14, plyWoodMat);
  addBox(0.35, 2.5, 7.5, 18, 0, -10, plyWoodMat);
  addBox(5.5, 2.5, 0.35, 20.5, 0, -14, plyWoodMat);

  // CQB Training Silhouette Targets (non-colliding visual flair)
  for (const [tx, tz] of [
    [-15, 13],
    [15, -13],
    [-4.5, -5.5],
    [4.5, 5.5],
  ]) {
    addBox(0.65, 1.55, 0.08, tx, 0, tz, targetMat, false);
  }

  // Vehicles & Props
  buildArmoredHumvee(vehicles, -22, 1.5, 0.4, false);
  buildForklift(vehicles, 22, -1.5, -2.7);
  addDetailedBarrel(-13.5, 0, -4.5, barrelHazardMat);
  addDetailedBarrel(-14.2, 0, -3.5, barrelRedMat);
  addDetailedBarrel(13.5, 0, 4.5, barrelHazardMat);
  addDetailedBarrel(14.2, 0, 3.5, barrelRedMat);
  addBox(2.8, 1.15, 0.8, -14, 0, -17, hazardMat);
  addBox(2.8, 1.15, 0.8, 14, 0, 17, hazardMat);

  const blueSpawns = [
    new THREE.Vector3(-32, 0, -6),
    new THREE.Vector3(-32, 0, 6),
    new THREE.Vector3(-29, 0, -19),
    new THREE.Vector3(-29, 0, 19),
  ];
  const redSpawns = [
    new THREE.Vector3(32, 0, 6),
    new THREE.Vector3(32, 0, -6),
    new THREE.Vector3(29, 0, 19),
    new THREE.Vector3(29, 0, -19),
  ];
  const ffaSpawns = [
    new THREE.Vector3(-32, 0, -20),
    new THREE.Vector3(32, 0, 20),
    new THREE.Vector3(-32, 0, 20),
    new THREE.Vector3(32, 0, -20),
    new THREE.Vector3(0, 0, -22),
    new THREE.Vector3(0, 0, 22),
  ];

  const waypoints = [
    new THREE.Vector3(-5, 0, -4.5),
    new THREE.Vector3(5, 0, -4.5),
    new THREE.Vector3(-5, 0, 4.5),
    new THREE.Vector3(5, 0, 4.5),
    new THREE.Vector3(0, 3.24, -6),
    new THREE.Vector3(0, 3.24, 6),
    new THREE.Vector3(-24, 3.1, -13),
    new THREE.Vector3(24, 3.1, 13),
    new THREE.Vector3(-15, 0, 8),
    new THREE.Vector3(15, 0, -8),
    new THREE.Vector3(-14, 0, -14),
    new THREE.Vector3(14, 0, 14),
  ];

  const coverPoints = [
    new THREE.Vector3(-4.5, 0, -5),
    new THREE.Vector3(4.5, 0, 5),
    new THREE.Vector3(-18, 0, 12),
    new THREE.Vector3(18, 0, -12),
    new THREE.Vector3(-14, 0, -18),
    new THREE.Vector3(14, 0, 18),
    new THREE.Vector3(-7, 3.24, 0),
    new THREE.Vector3(7, 3.24, 0),
  ];

  return {
    group,
    colliders,
    blueSpawns,
    redSpawns,
    ffaSpawns,
    waypoints,
    coverPoints,
    worldBounds,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

/* ========================================================================
 * MAP 4: BAZAAR (Sandstone Courtyard, Enterable Kasbahs, Market Stalls & Sniper Rooftops)
 * ======================================================================== */
function buildBazaar(
  ctx: BuilderCtx,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): MapBuildResult {
  const {
    group,
    colliders,
    textures,
    trackGeo,
    trackMat,
    addBox,
    addWallWithOpenings,
    addRamp,
    addDetailedBarrel,
    addRailing,
    vehicles,
  } = ctx;

  const sandFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.sandstoneMap,
      bumpMap: textures.sandstoneBump,
      bumpScale: 0.025,
      color: 0xdcc6a0,
      roughness: 0.92,
    })
  );
  const sandstoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.sandstoneMap,
      bumpMap: textures.sandstoneBump,
      bumpScale: 0.04,
      roughness: 0.88,
    })
  );
  const terracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.terracottaMap,
      roughness: 0.84,
    })
  );
  const indoorTileMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.interiorTileMap, roughness: 0.65 })
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.03,
      roughness: 0.78,
    })
  );
  const awningBlueMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.sleeveFabricMap, color: 0x2c698d, roughness: 0.9 })
  );
  const awningRedMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.sleeveFabricMap, color: 0xb24334, roughness: 0.9 })
  );
  const barrelHazardMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.barrelHazardMap, roughness: 0.5, metalness: 0.48 })
  );
  const barrelRedMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.barrelRedMap, roughness: 0.5, metalness: 0.48 })
  );

  const worldBounds = { minX: -38, maxX: 38, minZ: -26, maxZ: 26 };

  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(114, 84)), sandFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  createPerimeterWalls(ctx, worldBounds.minX, worldBounds.maxX, worldBounds.minZ, worldBounds.maxZ, 6.4, sandstoneMat);

  // Central Bazaar Fountain Monument (tactical mid-courtyard cover)
  addBox(4.8, 0.72, 4.8, 0, 0, 0, sandstoneMat);
  addBox(1.8, 2.2, 1.8, 0, 0.72, 0, terracottaMat);

  // Market Stalls with Colored Fabric Canopies around Central Plaza
  const addStall = (sx: number, sz: number, canopyMat: THREE.Material) => {
    addBox(3.4, 0.95, 1.4, sx, 0, sz, woodMat);
    addBox(0.16, 3.1, 0.16, sx - 1.5, 0, sz - 0.6, woodMat);
    addBox(0.16, 3.1, 0.16, sx + 1.5, 0, sz - 0.6, woodMat);
    addBox(0.16, 3.1, 0.16, sx - 1.5, 0, sz + 0.6, woodMat);
    addBox(0.16, 3.1, 0.16, sx + 1.5, 0, sz + 0.6, woodMat);
    addBox(4.0, 0.14, 2.4, sx, 3.1, sz, canopyMat, false, true, true);
  };
  addStall(-6.5, -4.5, awningRedMat);
  addStall(6.5, 4.5, awningBlueMat);
  addStall(-6.5, 4.5, awningBlueMat);
  addStall(6.5, -4.5, awningRedMat);

  // North & South Enterable 2-Story Sandstone Kasbahs (with interior rooms + flanking rooftop staircases!)
  const buildKasbah = (zSide: -1 | 1) => {
    const zNear = zSide * 11.5; // courtyard facing
    const zFar = zSide * 21.5;
    const zMid = zSide * 16.5;

    addBox(24.2, 0.08, 10.2, 0, 0, zMid, indoorTileMat, false, false, true);

    // Courtyard & Back Walls with 3 arched-width doorways + windows
    addWallWithOpenings(
      'x',
      zNear,
      -12,
      12,
      0,
      3.2,
      0.45,
      [
        { start: -8.6, end: -5.4, bottomY: 0, topY: 2.55 },
        { start: -1.6, end: 1.6, bottomY: 0, topY: 2.55 },
        { start: 5.4, end: 8.6, bottomY: 0, topY: 2.55 },
      ],
      sandstoneMat
    );
    addWallWithOpenings(
      'x',
      zFar,
      -12,
      12,
      0,
      3.2,
      0.45,
      [
        { start: -7.5, end: -4.5, bottomY: 1.0, topY: 2.35 },
        { start: -1.6, end: 1.6, bottomY: 0, topY: 2.55 },
        { start: 4.5, end: 7.5, bottomY: 1.0, topY: 2.35 },
      ],
      sandstoneMat
    );
    // Side walls open for flanking hallways
    addWallWithOpenings('z', -12, Math.min(zNear, zFar), Math.max(zNear, zFar), 0, 3.2, 0.45, [{ start: zMid - 1.6, end: zMid + 1.6, bottomY: 0, topY: 2.55 }], sandstoneMat);
    addWallWithOpenings('z', 12, Math.min(zNear, zFar), Math.max(zNear, zFar), 0, 3.2, 0.45, [{ start: zMid - 1.6, end: zMid + 1.6, bottomY: 0, topY: 2.55 }], sandstoneMat);

    // Interior room divider
    addWallWithOpenings('z', 0, Math.min(zNear, zFar) + 0.3, Math.max(zNear, zFar) - 0.3, 0, 3.2, 0.34, [{ start: zMid - 1.6, end: zMid + 1.6, bottomY: 0, topY: 2.55 }], terracottaMat);
    addBox(1.8, 1.05, 1.2, -5.5, 0, zMid, woodMat);
    addBox(1.8, 1.05, 1.2, 5.5, 0, zMid, woodMat);

    // Rooftop Sniper Terrace (y = 3.2) + Two Wide Stone Staircases at X = -14.8 & X = +14.8!
    addBox(24.4, 0.24, 10.4, 0, 2.96, zMid, sandstoneMat);
    addRamp(5.6, 3.2, 3.2, -14.8, 0, zMid, 'x', 1, sandstoneMat, terracottaMat);
    addRamp(5.6, 3.2, 3.2, 14.8, 0, zMid, 'x', -1, sandstoneMat, terracottaMat);

    // Rooftop crenellated parapet (chest-high cover facing central bazaar)
    addRailing('x', zNear - zSide * 0.2, -11.6, 11.6, 3.2, 0.96, terracottaMat);
    addRailing('x', zFar + zSide * 0.2, -11.6, 11.6, 3.2, 0.96, terracottaMat);
  };

  buildKasbah(-1);
  buildKasbah(1);

  // West & East Alleyway Houses (Enterable single-story cut-through shops!)
  const addAlleyShop = (xSign: -1 | 1) => {
    const xC = xSign * 24.5;
    addBox(7.2, 0.08, 13.0, xC, 0, 0, indoorTileMat, false, false, true);
    addWallWithOpenings('z', xC - xSign * 3.5, -6.5, 6.5, 0, 3.2, 0.4, [{ start: -1.6, end: 1.6, bottomY: 0, topY: 2.55 }], terracottaMat);
    addWallWithOpenings('z', xC + xSign * 3.5, -6.5, 6.5, 0, 3.2, 0.4, [{ start: -1.6, end: 1.6, bottomY: 0, topY: 2.55 }], terracottaMat);
    addWallWithOpenings('x', -6.5, xC - 3.3, xC + 3.3, 0, 3.2, 0.4, [{ start: xC - 1.5, end: xC + 1.5, bottomY: 0, topY: 2.55 }], sandstoneMat);
    addWallWithOpenings('x', 6.5, xC - 3.3, xC + 3.3, 0, 3.2, 0.4, [{ start: xC - 1.5, end: xC + 1.5, bottomY: 0, topY: 2.55 }], sandstoneMat);
    addBox(7.4, 0.24, 13.2, xC, 3.2, 0, sandstoneMat);
    addBox(1.5, 1.0, 1.5, xC, 0, 2.5, woodMat);
  };
  addAlleyShop(-1);
  addAlleyShop(1);

  // Vehicles & Market Crates
  buildArmoredHumvee(vehicles, -14.5, 5.2, 0.6, true);
  buildRoundedMilitaryTruck(vehicles, 14.5, -5.2, -2.5, 0xa89268);
  addDetailedBarrel(-11.5, 0, -2.5, barrelHazardMat);
  addDetailedBarrel(-12.2, 0, -1.6, barrelRedMat);
  addDetailedBarrel(11.5, 0, 2.5, barrelHazardMat);
  addDetailedBarrel(12.2, 0, 1.6, barrelRedMat);
  addBox(1.5, 1.2, 1.5, -2.5, 0, -7.2, woodMat);
  addBox(1.5, 1.2, 1.5, 2.5, 0, 7.2, woodMat);

  const blueSpawns = [
    new THREE.Vector3(-34, 0, -8),
    new THREE.Vector3(-34, 0, 8),
    new THREE.Vector3(-32, 0, -18),
    new THREE.Vector3(-32, 0, 18),
  ];
  const redSpawns = [
    new THREE.Vector3(34, 0, 8),
    new THREE.Vector3(34, 0, -8),
    new THREE.Vector3(32, 0, 18),
    new THREE.Vector3(32, 0, -18),
  ];
  const ffaSpawns = [
    new THREE.Vector3(-34, 0, -19),
    new THREE.Vector3(34, 0, 19),
    new THREE.Vector3(-34, 0, 19),
    new THREE.Vector3(34, 0, -19),
    new THREE.Vector3(0, 0, -24),
    new THREE.Vector3(0, 0, 24),
  ];

  const waypoints = [
    new THREE.Vector3(-3.5, 0, 0),
    new THREE.Vector3(3.5, 0, 0),
    new THREE.Vector3(0, 0, -6),
    new THREE.Vector3(0, 0, 6),
    new THREE.Vector3(0, 0, -16.5),
    new THREE.Vector3(0, 0, 16.5),
    new THREE.Vector3(0, 3.2, -16.5),
    new THREE.Vector3(0, 3.2, 16.5),
    new THREE.Vector3(-24.5, 0, 0),
    new THREE.Vector3(24.5, 0, 0),
    new THREE.Vector3(-12, 0, -8),
    new THREE.Vector3(12, 0, 8),
  ];

  const coverPoints = [
    new THREE.Vector3(-6.5, 0, -6.5),
    new THREE.Vector3(6.5, 0, 6.5),
    new THREE.Vector3(-3.5, 0, 3.5),
    new THREE.Vector3(3.5, 0, -3.5),
    new THREE.Vector3(-24.5, 0, 0),
    new THREE.Vector3(24.5, 0, 0),
    new THREE.Vector3(-5, 3.2, -14),
    new THREE.Vector3(5, 3.2, 14),
  ];

  return {
    group,
    colliders,
    blueSpawns,
    redSpawns,
    ffaSpawns,
    waypoints,
    coverPoints,
    worldBounds,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
