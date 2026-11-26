import * as THREE from 'three';
import { ColliderBox } from '../types';
import { TextureBundle } from '../graphics/ProceduralTextures';

export interface VehicleHelpers {
  group: THREE.Group;
  colliders: ColliderBox[];
  textures: TextureBundle;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
}

function makeRoundedBodyGeo(
  points: Array<[number, number]>,
  width: number,
  bevel = 0.12
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    s.lineTo(points[i][0], points[i][1]);
  }
  s.closePath();

  const innerDepth = Math.max(0.1, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

function addWheelSet(
  parent: THREE.Group,
  positions: Array<[number, number, number]>,
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): void {
  const tireGeo = trackGeo(new THREE.CylinderGeometry(radius, radius, width, 18));
  const rimGeo = trackGeo(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 12));
  const hubGeo = trackGeo(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.04, 10));

  for (const [wx, wy, wz] of positions) {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, wy, wz);
    tire.castShadow = true;
    tire.receiveShadow = true;

    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, wy, wz);

    const hub = new THREE.Mesh(hubGeo, tireMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, wy, wz);

    parent.add(tire, rim, hub);
  }
}

function createSharedVehicleMats(h: VehicleHelpers) {
  const tireMat = h.trackMat(
    new THREE.MeshStandardMaterial({
      map: h.textures.tireTreadMap,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.08,
    })
  );
  const rimMat = h.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.28, metalness: 0.84 })
  );
  const chromeMat = h.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc2cad6, roughness: 0.24, metalness: 0.9 })
  );
  const glassMat = h.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1b2c3d,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
    })
  );
  const darkTrimMat = h.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.72, metalness: 0.25 })
  );
  const headlightMat = h.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: new THREE.Color(0xffe099),
      emissiveIntensity: 0.45,
      roughness: 0.2,
    })
  );
  const taillightMat = h.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc92525,
      emissive: new THREE.Color(0xb01a1a),
      emissiveIntensity: 0.35,
      roughness: 0.25,
    })
  );
  return { tireMat, rimMat, chromeMat, glassMat, darkTrimMat, headlightMat, taillightMat };
}

export function buildRoundedSchoolBus(
  h: VehicleHelpers,
  x: number,
  z: number,
  rotY: number
): void {
  const mats = createSharedVehicleMats(h);
  const busMat = h.trackMat(
    new THREE.MeshStandardMaterial({
      map: h.textures.busYellowMap,
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.32,
    })
  );
  const busRoofMat = h.trackMat(
    new THREE.MeshStandardMaterial({
      map: h.textures.carMetallicMap,
      color: 0xe3e7ec,
      roughness: 0.45,
      metalness: 0.2,
    })
  );

  const bus = new THREE.Group();
  bus.position.set(x, 0, z);
  bus.rotation.y = rotY;

  // Sculpted bus side profile (X = length, Y = height, rotated to align along local Z)
  const busBodyGeo = h.trackGeo(
    makeRoundedBodyGeo(
      [
        [-5.1, 0.62],
        [3.3, 0.62],
        [4.95, 0.7],
        [5.1, 1.55],
        [3.65, 1.85],
        [3.15, 3.05],
        [-4.9, 3.08],
        [-5.15, 2.75],
      ],
      2.48,
      0.16
    )
  );
  busBodyGeo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(busBodyGeo, busMat);
  body.castShadow = true;
  body.receiveShadow = true;
  bus.add(body);

  // Curved white dome roof cap + AC hatches
  const roofGeo = h.trackGeo(new THREE.CylinderGeometry(1.18, 1.24, 7.6, 12, 1, false, -Math.PI * 0.48, Math.PI * 0.96));
  roofGeo.rotateX(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, busRoofMat);
  roof.scale.set(1.02, 0.36, 1);
  roof.position.set(0, 3.0, 0.85);
  roof.receiveShadow = true;
  bus.add(roof);

  // Sloped front windshield + driver window + side passenger windows
  const fWindGeo = h.trackGeo(new THREE.BoxGeometry(2.18, 0.96, 0.08));
  const fWind = new THREE.Mesh(fWindGeo, mats.glassMat);
  fWind.position.set(0, 2.42, -3.48);
  fWind.rotation.x = -0.32;
  bus.add(fWind);

  const winGeo = h.trackGeo(new THREE.BoxGeometry(0.06, 0.72, 0.95));
  for (let wz = -2.4; wz <= 4.1; wz += 1.28) {
    const wl = new THREE.Mesh(winGeo, mats.glassMat);
    wl.position.set(-1.26, 2.38, wz);
    const wr = new THREE.Mesh(winGeo, mats.glassMat);
    wr.position.set(1.26, 2.38, wz);
    bus.add(wl, wr);
  }

  // Chrome bumpers, grille, headlights & tail lights
  const bGeo = h.trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 10));
  bGeo.rotateZ(Math.PI / 2);
  const fBumper = new THREE.Mesh(bGeo, mats.chromeMat);
  fBumper.position.set(0, 0.62, -5.2);
  const rBumper = new THREE.Mesh(bGeo, mats.chromeMat);
  rBumper.position.set(0, 0.62, 5.22);
  const grille = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(1.5, 0.62, 0.14)), mats.chromeMat);
  grille.position.set(0, 1.24, -5.12);
  bus.add(fBumper, rBumper, grille);

  const hlGeo = h.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12));
  hlGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.95, 0.95]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlightMat);
    hl.position.set(sx, 1.15, -5.14);
    const tl = new THREE.Mesh(hlGeo, mats.taillightMat);
    tl.position.set(sx, 1.25, 5.18);
    bus.add(hl, tl);
  }

  addWheelSet(
    bus,
    [
      [-1.18, 0.56, -3.55],
      [1.18, 0.56, -3.55],
      [-1.18, 0.56, 2.9],
      [1.18, 0.56, 2.9],
    ],
    0.56,
    0.36,
    mats.tireMat,
    mats.rimMat,
    h.trackGeo
  );

  h.group.add(bus);

  // Axis-aligned collision bounds matching bus orientation
  const halfX = Math.abs(Math.cos(rotY)) * 1.4 + Math.abs(Math.sin(rotY)) * 5.25;
  const halfZ = Math.abs(Math.sin(rotY)) * 1.4 + Math.abs(Math.cos(rotY)) * 5.25;
  h.colliders.push({
    minX: x - halfX,
    maxX: x + halfX,
    minY: 0,
    maxY: 3.35,
    minZ: z - halfZ,
    maxZ: z + halfZ,
  });
}

