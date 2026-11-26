import * as THREE from 'three';
import { MeleeId, SkinId, WeaponId } from '../types';
import { TextureBundle } from './ProceduralTextures';

export interface BuiltWeapon {
  group: THREE.Group;
  muzzleAnchor: THREE.Object3D;
  ejectAnchor: THREE.Object3D;
  magMesh: THREE.Object3D;
  magRestPos: THREE.Vector3;
  chargingHandle: THREE.Object3D;
  chargingRestZ: number;
  chargingHandOffset: THREE.Vector3;
  leftHand: THREE.Object3D;
  leftHandRestPos: THREE.Vector3;
  rightHand: THREE.Object3D;
  skinTargets: THREE.Mesh[];
  adsOffset: THREE.Vector3;
  hipOffset: THREE.Vector3;
  animate?: (elapsedSec: number) => void;
}

export function createSkinMaterial(
  skinId: SkinId,
  textures: TextureBundle
): THREE.MeshPhysicalMaterial {
  switch (skinId) {
    case 'gold':
      return new THREE.MeshPhysicalMaterial({
        map: textures.skinGoldMap,
        bumpMap: textures.gunMetalBump,
        bumpScale: 0.0025,
        color: 0xf5d26b,
        metalness: 0.92,
        roughness: 0.2,
        clearcoat: 0.55,
        clearcoatRoughness: 0.14,
        anisotropy: 0.65,
      });
    case 'red_tiger':
      return new THREE.MeshPhysicalMaterial({
        map: textures.skinRedTigerMap,
        bumpMap: textures.gunMetalBump,
        bumpScale: 0.003,
        roughnessMap: textures.gunMetalRoughness,
        color: 0xf2f2f2,
        metalness: 0.45,
        roughness: 0.36,
        clearcoat: 0.28,
      });
    case 'cyber_neon':
      return new THREE.MeshPhysicalMaterial({
        map: textures.skinCyberNeonMap,
        bumpMap: textures.gunMetalBump,
        bumpScale: 0.003,
        emissiveMap: textures.skinCyberNeonEmissive,
        emissive: new THREE.Color(0x00e5ff),
        emissiveIntensity: 1.45,
        color: 0xd0eeff,
        metalness: 0.78,
        roughness: 0.26,
        clearcoat: 0.42,
      });
    case 'matte_black':
    default:
      return new THREE.MeshPhysicalMaterial({
        map: textures.skinCarbonMap,
        bumpMap: textures.gunMetalBump,
        bumpScale: 0.0035,
        roughnessMap: textures.gunMetalRoughness,
        color: 0x3b424c,
        metalness: 0.64,
        roughness: 0.46,
      });
  }
}

export function applyWeaponSkin(
  built: BuiltWeapon,
  skinId: SkinId,
  textures: TextureBundle
): void {
  const newMat = createSkinMaterial(skinId, textures);
  for (const mesh of built.skinTargets) {
    if (mesh.material instanceof THREE.Material) {
      mesh.material.dispose();
    }
    mesh.material = newMat;
  }
}

/**
 * Extrudes a 2D side silhouette where:
 *   shape X = forward (+X becomes -Z in weapon local space)
 *   shape Y = vertical (+Y stays +Y)
 * Centered symmetrically on local X axis.
 */
function extrudeProfile(
  shape: THREE.Shape,
  widthX: number,
  bevelSize = 0.0035,
  bevelThickness = 0.0035
): THREE.BufferGeometry {
  const innerDepth = Math.max(0.004, widthX - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function shapeFromPoints(pts: Array<[number, number]>): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    s.lineTo(pts[i][0], pts[i][1]);
  }
  s.closePath();
  return s;
}

/**
 * Builds a LatheGeometry revolved along -Z (forward axis).
 * Profile pairs are [radius, zForwardDist].
 */
