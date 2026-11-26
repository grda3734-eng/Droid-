import * as THREE from 'three';
import { Team } from '../types';
import { TextureBundle } from './ProceduralTextures';

export interface BotRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shadowDisc: THREE.Mesh;
  rifleGroup: THREE.Group;
  meleeGroup: THREE.Group;
  setWeaponMode: (mode: 'rifle' | 'melee') => void;
  muzzleFlash: THREE.Mesh;
  muzzleAnchor: THREE.Object3D;
  healthSprite: THREE.Sprite;
  healthCanvas: HTMLCanvasElement;
  healthCtx: CanvasRenderingContext2D;
  healthTexture: THREE.CanvasTexture;
  hitboxes: THREE.Mesh[];
  dispose: () => void;
}

export function buildSoldierRig(
  botId: string,
  name: string,
  team: Team,
  textures: TextureBundle
): BotRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const isBlue = team === 'blue';
  const armorColor = isBlue ? 0x1d4f8c : team === 'red' ? 0x8c1e24 : 0x6e3a8c;
  const clothColor = isBlue ? 0x202c3d : team === 'red' ? 0x2b2022 : 0x282430;
  const visorColor = isBlue ? 0x00d9ff : team === 'red' ? 0xff4b2b : 0xffaa00;

  const clothMat = new THREE.MeshStandardMaterial({
    color: clothColor,
    roughness: 0.84,
    metalness: 0.08,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: armorColor,
    roughness: 0.42,
    metalness: 0.45,
  });
  const gearMat = new THREE.MeshStandardMaterial({
    color: 0x17191c,
    roughness: 0.65,
    metalness: 0.3,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e2,
    roughness: 0.22,
    metalness: 0.92,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorColor,
    emissive: visorColor,
    emissiveIntensity: 0.85,
    roughness: 0.15,
    metalness: 0.7,
  });

  const hitboxes: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // Contact shadow disc at ground level (y = 0.02)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.15, 1.15)), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  // Legs with articulated knee joints (hip at y = 0.88, knee at local y = -0.42)
  const buildLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.13, 0.88, 0);

    const thigh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.42, 0.2)), clothMat);
    thigh.position.y = -0.21;

    const shinGroup = new THREE.Group();
    shinGroup.position.set(0, -0.42, 0);

    const kneePad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.12, 0.22)), gearMat);
    kneePad.position.set(0, -0.02, 0.015);
    const shin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.34, 0.18)), clothMat);
    shin.position.y = -0.2;
    const boot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.14, 0.26)), gearMat);
    boot.position.set(0, -0.39, 0.03);

    [thigh, kneePad, shin, boot].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData = { botId, part: 'body' };
      hitboxes.push(m);
    });
    leg.add(thigh, shinGroup);
    shinGroup.add(kneePad, shin, boot);
    return { leg, shinGroup };
  };

  const leftLegBuild = buildLeg(-1);
  const rightLegBuild = buildLeg(1);
  const leftLeg = leftLegBuild.leg;
  const rightLeg = rightLegBuild.leg;
  const leftShin = leftLegBuild.shinGroup;
  const rightShin = rightLegBuild.shinGroup;
  bodyGroup.add(leftLeg, rightLeg);

  // Pelvis & Tactical Belt
  const pelvis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.16, 0.25)), gearMat);
  pelvis.position.set(0, 0.92, 0);
  pelvis.castShadow = true;
  pelvis.userData = { botId, part: 'body' };
  hitboxes.push(pelvis);
  bodyGroup.add(pelvis);

  // Upper Body pivoted at waist (y = 0.98) for stride twist & forward run lean
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.98, 0);
  bodyGroup.add(upperBody);

  // Armored Torso + Plate Carrier + Mag Pouches (positions relative to waist y=0.98)
  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.54, 0.28)), clothMat);
  torso.position.set(0, 0.26, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torso.userData = { botId, part: 'body' };
  hitboxes.push(torso);

  const vest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.51, 0.42, 0.32)), armorMat);
  vest.position.set(0, 0.27, 0);
  vest.castShadow = true;
  vest.userData = { botId, part: 'body' };
  hitboxes.push(vest);

  const pouches = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.14, 0.06)), gearMat);
  pouches.position.set(0, 0.16, 0.17);
  pouches.userData = { botId, part: 'body' };
  hitboxes.push(pouches);

  const backpack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.14)), gearMat);
  backpack.position.set(0, 0.29, -0.19);
  backpack.userData = { botId, part: 'body' };
  hitboxes.push(backpack);
  upperBody.add(torso, vest, pouches, backpack);

  // Head & Tactical Helmet + Glowing Visor
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0);
  const skull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.25, 0.25)), gearMat);
  skull.castShadow = true;
  skull.userData = { botId, part: 'head' };
  hitboxes.push(skull);

  const helmet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.165, 14, 12)), armorMat);
  helmet.position.set(0, 0.05, -0.01);
  helmet.scale.set(1.0, 0.9, 1.08);
  helmet.castShadow = true;
  helmet.userData = { botId, part: 'head' };
  hitboxes.push(helmet);

  const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.21, 0.075, 0.06)), visorMat);
  visor.position.set(0, 0.015, 0.12);
  visor.userData = { botId, part: 'head' };
  hitboxes.push(visor);

  headGroup.add(skull, helmet, visor);
  upperBody.add(headGroup);

  // Arms + Rifle / Melee
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 0.46, 0);
  const lPauldron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.18)), armorMat);
  const lArmMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.44, 0.13)), clothMat);
  lArmMesh.position.set(0.05, -0.16, 0.18);
  lArmMesh.rotation.x = -0.95;
  leftArm.add(lPauldron, lArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 0.46, 0);
  const rPauldron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.18)), armorMat);
  const rArmMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.44, 0.13)), clothMat);
  rArmMesh.position.set(-0.04, -0.16, 0.16);
  rArmMesh.rotation.x = -1.05;

  // Bot Rifle Group attached to right arm
  const rifleGroup = new THREE.Group();
  const rifleBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.08, 0.56)), gearMat);
  rifleBody.position.set(-0.08, -0.16, 0.36);
  const rifleBarrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 8)),
    gearMat
  );
  rifleBarrel.rotation.x = Math.PI / 2;
  rifleBarrel.position.set(-0.08, -0.15, 0.72);
  const rifleMag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.14, 0.06)), armorMat);
  rifleMag.position.set(-0.08, -0.24, 0.4);
  rifleGroup.add(rifleBody, rifleBarrel, rifleMag);

  // Bot Melee Blade Group attached to right arm
  const meleeGroup = new THREE.Group();
  meleeGroup.position.set(-0.06, -0.18, 0.34);
  const meleeGrip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 0.16, 8)), gearMat);
  meleeGrip.rotation.x = Math.PI / 2.6;
  const meleeGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.024, 0.03)), armorMat);
  meleeGuard.position.set(0, 0.055, 0.045);
  const meleeBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.42, 0.055)), bladeMat);
  meleeBlade.position.set(0, 0.24, 0.14);
  meleeBlade.rotation.x = 0.46;
  meleeGroup.add(meleeGrip, meleeGuard, meleeBlade);
  meleeGroup.visible = false;

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(-0.08, -0.15, 0.9);

  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffc649,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const muzzleFlash = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), flashMat);
  muzzleFlash.position.copy(muzzleAnchor.position);
  muzzleFlash.visible = false;

  rightArm.add(rPauldron, rArmMesh, rifleGroup, meleeGroup, muzzleAnchor, muzzleFlash);
  upperBody.add(leftArm, rightArm);

  // Floating Health + Name Sprite
  const healthCanvas = document.createElement('canvas');
  healthCanvas.width = 256;
  healthCanvas.height = 64;
  const healthCtx = healthCanvas.getContext('2d')!;
  const healthTexture = new THREE.CanvasTexture(healthCanvas);
  healthTexture.colorSpace = THREE.SRGBColorSpace;
  const spriteMat = new THREE.SpriteMaterial({
    map: healthTexture,
    transparent: true,
    depthTest: true,
  });
  const healthSprite = new THREE.Sprite(spriteMat);
  healthSprite.position.set(0, 2.02, 0);
  healthSprite.scale.set(0.95, 0.22, 1);
  root.add(healthSprite);

  drawBotBadge(healthCtx, healthTexture, name, 100, team);

  const setWeaponMode = (mode: 'rifle' | 'melee') => {
    rifleGroup.visible = mode === 'rifle';
    meleeGroup.visible = mode === 'melee';
    if (mode === 'melee') muzzleFlash.visible = false;
  };

  return {
    root,
    bodyGroup,
    upperBody,
    headGroup,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    leftArm,
    rightArm,
    shadowDisc,
    rifleGroup,
    meleeGroup,
    setWeaponMode,
    muzzleFlash,
    muzzleAnchor,
    healthSprite,
    healthCanvas,
    healthCtx,
    healthTexture,
    hitboxes,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      clothMat.dispose();
      armorMat.dispose();
      gearMat.dispose();
      bladeMat.dispose();
      visorMat.dispose();
      flashMat.dispose();
      shadowMat.dispose();
      spriteMat.dispose();
      healthTexture.dispose();
    },
  };
}