export function buildRoundedSedan(
  h: VehicleHelpers,
  x: number,
  z: number,
  rotY: number,
  paintHex: number
): void {
  const mats = createSharedVehicleMats(h);
  const paintMat = h.trackMat(
    new THREE.MeshPhysicalMaterial({
      map: h.textures.carMetallicMap,
      color: paintHex,
      roughness: 0.28,
      metalness: 0.58,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    })
  );

  const car = new THREE.Group();
  car.position.set(x, 0, z);
  car.rotation.y = rotY;

  // Sleek aerodynamic fastback/sedan profile
  const bodyGeo = h.trackGeo(
    makeRoundedBodyGeo(
      [
        [-2.2, 0.36],
        [2.15, 0.36],
        [2.25, 0.72],
        [1.15, 0.96],
        [0.42, 1.48],
        [-0.95, 1.48],
        [-1.78, 0.98],
        [-2.25, 0.84],
      ],
      1.86,
      0.14
    )
  );
  bodyGeo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, paintMat);
  body.castShadow = true;
  body.receiveShadow = true;
  car.add(body);

  // Dark greenhouse glass (front windshield + rear glass + side windows)
  const fGlass = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(1.56, 0.66, 0.08)), mats.glassMat);
  fGlass.position.set(0, 1.22, -0.82);
  fGlass.rotation.x = -0.82;
  const rGlass = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(1.52, 0.62, 0.08)), mats.glassMat);
  rGlass.position.set(0, 1.24, 1.32);
  rGlass.rotation.x = 0.88;
  const sideGlass = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(1.74, 0.42, 1.42)), mats.glassMat);
  sideGlass.position.set(0, 1.22, 0.24);
  car.add(fGlass, rGlass, sideGlass);

  // Chrome bumpers + grille + headlights/taillights
  const grille = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(1.1, 0.24, 0.08)), mats.darkTrimMat);
  grille.position.set(0, 0.56, -2.28);
  const fBump = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(1.88, 0.16, 0.14)), mats.chromeMat);
  fBump.position.set(0, 0.38, -2.27);
  const rBump = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(1.88, 0.16, 0.14)), mats.chromeMat);
  rBump.position.set(0, 0.38, 2.26);
  car.add(grille, fBump, rBump);

  const lampGeo = h.trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.08));
  for (const sx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(lampGeo, mats.headlightMat);
    hl.position.set(sx, 0.66, -2.26);
    const tl = new THREE.Mesh(lampGeo, mats.taillightMat);
    tl.position.set(sx, 0.72, 2.25);
    car.add(hl, tl);
  }

  addWheelSet(
    car,
    [
      [-0.92, 0.36, -1.35],
      [0.92, 0.36, -1.35],
      [-0.92, 0.36, 1.35],
      [0.92, 0.36, 1.35],
    ],
    0.36,
    0.26,
    mats.tireMat,
    mats.rimMat,
    h.trackGeo
  );

  h.group.add(car);

  const halfX = Math.abs(Math.cos(rotY)) * 1.0 + Math.abs(Math.sin(rotY)) * 2.32;
  const halfZ = Math.abs(Math.sin(rotY)) * 1.0 + Math.abs(Math.cos(rotY)) * 2.32;
  h.colliders.push({
    minX: x - halfX,
    maxX: x + halfX,
    minY: 0,
    maxY: 1.56,
    minZ: z - halfZ,
    maxZ: z + halfZ,
  });
}