function latheForward(profile: Array<[number, number]>, segments = 18): THREE.BufferGeometry {
  const pts = profile.map(([r, f]) => new THREE.Vector2(Math.max(0.0005, r), f));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildWeaponModel(
  weaponId: WeaponId,
  skinId: SkinId,
  textures: TextureBundle,
  includeArms = false
): BuiltWeapon {
  const group = new THREE.Group();
  const skinMat = createSkinMaterial(skinId, textures);

  const darkSteelMat = new THREE.MeshStandardMaterial({
    map: textures.gunMetalMap,
    bumpMap: textures.gunMetalBump,
    bumpScale: 0.0035,
    roughnessMap: textures.gunMetalRoughness,
    color: 0x353c46,
    metalness: 0.88,
    roughness: 0.32,
  });

  const brushedBoltMat = new THREE.MeshStandardMaterial({
    map: textures.gunMetalMap,
    bumpMap: textures.gunMetalBump,
    bumpScale: 0.002,
    color: 0xa2aebc,
    metalness: 0.94,
    roughness: 0.22,
  });

  const polymerMat = new THREE.MeshStandardMaterial({
    map: textures.polymerGripMap,
    bumpMap: textures.polymerBump,
    bumpScale: 0.0045,
    color: 0x22262c,
    metalness: 0.1,
    roughness: 0.84,
  });

  const walnutMat = new THREE.MeshStandardMaterial({
    map: textures.woodOakMap,
    bumpMap: textures.woodOakBump,
    bumpScale: 0.004,
    color: 0xffffff,
    metalness: 0.06,
    roughness: 0.56,
  });

  const translucentAmberMat = new THREE.MeshPhysicalMaterial({
    color: 0x3a2e22,
    roughness: 0.16,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
    clearcoat: 0.8,
  });

  // Crystal-clear holographic optic glass (never darkens or blocks ADS view!)
  const opticGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x5cc8ff,
    metalness: 0.05,
    roughness: 0.04,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: THREE.DoubleSide,
    clearcoat: 1.0,
  });

  const reticleMat = new THREE.MeshBasicMaterial({
    color: weaponId === 'mp5' || weaponId === 'p90' ? 0x00ffcc : 0xff3b30,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const skinTargets: THREE.Mesh[] = [];
  const addPart = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    isSkinTarget = false
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (isSkinTarget) skinTargets.push(mesh);
    return mesh;
  };

  const addPicatinnyRail = (y: number, zStart: number, zEnd: number, width = 0.026) => {
    const step = 0.02;
    const ribGeo = new THREE.BoxGeometry(width, 0.0055, 0.01);
    const count = Math.max(1, Math.floor((zEnd - zStart) / step));
    const inst = new THREE.InstancedMesh(ribGeo, darkSteelMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, y, zStart + i * step);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.castShadow = true;
    group.add(inst);
  };

  const muzzleAnchor = new THREE.Object3D();
  const ejectAnchor = new THREE.Object3D();
  let animateFn: ((elapsedSec: number) => void) | undefined;
  let magMesh: THREE.Object3D;
  let magRestPos: THREE.Vector3;
  let chargingHandle: THREE.Object3D;
  let chargingRestZ = 0;
  let chargingHandOffset: THREE.Vector3;
  let adsOffset: THREE.Vector3;
  let hipOffset: THREE.Vector3;

  // Forward in local weapon coordinates is -Z.
  if (weaponId === 'm4a1') {
    // Sculpted Forged AR-15 Upper + Lower Receiver
    const recShape = shapeFromPoints([
      [-0.135, -0.024],
      [-0.08, -0.026],
      [-0.04, -0.03],
      [0.035, -0.032],
      [0.045, -0.046],
      [0.125, -0.046],
      [0.135, 0.036],
      [-0.12, 0.036],
      [-0.138, 0.02],
    ]);
    addPart(extrudeProfile(recShape, 0.052, 0.004, 0.004), skinMat, [0, 0, 0], [0, 0, 0], true);

    // Cylindrical upper buffer shoulder & forward assist
    addPart(new THREE.CylinderGeometry(0.02, 0.022, 0.25, 14), darkSteelMat, [0, 0.022, -0.005], [Math.PI / 2, 0, 0]);
    addPart(new THREE.CylinderGeometry(0.008, 0.008, 0.045, 10), darkSteelMat, [0.028, 0.015, 0.075], [Math.PI / 2, 0, 0.15]);
    // Ejection port + exposed brushed bolt carrier
    addPart(new THREE.BoxGeometry(0.054, 0.022, 0.072), brushedBoltMat, [0.005, 0.016, -0.02]);

    // Top Picatinny rail
    addPicatinnyRail(0.041, -0.32, 0.11, 0.026);

    // Charging Handle (T-Latch)
    chargingHandle = new THREE.Group();
    const chStem = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.009, 0.065), darkSteelMat);
    chStem.position.set(0, 0, -0.02);
    const chBar = new THREE.Mesh(
      extrudeProfile(shapeFromPoints([[-0.012, -0.006], [0.012, -0.006], [0.008, 0.006], [-0.008, 0.006]]), 0.056, 0.002, 0.002),
      darkSteelMat
    );
    chBar.rotation.y = Math.PI / 2;
    chBar.position.set(-0.004, 0, 0.012);
    chargingHandle.add(chStem, chBar);
    chargingRestZ = 0.132;
    chargingHandle.position.set(0, 0.034, chargingRestZ);
    group.add(chargingHandle);
    chargingHandOffset = new THREE.Vector3(-0.045, 0.036, 0.145);

    // Octagonal Free-Float M-LOK Handguard
    addPart(
      new THREE.CylinderGeometry(0.029, 0.031, 0.25, 8),
      skinMat,
      [0, 0.01, -0.255],
      [Math.PI / 2, Math.PI / 8, 0],
      true
    );
    // Textured rubber rail covers
    addPart(new THREE.CapsuleGeometry(0.01, 0.14, 4, 8), polymerMat, [-0.028, 0.008, -0.25], [Math.PI / 2, 0, 0]);
    addPart(new THREE.CapsuleGeometry(0.01, 0.14, 4, 8), polymerMat, [0.028, 0.008, -0.25], [Math.PI / 2, 0, 0]);

    // Lathe-profiled Barrel + Birdcage Flash Hider
    addPart(
      latheForward([
        [0.015, 0.0],
        [0.015, 0.14],
        [0.011, 0.16],
        [0.011, 0.29],
        [0.017, 0.3],
        [0.017, 0.345],
        [0.013, 0.35],
        [0.008, 0.35],
      ]),
      darkSteelMat,
      [0, 0.01, -0.35]
    );
    // Low-profile gas block (below holographic sightline so ADS view is 100% unobstructed)
    const fspShape = shapeFromPoints([[-0.014, 0], [0.014, 0], [0.007, 0.028], [-0.008, 0.028]]);
    addPart(extrudeProfile(fspShape, 0.016, 0.002, 0.002), darkSteelMat, [0, 0.016, -0.4]);

    // Contoured Angled Foregrip + Ergonomic Pistol Grip
    const afgShape = shapeFromPoints([[-0.035, 0], [0.035, 0], [0.018, -0.072], [-0.012, -0.072]]);
    addPart(extrudeProfile(afgShape, 0.032, 0.004, 0.004), polymerMat, [0, -0.02, -0.24]);

    const gripShape = shapeFromPoints([[-0.026, 0], [0.024, 0], [0.002, -0.105], [-0.048, -0.102]]);
    addPart(extrudeProfile(gripShape, 0.034, 0.005, 0.005), polymerMat, [0, -0.024, 0.088]);

    // Curved Trigger Guard & Trigger
    addPart(new THREE.TorusGeometry(0.022, 0.004, 6, 12, Math.PI), darkSteelMat, [0, -0.028, 0.02], [Math.PI, Math.PI / 2, 0]);
    addPart(new THREE.CapsuleGeometry(0.0035, 0.018, 4, 6), brushedBoltMat, [0, -0.035, 0.022], [0.35, 0, 0]);

    // Curved STANAG Magazine
    magMesh = new THREE.Group();
    const magShape = shapeFromPoints([
      [-0.032, 0.045],
      [0.032, 0.045],
      [0.038, -0.055],
      [0.058, -0.138],
      [-0.005, -0.146],
      [-0.024, -0.055],
    ]);
    const magBody = new THREE.Mesh(extrudeProfile(magShape, 0.028, 0.003, 0.003), skinMat);
    const magBaseplate = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.072), darkSteelMat);
    magBaseplate.position.set(0, -0.144, -0.026);
    magBaseplate.rotation.x = -0.18;
    skinTargets.push(magBody);
    magMesh.add(magBody, magBaseplate);
    magRestPos = new THREE.Vector3(0, -0.045, -0.082);
    magMesh.position.copy(magRestPos);
    group.add(magMesh);

    // Buffer Tube + Sculpted Crane Stock
    addPart(new THREE.CylinderGeometry(0.019, 0.019, 0.19, 14), darkSteelMat, [0, 0.008, 0.21], [Math.PI / 2, 0, 0]);
    const stockShape = shapeFromPoints([
      [-0.09, -0.082],
      [0.07, -0.02],
      [0.07, 0.03],
      [-0.085, 0.032],
      [-0.095, -0.01],
    ]);
    addPart(extrudeProfile(stockShape, 0.046, 0.006, 0.006), skinMat, [0, 0.0, 0.28], [0, 0, 0], true);
    addPart(new THREE.CapsuleGeometry(0.022, 0.08, 6, 10), polymerMat, [0, -0.028, 0.375], [0.1, 0, 0]);

    // Open-Frame EOTech Holographic Sight (HOLLOW window — crystal clear ADS sight!)
    addPart(new THREE.BoxGeometry(0.044, 0.009, 0.082), darkSteelMat, [0, 0.048, -0.01]);
    addPart(new THREE.BoxGeometry(0.0045, 0.042, 0.074), darkSteelMat, [-0.021, 0.073, -0.01]);
    addPart(new THREE.BoxGeometry(0.0045, 0.042, 0.074), darkSteelMat, [0.021, 0.073, -0.01]);
    addPart(new THREE.BoxGeometry(0.0465, 0.0045, 0.074), darkSteelMat, [0, 0.094, -0.01]);
    addPart(new THREE.PlaneGeometry(0.036, 0.034), opticGlassMat, [0, 0.074, -0.012]);
    addPart(new THREE.RingGeometry(0.0046, 0.0062, 20), reticleMat, [0, 0.074, -0.01]);
    addPart(new THREE.CircleGeometry(0.0014, 10), reticleMat, [0, 0.074, -0.01]);

    muzzleAnchor.position.set(0, 0.01, -0.71);
    ejectAnchor.position.set(0.034, 0.016, -0.02);
    hipOffset = new THREE.Vector3(0.20, -0.185, -0.44);
    adsOffset = new THREE.Vector3(0, -0.074, -0.25);
  } else if (weaponId === 'ak47') {
    // Sculpted Stamped Steel AK-47 Receiver
    const akRecShape = shapeFromPoints([
      [-0.13, -0.022],
      [0.135, -0.026],
      [0.135, 0.022],
      [0.04, 0.034],
      [-0.115, 0.034],
      [-0.132, 0.01],
    ]);
    addPart(extrudeProfile(akRecShape, 0.048, 0.004, 0.004), skinMat, [0, 0, 0], [0, 0, 0], true);

    // Ribbed Dust Cover + Exposed Steel Bolt Carrier
    addPart(new THREE.CylinderGeometry(0.021, 0.022, 0.24, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9), darkSteelMat, [0, 0.022, 0.0], [Math.PI / 2, 0, 0]);
    addPart(new THREE.BoxGeometry(0.012, 0.018, 0.075), brushedBoltMat, [0.024, 0.014, -0.015]);

    // Right-Side AK Charging Handle
    chargingHandle = new THREE.Group();
    const akKnob = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.024, 4, 8), brushedBoltMat);
    akKnob.rotation.z = Math.PI / 2;
    akKnob.position.set(0.014, 0, 0);
    chargingHandle.add(akKnob);
    chargingRestZ = -0.025;
    chargingHandle.position.set(0.024, 0.016, chargingRestZ);
    group.add(chargingHandle);
    chargingHandOffset = new THREE.Vector3(0.042, 0.022, -0.015);

    // Walnut Lower & Upper Handguards
    addPart(new THREE.CapsuleGeometry(0.022, 0.16, 6, 12), walnutMat, [0, -0.002, -0.235], [Math.PI / 2, 0, 0]);
    addPart(new THREE.CapsuleGeometry(0.017, 0.14, 6, 10), walnutMat, [0, 0.024, -0.235], [Math.PI / 2, 0, 0]);

    // Tapered Barrel + Gas Block + Slant Muzzle Brake
    addPart(
      latheForward([
        [0.014, 0.0],
        [0.014, 0.11],
        [0.011, 0.14],
        [0.011, 0.28],
        [0.016, 0.29],
        [0.016, 0.34],
        [0.008, 0.345],
      ]),
      darkSteelMat,
      [0, 0.006, -0.32]
    );
    addPart(new THREE.CylinderGeometry(0.009, 0.009, 0.12, 10), darkSteelMat, [0, 0.028, -0.37], [Math.PI / 2, 0, 0]);
    // Front Sight Tower (kept below reflex optic axis)
    const fspAk = shapeFromPoints([[-0.014, 0], [0.014, 0], [0.006, 0.032], [-0.007, 0.032]]);
    addPart(extrudeProfile(fspAk, 0.016, 0.002, 0.002), darkSteelMat, [0, 0.012, -0.58]);
    // Cleaning rod under barrel
    addPart(new THREE.CylinderGeometry(0.003, 0.003, 0.28, 6), darkSteelMat, [0, -0.012, -0.45], [Math.PI / 2, 0, 0]);

    // Classic Wooden AK Buttstock + Steel Buttplate
    const akStock = shapeFromPoints([
      [-0.22, -0.088],
      [-0.01, -0.018],
      [0.0, 0.024],
      [-0.22, 0.004],
    ]);
    addPart(extrudeProfile(akStock, 0.036, 0.005, 0.005), walnutMat, [0, 0, 0.13]);
    addPart(new THREE.BoxGeometry(0.038, 0.095, 0.014), darkSteelMat, [0, -0.042, 0.352]);

    // Contoured Bakelite Pistol Grip
    const akGrip = shapeFromPoints([[-0.022, 0], [0.02, 0], [-0.002, -0.1], [-0.044, -0.096]]);
    addPart(extrudeProfile(akGrip, 0.032, 0.005, 0.005), polymerMat, [0, -0.022, 0.085]);
    addPart(new THREE.TorusGeometry(0.02, 0.0035, 6, 12, Math.PI), darkSteelMat, [0, -0.024, 0.02], [Math.PI, Math.PI / 2, 0]);

    // Iconic Swept-Curve Banana Magazine
    magMesh = new THREE.Group();
    const bananaShape = shapeFromPoints([
      [-0.03, 0.042],
      [0.032, 0.042],
      [0.045, -0.045],
      [0.085, -0.145],
      [0.026, -0.165],
      [-0.012, -0.058],
    ]);
    const bananaBody = new THREE.Mesh(extrudeProfile(bananaShape, 0.026, 0.003, 0.003), skinMat);
    skinTargets.push(bananaBody);
    magMesh.add(bananaBody);
    magRestPos = new THREE.Vector3(0, -0.042, -0.085);
    magMesh.position.copy(magRestPos);
    group.add(magMesh);

    // Side-mount Dovetail + Open-Frame Kobra Reflex Sight (HOLLOW window!)
    addPart(new THREE.BoxGeometry(0.012, 0.022, 0.09), darkSteelMat, [-0.026, 0.028, 0.02]);
    addPart(new THREE.BoxGeometry(0.042, 0.008, 0.068), darkSteelMat, [0, 0.047, 0.0]);
    addPart(new THREE.BoxGeometry(0.004, 0.038, 0.058), darkSteelMat, [-0.019, 0.069, -0.002]);
    addPart(new THREE.BoxGeometry(0.004, 0.038, 0.058), darkSteelMat, [0.019, 0.069, -0.002]);
    addPart(new THREE.BoxGeometry(0.042, 0.004, 0.05), darkSteelMat, [0, 0.088, -0.002]);
    addPart(new THREE.PlaneGeometry(0.034, 0.032), opticGlassMat, [0, 0.068, -0.008]);
    addPart(new THREE.CircleGeometry(0.0018, 12), reticleMat, [0, 0.068, -0.006]);

    muzzleAnchor.position.set(0, 0.006, -0.68);
    ejectAnchor.position.set(0.032, 0.018, -0.015);
    hipOffset = new THREE.Vector3(0.20, -0.185, -0.44);
    adsOffset = new THREE.Vector3(0, -0.068, -0.24);
  } else if (weaponId === 'ak47_mythic') {
    // AK-47 RADIANCE (Mythic Tier): Dark Titanium Exoskeleton + Glowing Violet/Cyan Plasma Core + Faceted Crystal Banana Mag
    const titaniumMat = new THREE.MeshPhysicalMaterial({
      map: textures.gunMetalMap,
      bumpMap: textures.gunMetalBump,
      bumpScale: 0.0025,
      roughnessMap: textures.gunMetalRoughness,
      color: 0x3b4458,
      metalness: 0.9,
      roughness: 0.24,
      clearcoat: 0.48,
      clearcoatRoughness: 0.16,
    });
    const obsidianArmorMat = new THREE.MeshPhysicalMaterial({
      map: textures.skinCarbonMap,
      color: 0x161924,
      metalness: 0.72,
      roughness: 0.32,
      clearcoat: 0.35,
    });
    const violetPlasmaMat = new THREE.MeshStandardMaterial({
      color: 0xb048ff,
      emissive: new THREE.Color(0x9d2eff),
      emissiveIntensity: 1.75,
      roughness: 0.15,
      metalness: 0.2,
    });
    const cyanEnergyMat = new THREE.MeshStandardMaterial({
      color: 0x6ef3ff,
      emissive: new THREE.Color(0x28e0ff),
      emissiveIntensity: 1.85,
      roughness: 0.12,
      metalness: 0.25,
    });
    const magmaTipMat = new THREE.MeshStandardMaterial({
      color: 0xff6b3d,
      emissive: new THREE.Color(0xff4e24),
      emissiveIntensity: 1.65,
      roughness: 0.2,
      metalness: 0.2,
    });
    const crystalMagMat = new THREE.MeshPhysicalMaterial({
      color: 0xff62d4,
      emissive: new THREE.Color(0xd12bff),
      emissiveIntensity: 1.25,
      roughness: 0.08,
      metalness: 0.12,
      transmission: 0.25,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      flatShading: true,
    });
    const crystalCoreMat = new THREE.MeshStandardMaterial({
      color: 0xffe0ff,
      emissive: new THREE.Color(0xff4be8),
      emissiveIntensity: 1.95,
      roughness: 0.1,
      flatShading: true,
    });
    const mythicReticleMat = new THREE.MeshBasicMaterial({
      color: 0x4ef5ff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // 1. Sculpted Angular Exoskeleton Receiver (Lower & Armor Plates)
    const mythicRec = shapeFromPoints([
      [-0.145, -0.025],
      [0.145, -0.028],
      [0.152, 0.024],
      [0.055, 0.036],
      [-0.12, 0.036],
      [-0.145, 0.014],
    ]);
    addPart(extrudeProfile(mythicRec, 0.048, 0.004, 0.004), obsidianArmorMat, [0, 0, 0]);

    // Swept Titanium Upper Shroud Fins framing the glowing core
    const upperFin = shapeFromPoints([
      [-0.41, 0.012],
      [0.11, 0.016],
      [0.125, 0.042],
      [-0.08, 0.045],
      [-0.39, 0.034],
    ]);
    addPart(extrudeProfile(upperFin, 0.008, 0.002, 0.002), titaniumMat, [-0.022, 0.004, 0]);
    addPart(extrudeProfile(upperFin, 0.008, 0.002, 0.002), titaniumMat, [0.022, 0.004, 0]);

    // Glowing Inner Violet & Cyan Segmented Plasma Core (runs through receiver & handguard)
    addPart(new THREE.BoxGeometry(0.03, 0.024, 0.45), violetPlasmaMat, [0, 0.023, -0.15]);
    for (let rib = 0; rib < 9; rib++) {
      const rz = 0.055 - rib * 0.052;
      addPart(new THREE.BoxGeometry(0.037, 0.014, 0.014), cyanEnergyMat, [0, 0.024, rz]);
    }
    // Side crystalline vents near magwell
    addPart(new THREE.OctahedronGeometry(0.016, 0), crystalCoreMat, [0.024, 0.005, -0.04]);
    addPart(new THREE.OctahedronGeometry(0.016, 0), crystalCoreMat, [-0.024, 0.005, -0.04]);

    // Right-Side Mythic Charging Handle
    chargingHandle = new THREE.Group();
    const mythKnob = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.011, 0.014), titaniumMat);
    mythKnob.position.set(0.015, 0, 0);
    const mythTip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.012), cyanEnergyMat);
    mythTip.position.set(0.028, 0, 0);
    chargingHandle.add(mythKnob, mythTip);
    chargingRestZ = -0.03;
    chargingHandle.position.set(0.024, 0.015, chargingRestZ);
    group.add(chargingHandle);
    chargingHandOffset = new THREE.Vector3(0.044, 0.022, -0.015);

    // 2. Angular Winged Handguard & Shrouded Barrel + Fiery Winged Muzzle Brake
    const mythHg = shapeFromPoints([
      [-0.39, -0.018],
      [-0.12, -0.024],
      [-0.115, 0.014],
      [-0.37, 0.014],
    ]);
    addPart(extrudeProfile(mythHg, 0.044, 0.003, 0.003), obsidianArmorMat, [0, 0, 0]);
    // Cyan lower rail blade trim
    addPart(new THREE.BoxGeometry(0.018, 0.006, 0.24), cyanEnergyMat, [0, -0.023, -0.25]);

    // Exposed Precision Barrel + Winged Muzzle Fins + Fiery Core Tip
    addPart(
      latheForward([
        [0.014, 0.0],
        [0.014, 0.14],
        [0.011, 0.16],
        [0.011, 0.30],
        [0.017, 0.31],
        [0.018, 0.365],
        [0.009, 0.37],
      ]),
      titaniumMat,
      [0, 0.005, -0.34]
    );
    // Winged front muzzle blades (signature silhouette from reference!)
    const muzzleWingTop = shapeFromPoints([
      [-0.08, 0.018],
      [0.02, 0.014],
      [0.04, 0.044],
      [-0.05, 0.038],
    ]);
    addPart(extrudeProfile(muzzleWingTop, 0.026, 0.002, 0.002), titaniumMat, [0, 0.006, -0.63]);
    addPart(new THREE.BoxGeometry(0.024, 0.008, 0.05), magmaTipMat, [0, 0.014, -0.65]);
    addPart(new THREE.BoxGeometry(0.016, 0.012, 0.03), cyanEnergyMat, [0, 0.002, -0.675]);

    // 3. Angular Skeletal Mythic Stock with Violet Energy Core
    const mythStockFrame = shapeFromPoints([
      [-0.22, -0.095],
      [-0.01, -0.02],
      [0.0, 0.028],
      [-0.22, 0.016],
    ]);
    addPart(extrudeProfile(mythStockFrame, 0.034, 0.004, 0.004), obsidianArmorMat, [0, 0, 0.13]);
    addPart(new THREE.BoxGeometry(0.014, 0.022, 0.16), violetPlasmaMat, [0, -0.016, 0.24]);
    addPart(new THREE.BoxGeometry(0.038, 0.105, 0.018), titaniumMat, [0, -0.044, 0.355]);
    // Upper titanium stock rod strut
    addPart(new THREE.CylinderGeometry(0.005, 0.005, 0.21, 8), titaniumMat, [0, 0.024, 0.24], [Math.PI / 2, 0, 0]);

    // 4. Sculpted Ergonomic Grip
    const mythGrip = shapeFromPoints([[-0.022, 0], [0.02, 0], [-0.004, -0.102], [-0.046, -0.098]]);
    addPart(extrudeProfile(mythGrip, 0.032, 0.004, 0.004), polymerMat, [0, -0.022, 0.088]);
    addPart(new THREE.TorusGeometry(0.021, 0.0035, 6, 12, Math.PI), titaniumMat, [0, -0.024, 0.02], [Math.PI, Math.PI / 2, 0]);

    // 5. Iconic Faceted Pink-Magenta Crystalline Banana Magazine!
    magMesh = new THREE.Group();
    const crystalBananaShape = shapeFromPoints([
      [-0.03, 0.044],
      [0.034, 0.044],
      [0.048, -0.046],
      [0.092, -0.155],
      [0.028, -0.175],
      [-0.014, -0.06],
    ]);
    const crystalMagOuter = new THREE.Mesh(
      extrudeProfile(crystalBananaShape, 0.03, 0.004, 0.004),
      crystalMagMat
    );
    const crystalInnerCore = new THREE.Mesh(
      extrudeProfile(
        shapeFromPoints([
          [-0.014, 0.03],
          [0.016, 0.03],
          [0.03, -0.05],
          [0.062, -0.138],
          [0.032, -0.145],
          [0.002, -0.055],
        ]),
        0.016,
        0.002,
        0.002
      ),
      crystalCoreMat
    );
    // Crystalline facets protruding along front edge of mag
    for (let c = 0; c < 4; c++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.018 - c * 0.0015, 0), crystalMagMat);
      shard.scale.set(0.85, 1.45, 1.0);
      shard.position.set(0, -0.018 - c * 0.034, -0.036 - c * 0.014);
      shard.rotation.set(0.35 + c * 0.12, 0.4 * c, 0.2);
      magMesh.add(shard);
    }
    const crystalBase = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.068), titaniumMat);
    crystalBase.position.set(0, -0.16, -0.062);
    crystalBase.rotation.x = -0.35;
    magMesh.add(crystalMagOuter, crystalInnerCore, crystalBase);
    magRestPos = new THREE.Vector3(0, -0.044, -0.085);
    magMesh.position.copy(magRestPos);
    group.add(magMesh);

    // 6. Open-Frame Hollow Mythic Holo Reflex Sight (Crystal-Clear ADS View!)
    addPart(new THREE.BoxGeometry(0.044, 0.008, 0.072), titaniumMat, [0, 0.048, 0.0]);
    addPart(new THREE.BoxGeometry(0.0045, 0.038, 0.062), obsidianArmorMat, [-0.02, 0.07, -0.002]);
    addPart(new THREE.BoxGeometry(0.0045, 0.038, 0.062), obsidianArmorMat, [0.02, 0.07, -0.002]);
    addPart(new THREE.BoxGeometry(0.045, 0.0045, 0.052), titaniumMat, [0, 0.089, -0.002]);
    addPart(new THREE.PlaneGeometry(0.035, 0.032), opticGlassMat, [0, 0.069, -0.008]);
    addPart(new THREE.RingGeometry(0.0048, 0.0064, 4), mythicReticleMat, [0, 0.069, -0.006]);
    addPart(new THREE.CircleGeometry(0.0015, 10), reticleMat, [0, 0.069, -0.006]);

    animateFn = (elapsedSec: number) => {
      const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 4.2);
      violetPlasmaMat.emissiveIntensity = 1.45 + wave * 0.85;
      cyanEnergyMat.emissiveIntensity = 1.55 + (1 - wave) * 0.85;
      crystalCoreMat.emissiveIntensity = 1.6 + wave * 0.9;
      crystalMagMat.emissiveIntensity = 1.05 + wave * 0.55;
      magmaTipMat.emissiveIntensity = 1.4 + Math.sin(elapsedSec * 7.5) * 0.4;
    };

    muzzleAnchor.position.set(0, 0.005, -0.71);
    ejectAnchor.position.set(0.032, 0.018, -0.015);
    hipOffset = new THREE.Vector3(0.20, -0.185, -0.44);
    adsOffset = new THREE.Vector3(0, -0.069, -0.24);
  } else if (weaponId === 'p90') {
    // Sleek Ergonomic P90 Bullpup Thumbhole Frame
    const p90Shape = shapeFromPoints([
      [-0.22, -0.065],
      [-0.05, -0.068],
      [0.01, -0.022],
      [0.06, -0.022],
      [0.1, -0.072],
      [0.14, -0.072],
      [0.16, 0.018],
      [0.24, 0.018],
      [0.24, 0.056],
      [0.08, 0.056],
      [0.02, 0.042],
      [-0.21, 0.042],
      [-0.225, 0.01],
    ]);
    addPart(extrudeProfile(p90Shape, 0.054, 0.006, 0.006), skinMat, [0, 0, 0], [0, 0, 0], true);

    // Thumbhole Grip Bridge + Forward Trigger Finger Guard
    const p90Grip = shapeFromPoints([[-0.018, 0], [0.022, 0], [0.01, -0.078], [-0.024, -0.078]]);
    addPart(extrudeProfile(p90Grip, 0.036, 0.005, 0.005), polymerMat, [0, 0.0, 0.01]);
    addPart(new THREE.CapsuleGeometry(0.012, 0.05, 4, 8), polymerMat, [0, -0.04, -0.19], [0.45, 0, 0]);
    addPart(new THREE.BoxGeometry(0.056, 0.095, 0.02), polymerMat, [0, -0.012, 0.225]);

    // Upper Receiver Alloy Bridge + Rail
    addPart(new THREE.BoxGeometry(0.038, 0.028, 0.16), darkSteelMat, [0, 0.058, -0.12]);
    addPicatinnyRail(0.074, -0.19, -0.05, 0.024);

    // Side Charging Handle
    chargingHandle = new THREE.Group();
    const p90Ch = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.02, 4, 8), darkSteelMat);
    p90Ch.rotation.z = Math.PI / 2;
    chargingHandle.add(p90Ch);
    chargingRestZ = -0.14;
    chargingHandle.position.set(-0.028, 0.032, chargingRestZ);
    group.add(chargingHandle);
    chargingHandOffset = new THREE.Vector3(-0.045, 0.034, -0.13);

    // Horizontal Top-Mounted Translucent Magazine
    magMesh = new THREE.Group();
    const p90Mag = new THREE.Mesh(
      extrudeProfile(shapeFromPoints([[-0.12, -0.012], [0.12, -0.012], [0.115, 0.014], [-0.115, 0.014]]), 0.046, 0.004, 0.004),
      translucentAmberMat
    );
    const p90Bullets = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.19), brushedBoltMat);
    const p90MagCap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.028, 0.032), skinMat);
    p90MagCap.position.set(0, 0.002, 0.11);
    skinTargets.push(p90MagCap);
    magMesh.add(p90Mag, p90Bullets, p90MagCap);
    magRestPos = new THREE.Vector3(0, 0.052, 0.08);
    magMesh.position.copy(magRestPos);
    group.add(magMesh);

    // Short Recessed Barrel + Tactical Suppressor
    addPart(
      latheForward([
        [0.013, 0],
        [0.013, 0.04],
        [0.021, 0.045],
        [0.021, 0.18],
        [0.017, 0.185],
        [0.008, 0.185],
      ]),
      darkSteelMat,
      [0, 0.026, -0.24]
    );

    // Open-Frame Micro Reflex Sight (HOLLOW window!)
    addPart(new THREE.BoxGeometry(0.036, 0.007, 0.054), darkSteelMat, [0, 0.078, -0.12]);
    addPart(new THREE.BoxGeometry(0.0038, 0.03, 0.036), darkSteelMat, [-0.0165, 0.095, -0.12]);
    addPart(new THREE.BoxGeometry(0.0038, 0.03, 0.036), darkSteelMat, [0.0165, 0.095, -0.12]);
    addPart(new THREE.BoxGeometry(0.0368, 0.0038, 0.036), darkSteelMat, [0, 0.11, -0.12]);
    addPart(new THREE.PlaneGeometry(0.029, 0.026), opticGlassMat, [0, 0.095, -0.115]);
    addPart(new THREE.CircleGeometry(0.0018, 12), reticleMat, [0, 0.095, -0.12]);

    muzzleAnchor.position.set(0, 0.026, -0.44);
    ejectAnchor.position.set(0.01, -0.055, 0.1);
    hipOffset = new THREE.Vector3(0.19, -0.18, -0.42);
    adsOffset = new THREE.Vector3(0, -0.095, -0.21);
  } else if (weaponId === 'shotgun') {
    // M870 Tactical Pump-Action Shotgun
    const shotRec = shapeFromPoints([
      [-0.12, -0.026],
      [0.13, -0.026],
      [0.13, 0.032],
      [-0.1, 0.034],
      [-0.125, 0.015],
    ]);
    addPart(extrudeProfile(shotRec, 0.05, 0.005, 0.005), skinMat, [0, 0, 0], [0, 0, 0], true);
    addPart(new THREE.BoxGeometry(0.053, 0.022, 0.068), brushedBoltMat, [0.005, 0.014, -0.02]);

    // Heavy Barrel + Underbarrel Tube Magazine
    addPart(
      latheForward([
        [0.014, 0],
        [0.014, 0.44],
        [0.017, 0.445],
        [0.017, 0.49],
        [0.011, 0.495],
      ]),
      darkSteelMat,
      [0, 0.018, -0.13]
    );
    addPart(
      latheForward([
        [0.013, 0],
        [0.013, 0.4],
        [0.015, 0.415],
        [0.008, 0.42],
      ]),
      darkSteelMat,
      [0, -0.014, -0.13]
    );
    addPart(new THREE.BoxGeometry(0.028, 0.05, 0.024), darkSteelMat, [0, 0.002, -0.48]);

    // Ribbed Pump Forend
    chargingHandle = new THREE.Group();
    const pumpBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.024, 0.14, 6, 12),
      polymerMat
    );
    pumpBody.rotation.x = Math.PI / 2;
    chargingHandle.add(pumpBody);
    for (let r = -0.055; r <= 0.055; r += 0.022) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.0245, 0.0025, 6, 12), darkSteelMat);
      rib.position.z = r;
      chargingHandle.add(rib);
    }
    chargingRestZ = -0.32;
    chargingHandle.position.set(0, -0.015, chargingRestZ);
    group.add(chargingHandle);
    chargingHandOffset = new THREE.Vector3(-0.022, -0.036, -0.31);

    // Angled Shotgun Stock + Grip
    const sgStock = shapeFromPoints([
      [-0.24, -0.11],
      [-0.02, -0.022],
      [0.0, 0.024],
      [-0.24, -0.024],
    ]);
    addPart(extrudeProfile(sgStock, 0.042, 0.006, 0.006), skinMat, [0, 0, 0.13], [0, 0, 0], true);
    addPart(new THREE.CapsuleGeometry(0.024, 0.06, 6, 10), polymerMat, [0, -0.068, 0.37], [0.05, 0, 0]);
    const sgGrip = shapeFromPoints([[-0.024, 0], [0.02, 0], [-0.005, -0.095], [-0.046, -0.09]]);
    addPart(extrudeProfile(sgGrip, 0.034, 0.005, 0.005), polymerMat, [0, -0.024, 0.1]);

    // Open Ghost Ring Rear Sight + Fiber Front Bead
    addPicatinnyRail(0.038, -0.07, 0.09, 0.024);
    addPart(new THREE.TorusGeometry(0.015, 0.0028, 8, 20), darkSteelMat, [0, 0.056, 0.06]);
    addPart(new THREE.BoxGeometry(0.006, 0.014, 0.014), darkSteelMat, [0, 0.038, -0.59]);
    addPart(new THREE.SphereGeometry(0.0032, 8, 8), reticleMat, [0, 0.049, -0.59]);

    // Shell Tube Caddy
    magMesh = new THREE.Group();
    for (let s = 0; s < 4; s++) {
      const shell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.009, 0.055, 10),
        new THREE.MeshStandardMaterial({ color: 0xb92222, roughness: 0.45, metalness: 0.2 })
      );
      const brass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0094, 0.0094, 0.014, 10),
        brushedBoltMat
      );
      brass.position.y = -0.025;
      shell.position.set(0, 0, -0.035 + s * 0.023);
      brass.position.set(0, -0.025, -0.035 + s * 0.023);
      magMesh.add(shell, brass);
    }
    magRestPos = new THREE.Vector3(-0.03, 0.006, 0.0);
    magMesh.position.copy(magRestPos);
    group.add(magMesh);

    muzzleAnchor.position.set(0, 0.018, -0.64);
    ejectAnchor.position.set(0.035, 0.016, -0.02);
    hipOffset = new THREE.Vector3(0.20, -0.19, -0.45);
    adsOffset = new THREE.Vector3(0, -0.056, -0.26);
  } else if (weaponId === 'awp') {
    // Sculpted Accuracy International AWM Precision Chassis
    const awpChassis = shapeFromPoints([
      [-0.14, -0.034],
      [0.24, -0.03],
      [0.25, 0.016],
      [-0.12, 0.018],
      [-0.15, -0.005],
    ]);
    addPart(extrudeProfile(awpChassis, 0.05, 0.006, 0.006), skinMat, [0, 0, -0.04], [0, 0, 0], true);

    // Cylindrical Steel Action + Fluted Bolt
    addPart(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 16), darkSteelMat, [0, 0.026, 0.0], [Math.PI / 2, 0, 0]);
    addPart(new THREE.BoxGeometry(0.02, 0.016, 0.088), brushedBoltMat, [0.017, 0.03, -0.01]);

    // Animated Bolt Handle + Oversized Tactical Knob
    chargingHandle = new THREE.Group();
    const boltShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.052, 10), brushedBoltMat);
    boltShaft.rotation.z = Math.PI / 2.6;
    const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 14), darkSteelMat);
    boltKnob.position.set(0.022, -0.012, 0.005);
    chargingHandle.add(boltShaft, boltKnob);
    chargingRestZ = 0.06;
    chargingHandle.position.set(0.032, 0.02, chargingRestZ);
    group.add(chargingHandle);
    chargingHandOffset = new THREE.Vector3(0.048, 0.025, 0.07);

    // Match-Grade Barrel + Multi-baffle Muzzle Brake
    addPart(
      latheForward([
        [0.02, 0],
        [0.019, 0.12],
        [0.016, 0.56],
        [0.024, 0.57],
        [0.024, 0.64],
        [0.011, 0.645],
      ]),
      darkSteelMat,
      [0, 0.024, -0.15]
    );
    // Folded Bipod
    addPart(new THREE.CapsuleGeometry(0.009, 0.16, 4, 8), darkSteelMat, [-0.026, -0.036, -0.34], [Math.PI / 2, 0, 0]);
    addPart(new THREE.CapsuleGeometry(0.009, 0.16, 4, 8), darkSteelMat, [0.026, -0.036, -0.34], [Math.PI / 2, 0, 0]);

    // Thumbhole Precision Stock + Cheek Rest
    const awpStock = shapeFromPoints([
      [-0.25, -0.072],
      [-0.02, -0.024],
      [0.0, 0.018],
      [-0.245, 0.016],
    ]);
    addPart(extrudeProfile(awpStock, 0.046, 0.006, 0.006), skinMat, [0, 0, 0.16], [0, 0, 0], true);
    addPart(new THREE.CapsuleGeometry(0.02, 0.09, 6, 10), polymerMat, [0, 0.028, 0.28], [Math.PI / 2, 0, 0]);
    addPart(new THREE.BoxGeometry(0.048, 0.105, 0.024), polymerMat, [0, -0.024, 0.415]);

    const awpGrip = shapeFromPoints([[-0.024, 0], [0.02, 0], [0.004, -0.102], [-0.038, -0.098]]);
    addPart(extrudeProfile(awpGrip, 0.034, 0.005, 0.005), polymerMat, [0, -0.022, 0.13]);

    // Box Sniper Magazine
    magMesh = new THREE.Group();
    const sMag = new THREE.Mesh(
      extrudeProfile(shapeFromPoints([[-0.038, 0.02], [0.038, 0.02], [0.036, -0.06], [-0.034, -0.066]]), 0.036, 0.003, 0.003),
      darkSteelMat
    );
    magMesh.add(sMag);
    magRestPos = new THREE.Vector3(0, -0.05, -0.065);
    magMesh.position.copy(magRestPos);
    group.add(magMesh);

    // Variable-Zoom Precision Sniper Scope + Rings
    addPicatinnyRail(0.056, -0.1, 0.08, 0.024);
    addPart(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 14), darkSteelMat, [0, 0.086, 0.05], [Math.PI / 2, 0, 0]);
    addPart(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 14), darkSteelMat, [0, 0.086, -0.07], [Math.PI / 2, 0, 0]);
    addPart(
      latheForward([
        [0.026, -0.14],
        [0.025, -0.095],
        [0.019, -0.075],
        [0.019, 0.11],
        [0.032, 0.17],
        [0.033, 0.24],
        [0.027, 0.24],
      ]),
      darkSteelMat,
      [0, 0.086, -0.01]
    );
    addPart(new THREE.CircleGeometry(0.023, 16), opticGlassMat, [0, 0.086, 0.131]);

    muzzleAnchor.position.set(0, 0.024, -0.8);
    ejectAnchor.position.set(0.035, 0.028, 0.0);
    hipOffset = new THREE.Vector3(0.21, -0.19, -0.43);
    adsOffset = new THREE.Vector3(0, -0.086, -0.18);
  } else if (weaponId === 'deagle') {
    // .50 AE Desert Eagle Hand Cannon
    const frameShape = shapeFromPoints([
      [-0.08, -0.015],
      [0.145, -0.015],
      [0.155, 0.012],
      [-0.055, 0.014],
      [-0.095, 0.002],
    ]);
    addPart(extrudeProfile(frameShape, 0.038, 0.0035, 0.0035), darkSteelMat, [0, 0, 0]);

    // Iconic Beveled Desert Eagle Slide + Open U-Notch Iron Sights (NO center occlusion!)
    chargingHandle = new THREE.Group();
    const slideShape = shapeFromPoints([
      [-0.068, 0],
      [0.15, 0],
      [0.155, 0.028],
      [0.025, 0.034],
      [-0.065, 0.032],
    ]);
    const slideMesh = new THREE.Mesh(
      extrudeProfile(slideShape, 0.036, 0.0035, 0.0035),
      skinMat
    );
    slideMesh.castShadow = true;
    skinTargets.push(slideMesh);
    const barrelFlute = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.09, 12), brushedBoltMat);
    barrelFlute.rotation.x = Math.PI / 2;
    barrelFlute.position.set(0, 0.02, -0.03);

    // Open U-Notch Rear Sight (Left & Right blades with tritium dots, clear center gap)
    const rearLeft = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.011, 0.014), darkSteelMat);
    rearLeft.position.set(-0.0085, 0.038, 0.054);
    const rearRight = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.011, 0.014), darkSteelMat);
    rearRight.position.set(0.0085, 0.038, 0.054);
    const rearDotL = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 8, 8), reticleMat);
    rearDotL.position.set(-0.0085, 0.039, 0.062);
    const rearDotR = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 8, 8), reticleMat);
    rearDotR.position.set(0.0085, 0.039, 0.062);

    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.011, 0.012), darkSteelMat);
    frontSight.position.set(0, 0.036, -0.14);
    const frontDot = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 8, 8), reticleMat);
    frontDot.position.set(0, 0.038, -0.133);
    chargingHandle.add(slideMesh, barrelFlute, rearLeft, rearRight, rearDotL, rearDotR, frontSight, frontDot);
    chargingRestZ = 0.0;
    chargingHandle.position.set(0, 0.014, 0);
    group.add(chargingHandle);
    chargingHandOffset = new THREE.Vector3(-0.028, 0.036, 0.025);

    // Ergonomic Contoured Rubber Grip
    const deGrip = shapeFromPoints([[-0.028, 0], [0.026, 0], [0.002, -0.115], [-0.048, -0.11]]);
    addPart(extrudeProfile(deGrip, 0.036, 0.005, 0.005), polymerMat, [0, -0.01, 0.038]);
    addPart(new THREE.TorusGeometry(0.022, 0.0038, 6, 12, Math.PI), darkSteelMat, [0, -0.016, -0.026], [Math.PI, Math.PI / 2, 0]);
    addPart(new THREE.CapsuleGeometry(0.003, 0.016, 4, 6), brushedBoltMat, [0, -0.02, -0.022], [0.35, 0, 0]);

    // Single-Stack .50 AE Magazine
    magMesh = new THREE.Group();
    const dMag = new THREE.Mesh(
      extrudeProfile(shapeFromPoints([[-0.022, 0.05], [0.022, 0.05], [0.012, -0.06], [-0.028, -0.06]]), 0.022, 0.0025, 0.0025),
      brushedBoltMat
    );
    const dMagFoot = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.014, 0.048), polymerMat);
    dMagFoot.position.set(0, -0.062, 0.008);
    magMesh.add(dMag, dMagFoot);
    magRestPos = new THREE.Vector3(0, -0.066, 0.058);
    magMesh.position.copy(magRestPos);
    group.add(magMesh);

    muzzleAnchor.position.set(0, 0.028, -0.17);
    ejectAnchor.position.set(0.024, 0.036, -0.02);
    hipOffset = new THREE.Vector3(0.17, -0.17, -0.42);
    adsOffset = new THREE.Vector3(0, -0.052, -0.29);
  } else {
    // Sculpted MP5 Submachine Gun
    const mp5Rec = shapeFromPoints([
      [-0.125, -0.022],
      [0.12, -0.022],
      [0.125, 0.03],
      [-0.11, 0.032],
      [-0.13, 0.012],
    ]);
    addPart(extrudeProfile(mp5Rec, 0.046, 0.005, 0.005), skinMat, [0, 0, -0.01], [0, 0, 0], true);
    addPart(new THREE.BoxGeometry(0.05, 0.018, 0.052), brushedBoltMat, [0.005, 0.012, -0.02]);

    // Upper Cocking Tube
    addPart(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 14), darkSteelMat, [0, 0.034, -0.11], [Math.PI / 2, 0, 0]);

    // Forward MP5 Slap Charging Handle
    chargingHandle = new THREE.Group();
    const mp5Knob = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.026, 4, 8), polymerMat);
    mp5Knob.rotation.z = Math.PI / 2;
    mp5Knob.position.set(-0.022, 0.004, 0);
    chargingHandle.add(mp5Knob);
    chargingRestZ = -0.2;
    chargingHandle.position.set(-0.012, 0.038, chargingRestZ);
    group.add(chargingHandle);
    chargingHandOffset = new THREE.Vector3(-0.04, 0.038, -0.18);

    // Tapered Tropical Polymer Handguard
    const mp5Hg = shapeFromPoints([[-0.08, -0.022], [0.08, -0.026], [0.08, 0.02], [-0.08, 0.024]]);
    addPart(extrudeProfile(mp5Hg, 0.048, 0.006, 0.006), polymerMat, [0, 0.002, -0.19]);

    // Lathe Suppressor + low front ring sight
    addPart(
      latheForward([
        [0.016, 0],
        [0.021, 0.012],
        [0.021, 0.175],
        [0.016, 0.185],
        [0.008, 0.185],
      ]),
      darkSteelMat,
      [0, 0.008, -0.26]
    );
    addPart(new THREE.TorusGeometry(0.011, 0.0026, 8, 16), darkSteelMat, [0, 0.048, -0.23]);

    // Sculpted Navy Pistol Grip
    const mp5Grip = shapeFromPoints([[-0.022, 0], [0.02, 0], [0.002, -0.098], [-0.038, -0.094]]);
    addPart(extrudeProfile(mp5Grip, 0.034, 0.005, 0.005), polymerMat, [0, -0.02, 0.068]);

    // Retractable Steel Stock Rails + Buttpad
    addPart(new THREE.BoxGeometry(0.007, 0.011, 0.18), darkSteelMat, [-0.023, 0.006, 0.18]);
    addPart(new THREE.BoxGeometry(0.007, 0.011, 0.18), darkSteelMat, [0.023, 0.006, 0.18]);
    addPart(
      extrudeProfile(shapeFromPoints([[-0.012, -0.048], [0.012, -0.042], [0.012, 0.044], [-0.012, 0.048]]), 0.042, 0.004, 0.004),
      skinMat,
      [0, -0.01, 0.27],
      [0, 0, 0],
      true
    );

    // Classic Curved MP5 Magazine
    magMesh = new THREE.Group();
    const mp5MagShape = shapeFromPoints([
      [-0.02, 0.045],
      [0.02, 0.045],
      [0.03, -0.045],
      [0.055, -0.14],
      [0.014, -0.148],
      [-0.01, -0.045],
    ]);
    const mp5MagMesh = new THREE.Mesh(extrudeProfile(mp5MagShape, 0.024, 0.003, 0.003), skinMat);
    skinTargets.push(mp5MagMesh);
    magMesh.add(mp5MagMesh);
    magRestPos = new THREE.Vector3(0, -0.045, -0.072);
    magMesh.position.copy(magRestPos);
    group.add(magMesh);

    // Hollow Open-Ended Micro Tube Red-Dot Sight (NO endcaps blocking view!)
    addPicatinnyRail(0.054, -0.03, 0.04, 0.022);
    const hollowTubeMat = darkSteelMat.clone();
    hollowTubeMat.side = THREE.DoubleSide;
    addPart(new THREE.CylinderGeometry(0.0185, 0.0185, 0.052, 18, 1, true), hollowTubeMat, [0, 0.074, 0.0], [Math.PI / 2, 0, 0]);
    addPart(new THREE.TorusGeometry(0.0185, 0.0022, 8, 20), darkSteelMat, [0, 0.074, 0.026]);
    addPart(new THREE.TorusGeometry(0.0185, 0.0022, 8, 20), darkSteelMat, [0, 0.074, -0.026]);
    addPart(new THREE.CircleGeometry(0.0165, 18), opticGlassMat, [0, 0.074, 0.0]);
    addPart(new THREE.CircleGeometry(0.0018, 12), reticleMat, [0, 0.074, -0.002]);

    muzzleAnchor.position.set(0, 0.008, -0.45);
    ejectAnchor.position.set(0.03, 0.016, -0.02);
    hipOffset = new THREE.Vector3(0.195, -0.18, -0.43);
    adsOffset = new THREE.Vector3(0, -0.074, -0.21);
  }

  group.add(muzzleAnchor, ejectAnchor);

  let leftHand: THREE.Object3D = new THREE.Group();
  let rightHand: THREE.Object3D = new THREE.Group();
  const leftHandRestPos = new THREE.Vector3(
    weaponId === 'deagle' ? -0.018 : -0.022,
    weaponId === 'deagle'
      ? -0.068
      : weaponId === 'awp'
        ? -0.034
        : weaponId === 'shotgun'
          ? -0.036
          : weaponId === 'p90'
            ? -0.046
            : -0.036,
    weaponId === 'deagle'
      ? 0.036
      : weaponId === 'awp'
        ? -0.21
        : weaponId === 'shotgun'
          ? -0.31
          : weaponId === 'mp5'
            ? -0.17
            : weaponId === 'p90'
              ? -0.17
              : -0.22
  );

  if (includeArms) {
    const rightGripPos = new THREE.Vector3(
      0.01,
      weaponId === 'deagle' ? -0.054 : -0.058,
      weaponId === 'awp'
        ? 0.13
        : weaponId === 'mp5'
          ? 0.068
          : weaponId === 'deagle'
            ? 0.042
            : weaponId === 'p90'
              ? 0.015
              : weaponId === 'shotgun'
                ? 0.1
                : 0.088
    );
    const arms = buildFirstPersonArms(textures, leftHandRestPos, rightGripPos, 'gun');
    leftHand = arms.leftHand;
    rightHand = arms.rightHand;
    group.add(arms.armsGroup);
  }

  return {
    group,
    muzzleAnchor,
    ejectAnchor,
    magMesh,
    magRestPos,
    chargingHandle,
    chargingRestZ,
    chargingHandOffset,
    leftHand,
    leftHandRestPos,
    rightHand,
    skinTargets,
    adsOffset,
    hipOffset,
    animate: animateFn,
  };
}