export function drawBotBadge(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  name: string,
  hpPct: number,
  team: Team
): void {
  ctx.clearRect(0, 0, 256, 64);
  const clamped = Math.max(0, Math.min(1, hpPct / 100));
  const fillColor =
    team === 'blue'
      ? '#38bdf8'
      : clamped > 0.5
        ? '#ef4444'
        : clamped > 0.25
          ? '#f97316'
          : '#fbbf24';

  // Compact callsign above the HP line with crisp dark outline for readability
  ctx.font = 'bold 17px Rajdhani, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(5, 8, 12, 0.85)';
  ctx.strokeText(name, 128, 25);
  ctx.fillStyle = team === 'blue' ? '#bae6fd' : '#f8fafc';
  ctx.fillText(name, 128, 25);

  // Sleek horizontal HP line directly above player's head
  const barX = 28;
  const barY = 34;
  const barW = 200;
  const barH = 11;

  ctx.fillStyle = 'rgba(8, 12, 18, 0.86)';
  ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(barX, barY, barW, barH);

  ctx.fillStyle = fillColor;
  ctx.fillRect(barX, barY, barW * clamped, barH);

  // Crisp subtle top highlight along HP line
  if (clamped > 0.01) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(barX, barY, barW * clamped, 2.5);
  }

  texture.needsUpdate = true;
}