export function buildRoundedMilitaryTruck(
  h: VehicleHelpers,
  x: number,
  z: number,
  rotY: number,
  oliveHex = 0x45523b
): void {
  const mats = createSharedVehicleMats(h);
  const armorMat = h.trackMat(
    new THREE.MeshStandardMaterial({
      map: h.textures.carMetallicMap,
      color: oliveHex,
      roughness: 0.65,
      metalness: 0.32,
    })
  );
  const tarpMat = h.trackMat(
    new THREE.MeshStandardMaterial({
      map: h.textures.sleeveFabricMap,
      color: 0x5c6349,
      roughness: 0.88,
      metalness: 0.05,
    })
  );

  const truck = new THREE.Group();
  truck.position.set(x, 0, z);
  truck.rotation.y = rotY;

  // Armored sloped truck cab
  const cabGeo = h.trackGeo(
    makeRoundedBodyGeo(
      [
        [0.45, 0.68],
        [2.7, 0.68],
        [3.75, 0.78],
        [3.82, 1.52],
        [2.75, 1.75],
        [2.25, 2.7],
        [0.45, 2.7],
      ],
      2.35,
      0.12
    )
  );
  cabGeo.rotateY(Math.PI / 2);
  const cab = new THREE.Mesh(cabGeo, armorMat);
  cab.castShadow = true;
  cab.receiveShadow = true;
  truck.add(cab);

  // Windshield + bullbar
  const wind = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(2.0, 0.72, 0.08)), mats.glassMat);
  wind.position.set(0, 2.22, -2.52);
  wind.rotation.x = -0.35;
  const bullbar = new THREE.Mesh(h.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 8)), mats.darkTrimMat);
  bullbar.rotation.z = Math.PI / 2;
  bullbar.position.set(0, 0.92, -3.86);
  truck.add(wind, bullbar);

  // Cargo flatbed + arched canvas canopy
  const bed = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(2.42, 0.78, 4.1)), armorMat);
  bed.position.set(0, 1.15, 1.68);
  bed.castShadow = true;
  bed.receiveShadow = true;

  const canopyGeo = h.trackGeo(new THREE.CylinderGeometry(1.18, 1.2, 4.05, 12, 1, false, -Math.PI * 0.52, Math.PI * 1.04));
  canopyGeo.rotateX(Math.PI / 2);
  const canopy = new THREE.Mesh(canopyGeo, tarpMat);
  canopy.position.set(0, 1.52, 1.68);
  canopy.scale.set(1.02, 1.05, 1);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  truck.add(bed, canopy);

  addWheelSet(
    truck,
    [
      [-1.16, 0.56, -2.8],
      [1.16, 0.56, -2.8],
      [-1.16, 0.56, 0.95],
      [1.16, 0.56, 0.95],
      [-1.16, 0.56, 2.7],
      [1.16, 0.56, 2.7],
    ],
    0.56,
    0.36,
    mats.tireMat,
    mats.rimMat,
    h.trackGeo
  );

  h.group.add(truck);

  const halfX = Math.abs(Math.cos(rotY)) * 1.32 + Math.abs(Math.sin(rotY)) * 3.85;
  const halfZ = Math.abs(Math.sin(rotY)) * 1.32 + Math.abs(Math.cos(rotY)) * 3.85;
  h.colliders.push({
    minX: x - halfX,
    maxX: x + halfX,
    minY: 0,
    maxY: 2.8,
    minZ: z - halfZ,
    maxZ: z + halfZ,
  });
}