/**
 * Builds high-detail 3D Melee Weapons (Combat Knife, Heavy Wrench, Samurai Katana)
 * complete with visible, realistic tactical hands & forearms gripping them.
 */
export function buildMeleeModel(
  meleeId: MeleeId,
  skinId: SkinId,
  textures: TextureBundle,
  includeArms = false
): BuiltWeapon {
  const group = new THREE.Group();
  const skinMat = createSkinMaterial(skinId, textures);
  const skinTargets: THREE.Mesh[] = [];

  const steelMat = new THREE.MeshStandardMaterial({
    map: textures.gunMetalMap,
    bumpMap: textures.gunMetalBump,
    bumpScale: 0.0025,
    roughnessMap: textures.gunMetalRoughness,
    color: 0xbac4d0,
    metalness: 0.94,
    roughness: 0.18,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    map: textures.gunMetalMap,
    bumpMap: textures.gunMetalBump,
    bumpScale: 0.0035,
    roughnessMap: textures.gunMetalRoughness,
    color: 0x353c46,
    metalness: 0.88,
    roughness: 0.34,
  });

  const polymerMat = new THREE.MeshStandardMaterial({
    map: textures.polymerGripMap,
    bumpMap: textures.polymerBump,
    bumpScale: 0.0045,
    color: 0x1d2128,
    metalness: 0.1,
    roughness: 0.84,
  });

  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9a841,
    metalness: 0.92,
    roughness: 0.24,
    clearcoat: 0.4,
  });

  const weaponGroup = new THREE.Group();
  group.add(weaponGroup);

  const addPart = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    isSkinTarget = false
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    weaponGroup.add(mesh);
    if (isSkinTarget) skinTargets.push(mesh);
    return mesh;
  };

  let rightGripPos = new THREE.Vector3(0.0, -0.02, 0.02);
  let leftHandRestPos = new THREE.Vector3(-0.24, -0.05, -0.14);
  let hipOffset = new THREE.Vector3(0.18, -0.18, -0.44);

  if (meleeId === 'knife') {
    // Sculpted Combat Tanto / Bowie Knife oriented forward & upward
    const handleShape = shapeFromPoints([
      [-0.072, -0.014],
      [0.052, -0.014],
      [0.054, 0.014],
      [-0.068, 0.015],
    ]);
    addPart(extrudeProfile(handleShape, 0.022, 0.004, 0.004), polymerMat, [0, 0, 0]);
    for (let r = -0.04; r <= 0.036; r += 0.019) {
      addPart(new THREE.TorusGeometry(0.015, 0.0022, 6, 12), darkSteelMat, [0, 0, r]);
    }
    // Pommel striker cap
    addPart(new THREE.CylinderGeometry(0.014, 0.011, 0.018, 12), darkSteelMat, [0, 0, 0.078], [Math.PI / 2, 0, 0]);
    // Protective Crossguard
    addPart(new THREE.BoxGeometry(0.018, 0.062, 0.014), darkSteelMat, [0, 0.005, -0.058]);

    // Sharp Beveled Combat Blade + Fuller Groove
    const bladeShape = shapeFromPoints([
      [0.0, -0.013],
      [0.19, -0.013],
      [0.245, 0.004],
      [0.21, 0.022],
      [0.0, 0.019],
    ]);
    addPart(extrudeProfile(bladeShape, 0.007, 0.0025, 0.0025), steelMat, [0, 0.004, -0.065]);
    addPart(new THREE.BoxGeometry(0.0085, 0.008, 0.145), skinMat, [0, 0.011, -0.145], [0, 0, 0], true);

    weaponGroup.position.set(0.02, -0.01, -0.03);
    weaponGroup.rotation.set(0.68, 0.18, -0.22);

    rightGripPos = new THREE.Vector3(0.018, -0.032, 0.01);
    leftHandRestPos = new THREE.Vector3(-0.26, -0.055, -0.12);
    hipOffset = new THREE.Vector3(0.18, -0.16, -0.45);
  } else if (meleeId === 'wrench') {
    // Heavy Forged Steel Pipe / Engineer Wrench
    const shaftShape = shapeFromPoints([
      [-0.17, -0.015],
      [0.14, -0.016],
      [0.145, 0.016],
      [-0.17, 0.015],
    ]);
    addPart(extrudeProfile(shaftShape, 0.022, 0.003, 0.003), skinMat, [0, 0, 0], [0, 0, 0], true);
    // Forged I-beam recessed groove + Knurled rubber handle sleeve
    addPart(new THREE.BoxGeometry(0.025, 0.013, 0.16), darkSteelMat, [0, 0, -0.02]);
    addPart(new THREE.CapsuleGeometry(0.018, 0.145, 6, 12), polymerMat, [0, 0, 0.085], [Math.PI / 2, 0, 0]);
    // Open box-end ring pommel
    addPart(new THREE.TorusGeometry(0.021, 0.006, 8, 16), steelMat, [0, 0, 0.185], [0, Math.PI / 2, 0]);

    // Heavy Adjustable Serrated Jaw Head
    const fixedJaw = shapeFromPoints([
      [0.0, -0.024],
      [0.095, -0.024],
      [0.105, 0.038],
      [0.035, 0.068],
      [-0.01, 0.044],
    ]);
    addPart(extrudeProfile(fixedJaw, 0.03, 0.004, 0.004), steelMat, [0, 0.012, -0.145]);

    const hookJaw = shapeFromPoints([
      [0.0, -0.006],
      [0.068, -0.018],
      [0.072, 0.012],
      [0.012, 0.022],
    ]);
    addPart(extrudeProfile(hookJaw, 0.024, 0.003, 0.003), darkSteelMat, [0, 0.056, -0.175]);
    // Knurled adjustment worm gear wheel
    addPart(new THREE.CylinderGeometry(0.014, 0.014, 0.034, 14), brassMat, [0, 0.01, -0.168], [Math.PI / 2, 0, 0]);

    weaponGroup.position.set(0.025, -0.01, -0.04);
    weaponGroup.rotation.set(0.88, 0.16, -0.28);

    rightGripPos = new THREE.Vector3(0.03, -0.042, 0.025);
    leftHandRestPos = new THREE.Vector3(-0.24, -0.065, -0.13);
    hipOffset = new THREE.Vector3(0.20, -0.165, -0.46);
  } else {
    // Masterwork Curved Samurai Katana
    // Diamond-wrapped Tsuka Handle + Kashira Cap
    addPart(new THREE.CapsuleGeometry(0.0155, 0.22, 6, 12), polymerMat, [0, 0, 0.04], [Math.PI / 2, 0, 0]);
    for (let w = -0.055; w <= 0.13; w += 0.024) {
      addPart(new THREE.TorusGeometry(0.0162, 0.0026, 6, 12), skinMat, [0, 0, w], [0, 0, 0], true);
    }
    addPart(new THREE.CylinderGeometry(0.016, 0.014, 0.018, 12), brassMat, [0, 0, 0.165], [Math.PI / 2, 0, 0]);

    // Ornate Slotted Tsuba Guard & Brass Habaki Collar
    addPart(new THREE.CylinderGeometry(0.044, 0.044, 0.008, 16), brassMat, [0, 0, -0.082], [Math.PI / 2, 0, 0]);
    addPart(new THREE.BoxGeometry(0.016, 0.028, 0.024), brassMat, [0, 0.002, -0.098]);

    // Sweeping Curved Nagasa Blade + Kissaki Tip
    const katanaBlade = shapeFromPoints([
      [0.0, -0.011],
      [0.24, -0.006],
      [0.52, 0.012],
      [0.64, 0.03],
      [0.68, 0.052],
      [0.63, 0.054],
      [0.48, 0.036],
      [0.22, 0.019],
      [0.0, 0.016],
    ]);
    addPart(extrudeProfile(katanaBlade, 0.0065, 0.002, 0.002), steelMat, [0, 0.002, -0.11]);
    // Dark spine (Mune) accent
    const muneSpine = shapeFromPoints([
      [0.0, 0.012],
      [0.22, 0.015],
      [0.48, 0.032],
      [0.63, 0.05],
      [0.63, 0.055],
      [0.48, 0.037],
      [0.22, 0.02],
      [0.0, 0.017],
    ]);
    addPart(extrudeProfile(muneSpine, 0.0075, 0.001, 0.001), skinMat, [0, 0.002, -0.11], [0, 0, 0], true);

    weaponGroup.position.set(0.015, -0.025, -0.04);
    weaponGroup.rotation.set(0.74, 0.22, -0.32);

    rightGripPos = new THREE.Vector3(0.02, -0.04, 0.01);
    leftHandRestPos = new THREE.Vector3(-0.045, -0.115, 0.09);
    hipOffset = new THREE.Vector3(0.18, -0.16, -0.46);
  }

  let leftHand: THREE.Object3D = new THREE.Group();
  let rightHand: THREE.Object3D = new THREE.Group();
  if (includeArms) {
    const arms = buildFirstPersonArms(textures, leftHandRestPos, rightGripPos, meleeId);
    leftHand = arms.leftHand;
    rightHand = arms.rightHand;
    group.add(arms.armsGroup);
  }

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0, -0.35);
  const ejectAnchor = new THREE.Object3D();
  const magMesh = new THREE.Group();
  const chargingHandle = new THREE.Group();
  group.add(muzzleAnchor, ejectAnchor, magMesh, chargingHandle);

  return {
    group,
    muzzleAnchor,
    ejectAnchor,
    magMesh,
    magRestPos: new THREE.Vector3(),
    chargingHandle,
    chargingRestZ: 0,
    chargingHandOffset: new THREE.Vector3(),
    leftHand,
    leftHandRestPos,
    rightHand,
    skinTargets,
    adsOffset: hipOffset.clone(),
    hipOffset,
  };
}