export interface LobbyOperatorRig {
  root: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponAnchor: THREE.Group;
  updateIdle: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Builds the player's playable tactical Operator character rig for the Main Lobby center stage,
 * posed holding their currently equipped primary/secondary weapon or melee.
 */
export function buildLobbyOperatorRig(textures: TextureBundle): LobbyOperatorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const clothMat = new THREE.MeshStandardMaterial({
    map: textures.sleeveFabricMap,
    color: 0x334155,
    roughness: 0.82,
    metalness: 0.08,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    map: textures.gunMetalMap,
    bumpMap: textures.gunMetalBump,
    bumpScale: 0.0025,
    color: 0x1e3a5f,
    roughness: 0.36,
    metalness: 0.62,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf5b82e,
    roughness: 0.25,
    metalness: 0.88,
  });
  const gearMat = new THREE.MeshStandardMaterial({
    map: textures.polymerGripMap,
    bumpMap: textures.polymerBump,
    bumpScale: 0.003,
    color: 0x151921,
    roughness: 0.68,
    metalness: 0.26,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x00d9ff,
    emissiveIntensity: 1.35,
    roughness: 0.14,
    metalness: 0.72,
  });

  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.3, 1.3)), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // Athletic heroic stance legs (left slightly forward, right planted)
  const buildLeg = (side: number, strideZ: number, rotX: number) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.145, 0.89, strideZ);
    leg.rotation.set(rotX, side * -0.1, side * 0.03);

    const thigh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.185, 0.43, 0.21)), clothMat);
    thigh.position.y = -0.21;
    const holster = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.2, 0.14)), gearMat);
    holster.position.set(side * 0.1, -0.19, 0.01);

    const shinGroup = new THREE.Group();
    shinGroup.position.set(0, -0.43, 0);
    shinGroup.rotation.x = strideZ > 0 ? 0.12 : 0.06;

    const kneePad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.195, 0.125, 0.23)), gearMat);
    kneePad.position.set(0, -0.02, 0.015);
    const shin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.165, 0.34, 0.19)), clothMat);
    shin.position.y = -0.2;
    const boot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.175, 0.145, 0.27)), gearMat);
    boot.position.set(0, -0.39, 0.035);

    [thigh, holster, kneePad, shin, boot].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    leg.add(thigh, holster, shinGroup);
    shinGroup.add(kneePad, shin, boot);
    return leg;
  };

  bodyGroup.add(buildLeg(-1, 0.06, -0.08), buildLeg(1, -0.06, 0.06));

  // Tactical Belt & Buckle
  const pelvis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.43, 0.16, 0.26)), gearMat);
  pelvis.position.set(0, 0.92, 0);
  pelvis.castShadow = true;
  const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.07, 0.04)), goldTrimMat);
  buckle.position.set(0, 0.94, 0.13);
  bodyGroup.add(pelvis, buckle);

  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.98, 0);
  upperBody.rotation.y = -0.18;
  bodyGroup.add(upperBody);

  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.49, 0.55, 0.29)), clothMat);
  torso.position.set(0, 0.26, 0);
  torso.castShadow = true;

  const vest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.43, 0.33)), armorMat);
  vest.position.set(0, 0.27, 0);
  vest.castShadow = true;

  const chestBadge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.045, 0.03)), goldTrimMat);
  chestBadge.position.set(0, 0.38, 0.165);

  const pouches = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.145, 0.065)), gearMat);
  pouches.position.set(0, 0.16, 0.175);

  const backpack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.36, 0.15)), gearMat);
  backpack.position.set(0, 0.29, -0.2);

  upperBody.add(torso, vest, chestBadge, pouches, backpack);

  // Helmet + Illuminated Cyan Tactical Visor + Headset
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.65, 0);
  headGroup.rotation.y = 0.16;

  const skull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.25, 0.25)), gearMat);
  skull.castShadow = true;
  const helmet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.168, 16, 12)), armorMat);
  helmet.position.set(0, 0.055, -0.01);
  helmet.scale.set(1.0, 0.9, 1.08);
  helmet.castShadow = true;
  const helmetMount = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.055, 0.04)), goldTrimMat);
  helmetMount.position.set(0, 0.1, 0.145);
  const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.075, 0.06)), visorMat);
  visor.position.set(0, 0.015, 0.125);

  headGroup.add(skull, helmet, helmetMount, visor);
  upperBody.add(headGroup);

  // Arms posed across chest holding the equipped firearm/melee
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 0.46, 0);
  const lPauldron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.14, 0.19)), armorMat);
  const lArmMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.44, 0.13)), clothMat);
  lArmMesh.position.set(0.11, -0.17, 0.2);
  lArmMesh.rotation.set(-1.02, 0, -0.45);
  const lGlove = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.09, 0.11)), gearMat);
  lGlove.position.set(0.21, -0.25, 0.34);
  leftArm.add(lPauldron, lArmMesh, lGlove);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 0.46, 0);
  const rPauldron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.14, 0.19)), armorMat);
  const rArmMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.44, 0.13)), clothMat);
  rArmMesh.position.set(-0.08, -0.18, 0.18);
  rArmMesh.rotation.set(-1.08, 0, 0.25);
  const rGlove = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.09, 0.11)), gearMat);
  rGlove.position.set(-0.12, -0.26, 0.29);
  rightArm.add(rPauldron, rArmMesh, rGlove);

  // Weapon mount right across the operator's hands (horizontal-angled heroic showcase pose)
  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(-0.02, 0.2, 0.34);
  weaponAnchor.rotation.set(0.12, -1.16, 0.12);
  upperBody.add(leftArm, rightArm, weaponAnchor);

  const updateIdle = (elapsed: number) => {
    upperBody.position.y = 0.98 + Math.sin(elapsed * 1.8) * 0.008;
    upperBody.rotation.x = Math.sin(elapsed * 1.8) * 0.014;
    headGroup.rotation.x = Math.sin(elapsed * 1.1) * 0.025;
  };

  return {
    root,
    upperBody,
    headGroup,
    leftArm,
    rightArm,
    weaponAnchor,
    updateIdle,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      clothMat.dispose();
      armorMat.dispose();
      goldTrimMat.dispose();
      gearMat.dispose();
      visorMat.dispose();
      shadowMat.dispose();
    },
  };
}