export function buildArmoredHumvee(
  h: VehicleHelpers,
  x: number,
  z: number,
  rotY: number,
  sandTan = true
): void {
  const mats = createSharedVehicleMats(h);
  const bodyMat = h.trackMat(
    new THREE.MeshStandardMaterial({
      map: h.textures.carMetallicMap,
      color: sandTan ? 0xc2ab82 : 0x454e42,
      roughness: 0.62,
      metalness: 0.34,
    })
  );

  const hmmwv = new THREE.Group();
  hmmwv.position.set(x, 0, z);
  hmmwv.rotation.y = rotY;

  const hullGeo = h.trackGeo(
    makeRoundedBodyGeo(
      [
        [-2.35, 0.52],
        [2.25, 0.52],
        [2.38, 1.15],
        [1.15, 1.32],
        [0.82, 1.98],
        [-1.35, 1.98],
        [-2.2, 1.25],
      ],
      2.18,
      0.1
    )
  );
  hullGeo.rotateY(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, bodyMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  hmmwv.add(hull);

  // Armored windshield + side glass + roof turret ring
  const fWind = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(1.82, 0.48, 0.08)), mats.glassMat);
  fWind.position.set(0, 1.66, -1.04);
  fWind.rotation.x = -0.3;
  const turretRing = new THREE.Mesh(h.trackGeo(new THREE.TorusGeometry(0.46, 0.07, 8, 18)), mats.darkTrimMat);
  turretRing.rotation.x = Math.PI / 2;
  turretRing.position.set(0, 2.04, 0.15);
  const gunShield = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(0.55, 0.36, 0.06)), bodyMat);
  gunShield.position.set(0, 2.2, -0.25);
  const hmgBarrel = new THREE.Mesh(h.trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 10)), mats.darkTrimMat);
  hmgBarrel.rotation.x = Math.PI / 2;
  hmgBarrel.position.set(0, 2.22, -0.68);
  hmmwv.add(fWind, turretRing, gunShield, hmgBarrel);

  addWheelSet(
    hmmwv,
    [
      [-1.12, 0.5, -1.65],
      [1.12, 0.5, -1.65],
      [-1.12, 0.5, 1.6],
      [1.12, 0.5, 1.6],
    ],
    0.5,
    0.34,
    mats.tireMat,
    mats.rimMat,
    h.trackGeo
  );

  h.group.add(hmmwv);

  const halfX = Math.abs(Math.cos(rotY)) * 1.2 + Math.abs(Math.sin(rotY)) * 2.45;
  const halfZ = Math.abs(Math.sin(rotY)) * 1.2 + Math.abs(Math.cos(rotY)) * 2.45;
  h.colliders.push({
    minX: x - halfX,
    maxX: x + halfX,
    minY: 0,
    maxY: 2.08,
    minZ: z - halfZ,
    maxZ: z + halfZ,
  });
}

export function buildForklift(
  h: VehicleHelpers,
  x: number,
  z: number,
  rotY: number
): void {
  const mats = createSharedVehicleMats(h);
  const yellowMat = h.trackMat(
    new THREE.MeshStandardMaterial({
      map: h.textures.carMetallicMap,
      color: 0xe39b19,
      roughness: 0.45,
      metalness: 0.45,
    })
  );

  const fork = new THREE.Group();
  fork.position.set(x, 0, z);
  fork.rotation.y = rotY;

  // Rounded counterweight body
  const bodyGeo = h.trackGeo(
    makeRoundedBodyGeo(
      [
        [-1.25, 0.25],
        [0.9, 0.25],
        [0.95, 1.05],
        [-0.75, 1.15],
        [-1.25, 0.92],
      ],
      1.18,
      0.1
    )
  );
  bodyGeo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, yellowMat);
  body.castShadow = true;
  body.receiveShadow = true;
  fork.add(body);

  // Roll cage + lift mast + forks
  const postGeo = h.trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8));
  for (const [px, pz] of [
    [-0.48, -0.55],
    [0.48, -0.55],
    [-0.48, 0.45],
    [0.48, 0.45],
  ]) {
    const post = new THREE.Mesh(postGeo, mats.darkTrimMat);
    post.position.set(px, 1.55, pz);
    fork.add(post);
  }
  const cageTop = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(1.06, 0.07, 1.12)), mats.darkTrimMat);
  cageTop.position.set(0, 2.1, -0.05);
  fork.add(cageTop);

  // Front lift mast rails + steel forks
  for (const mx of [-0.36, 0.36]) {
    const mast = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(0.11, 2.35, 0.12)), mats.darkTrimMat);
    mast.position.set(mx, 1.25, -1.04);
    const prong = new THREE.Mesh(h.trackGeo(new THREE.BoxGeometry(0.12, 0.05, 1.15)), mats.chromeMat);
    prong.position.set(mx, 0.16, -1.62);
    fork.add(mast, prong);
  }

  addWheelSet(
    fork,
    [
      [-0.62, 0.34, -0.68],
      [0.62, 0.34, -0.68],
      [-0.56, 0.28, 0.85],
      [0.56, 0.28, 0.85],
    ],
    0.32,
    0.22,
    mats.tireMat,
    mats.rimMat,
    h.trackGeo
  );

  h.group.add(fork);

  h.colliders.push({
    minX: x - 1.1,
    maxX: x + 1.1,
    minY: 0,
    maxY: 2.2,
    minZ: z - 1.4,
    maxZ: z + 1.4,
  });
}