function buildFirstPersonArms(
  textures: TextureBundle,
  leftHandRestPos: THREE.Vector3,
  rightGripPos: THREE.Vector3,
  poseMode: 'gun' | MeleeId | 'medkit'
): { armsGroup: THREE.Group; leftHand: THREE.Group; rightHand: THREE.Group } {
  const armsGroup = new THREE.Group();

  const sleeveMat = new THREE.MeshStandardMaterial({
    map: textures.sleeveFabricMap,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.06,
  });

  const gloveMat = new THREE.MeshStandardMaterial({
    map: textures.tacticalGloveMap,
    bumpMap: textures.tacticalGloveBump,
    bumpScale: 0.004,
    color: 0xd8dee6,
    roughness: 0.66,
    metalness: 0.18,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    map: textures.skinFleshMap,
    bumpMap: textures.skinFleshBump,
    bumpScale: 0.0025,
    color: 0xf7ded0,
    roughness: 0.56,
    metalness: 0.04,
  });

  const nailMat = new THREE.MeshStandardMaterial({
    color: 0xebd0c2,
    roughness: 0.28,
    metalness: 0.06,
  });

  const knuckleMat = new THREE.MeshStandardMaterial({
    map: textures.polymerGripMap,
    bumpMap: textures.polymerBump,
    bumpScale: 0.003,
    color: 0x3b424c,
    roughness: 0.42,
    metalness: 0.45,
  });

  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.72,
    metalness: 0.2,
  });

  const watchDialMat = new THREE.MeshStandardMaterial({
    map: textures.watchDialMap,
    emissiveMap: textures.watchDialMap,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.3,
  });

  // Helper to create an articulated tactical fingerless digit (gloved base + human skin joints + nail)
  const buildFinger = (
    radius: number,
    baseLen: number,
    tipLen: number,
    curlAngle: number
  ): THREE.Group => {
    const fg = new THREE.Group();
    const prox = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius * 1.08, baseLen, 4, 8),
      gloveMat
    );
    prox.position.set(0, -baseLen * 0.5, 0);

    const midJoint = new THREE.Group();
    midJoint.position.set(0, -baseLen, 0);
    midJoint.rotation.z = curlAngle;

    const skinSeg = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius * 0.96, tipLen, 4, 8),
      skinMat
    );
    skinSeg.position.set(0, -tipLen * 0.52, 0);

    const nail = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 1.05, tipLen * 0.42, radius * 0.55),
      nailMat
    );
    nail.position.set(radius * 0.55, -tipLen * 0.85, 0);

    midJoint.add(skinSeg, nail);
    fg.add(prox, midJoint);
    return fg;
  };

  // ================= RIGHT HAND + FOREARM (Visible Trigger / Dominant Grip) =================
  const rightHand = new THREE.Group();
  rightHand.position.copy(rightGripPos);

  const rPalm = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.042, 6, 12), gloveMat);
  rPalm.rotation.x = 1.08;

  const rSkinBack = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.046), gloveMat);
  rSkinBack.position.set(0.012, 0.01, -0.008);

  const rKnuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.042, 4, 10), knuckleMat);
  rKnuckle.rotation.z = Math.PI / 2;
  rKnuckle.position.set(0.004, 0.023, -0.018);

  // Articulated exposed index finger on trigger/guard + 3 wrapped skin fingers
  const rIndexFinger = buildFinger(0.0068, 0.018, 0.022, 0.42);
  rIndexFinger.position.set(0.017, 0.02, -0.032);
  rIndexFinger.rotation.set(Math.PI / 2, 0, -0.18);
  rightHand.add(rIndexFinger);

  for (let f = 0; f < 3; f++) {
    const finger = buildFinger(0.0068, 0.015, 0.02, 0.82);
    finger.position.set(0.002, 0.006 - f * 0.0145, -0.026);
    finger.rotation.set(0, 0, Math.PI / 2.2);
    rightHand.add(finger);
  }

  // Realistic human thumb wrapping upper receiver / melee bolster
  const rThumbBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.022, 4, 8), gloveMat);
  rThumbBase.position.set(-0.022, 0.02, -0.004);
  rThumbBase.rotation.set(Math.PI / 2.3, 0, -0.25);
  const rThumbTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.018, 4, 8), skinMat);
  rThumbTip.position.set(-0.024, 0.026, -0.024);
  rThumbTip.rotation.set(Math.PI / 2.0, 0, -0.15);

  // Exposed human wrist skin gap + Velcro strap + Tactical Sleeve Forearm
  const rWristSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.026, 12), skinMat);
  rWristSkin.position.set(0.022, -0.012, 0.038);
  rWristSkin.rotation.set(1.36, 0, -0.32);

  const rWristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.044, 12), cuffMat);
  rWristCuff.position.set(0.034, -0.018, 0.062);
  rWristCuff.rotation.set(1.36, 0, -0.34);

  const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.056, 0.36, 14), sleeveMat);
  rForearm.position.set(0.095, -0.058, 0.21);
  rForearm.rotation.set(1.34, 0, -0.36);

  rightHand.add(rPalm, rSkinBack, rKnuckle, rThumbBase, rThumbTip, rWristSkin, rWristCuff, rForearm);

  // ================= LEFT HAND + FOREARM + TACTICAL WATCH =================
  const leftHand = new THREE.Group();
  leftHand.position.copy(leftHandRestPos);

  const lPalm = new THREE.Mesh(new THREE.CapsuleGeometry(0.027, 0.042, 6, 12), gloveMat);
  lPalm.rotation.x = Math.PI / 2;

  // 4 Articulated fingers wrapping cleanly around foregrip / handguard / katana tsuka
  for (let f = 0; f < 4; f++) {
    const lf = buildFinger(0.0068, 0.016, 0.021, -0.88);
    lf.position.set(0.022, 0.015, -0.024 + f * 0.015);
    lf.rotation.set(0, 0, -0.58);
    leftHand.add(lf);
  }

  // Exposed skin thumb resting prominently along top/left rail
  const lThumbBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.022, 4, 8), gloveMat);
  lThumbBase.position.set(-0.018, 0.024, -0.002);
  lThumbBase.rotation.set(Math.PI / 2.2, 0, 0.26);
  const lThumbTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.02, 4, 8), skinMat);
  lThumbTip.position.set(-0.021, 0.031, -0.024);
  lThumbTip.rotation.set(Math.PI / 2.1, 0, 0.18);
  const lThumbNail = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.009), nailMat);
  lThumbNail.position.set(-0.021, 0.037, -0.032);

  const lKnuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.042, 4, 10), knuckleMat);
  lKnuckle.rotation.x = Math.PI / 2;
  lKnuckle.position.set(-0.022, 0.008, 0);

  // Exposed wrist + glowing tactical watch + forearm angled inward so it's clearly visible!
  const lWristSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.028, 12), skinMat);
  lWristSkin.position.set(-0.036, -0.018, 0.042);
  lWristSkin.rotation.set(1.26, 0, 0.62);

  // 3D Tactical Watch on left wrist
  const watchGroup = new THREE.Group();
  const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.016, 14), cuffMat);
  const watchBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.008, 16), knuckleMat);
  watchBezel.position.set(-0.015, 0.0, 0.022);
  watchBezel.rotation.set(Math.PI / 2, 0, -0.5);
  const watchFace = new THREE.Mesh(new THREE.CircleGeometry(0.014, 16), watchDialMat);
  watchFace.position.set(-0.019, 0.003, 0.026);
  watchFace.rotation.set(-0.1, -0.55, 0);
  watchGroup.add(watchBand, watchBezel, watchFace);
  watchGroup.position.set(-0.038, -0.016, 0.045);
  watchGroup.rotation.set(1.26, 0, 0.62);

  const lWristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.042, 12), cuffMat);
  lWristCuff.position.set(-0.052, -0.028, 0.068);
  lWristCuff.rotation.set(1.26, 0, 0.64);

  const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.055, 0.42, 14), sleeveMat);
  if (poseMode === 'knife' || poseMode === 'wrench') {
    lForearm.position.set(-0.095, -0.095, 0.19);
    lForearm.rotation.set(1.18, 0, 0.44);
    leftHand.rotation.set(-0.32, 0.35, -0.25);
  } else {
    lForearm.position.set(-0.145, -0.088, 0.21);
    lForearm.rotation.set(1.24, 0, 0.66);
  }

  leftHand.add(
    lPalm,
    lThumbBase,
    lThumbTip,
    lThumbNail,
    lKnuckle,
    lWristSkin,
    watchGroup,
    lWristCuff,
    lForearm
  );
  armsGroup.add(rightHand, leftHand);

  return { armsGroup, leftHand, rightHand };
}

/**
 * Builds a realistic 3D Tactical First-Aid Medkit held in both first-person hands.
 */
export function buildMedkitModel(
  textures: TextureBundle,
  includeArms = true
): BuiltWeapon {
  const group = new THREE.Group();

  const caseMat = new THREE.MeshPhysicalMaterial({
    map: textures.polymerGripMap,
    bumpMap: textures.polymerBump,
    bumpScale: 0.0025,
    color: 0xf1f5f9,
    roughness: 0.34,
    metalness: 0.12,
    clearcoat: 0.45,
  });

  const redCrossMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: new THREE.Color(0x7f1d1d),
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.15,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    map: textures.gunMetalMap,
    color: 0x1e293b,
    roughness: 0.48,
    metalness: 0.72,
  });

  const bioGlowMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: new THREE.Color(0x16a34a),
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.2,
  });

  const kitGroup = new THREE.Group();
  kitGroup.rotation.set(-0.42, 0.08, 0.06);

  // Main rounded medical case body
  const body = new THREE.Mesh(
    extrudeProfile(
      shapeFromPoints([
        [-0.075, -0.048],
        [0.075, -0.048],
        [0.082, 0.036],
        [0.068, 0.052],
        [-0.068, 0.052],
        [-0.082, 0.036],
      ]),
      0.21,
      0.006,
      0.006
    ),
    caseMat
  );
  body.rotation.y = Math.PI / 2;
  body.castShadow = true;
  kitGroup.add(body);

  // Rubber bumper corner seam & metal latches
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.216, 0.014, 0.168), darkTrimMat);
  kitGroup.add(seam);

  const latchL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.036, 0.016), darkTrimMat);
  latchL.position.set(-0.06, 0.004, 0.082);
  const latchR = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.036, 0.016), darkTrimMat);
  latchR.position.set(0.06, 0.004, 0.082);
  kitGroup.add(latchL, latchR);

  // Carry handle on top edge
  const handleBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.075, 4, 8), darkTrimMat);
  handleBar.rotation.z = Math.PI / 2;
  handleBar.position.set(0, 0.02, -0.095);
  kitGroup.add(handleBar);

  // Prominent Red Cross emblem on lid
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.076), redCrossMat);
  crossV.position.set(0, 0.056, 0);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.008, 0.026), redCrossMat);
  crossH.position.set(0, 0.056, 0);
  kitGroup.add(crossV, crossH);

  // Glowing green bio-charge strip
  const bioBar = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.008, 0.01), bioGlowMat);
  bioBar.position.set(0, 0.054, 0.055);
  kitGroup.add(bioBar);

  // Tactical auto-injector vial clipped to side
  const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.095, 10), bioGlowMat);
  vial.rotation.z = Math.PI / 2;
  vial.position.set(0, 0.044, -0.048);
  kitGroup.add(vial);

  group.add(kitGroup);

  const leftHandRestPos = new THREE.Vector3(-0.115, -0.025, 0.02);
  const rightGripPos = new THREE.Vector3(0.115, -0.025, 0.02);

  let leftHand: THREE.Object3D = new THREE.Group();
  let rightHand: THREE.Object3D = new THREE.Group();
  if (includeArms) {
    const arms = buildFirstPersonArms(textures, leftHandRestPos, rightGripPos, 'medkit');
    leftHand = arms.leftHand;
    rightHand = arms.rightHand;
    leftHand.rotation.set(0.2, -0.25, -0.35);
    rightHand.rotation.set(0.2, 0.25, 0.35);
    group.add(arms.armsGroup);
  }

  const muzzleAnchor = new THREE.Object3D();
  const ejectAnchor = new THREE.Object3D();
  const magMesh = new THREE.Group();
  const chargingHandle = new THREE.Group();
  group.add(muzzleAnchor, ejectAnchor, magMesh, chargingHandle);

  const hipOffset = new THREE.Vector3(0.0, -0.21, -0.44);
  return {
    group,
    muzzleAnchor,
    ejectAnchor,
    magMesh,
    magRestPos: new THREE.Vector3(),
    chargingHandle,
    chargingRestZ: 0,
    chargingHandOffset: new THREE.Vector3(),
    leftHand,
    leftHandRestPos,
    rightHand,
    skinTargets: [],
    adsOffset: hipOffset.clone(),
    hipOffset,
  };
}
