import * as THREE from 'three';
import { WEAPONS, WEAPON_ORDER } from '../constants';
import { SoundEngine } from '../audio/SoundEngine';
import { TextureBundle } from '../graphics/ProceduralTextures';
import { buildMedkitModel, buildWeaponModel } from '../graphics/WeaponBuilder';
import { GameMode, LootKind, MapBuildResult, SupplyDropRadarMarker, WeaponId } from '../types';
import { hasOverheadCoverOrObstacle, sampleSurfaceHeight } from './PhysicsUtils';

export interface SupplyCrate {
  id: number;
  group: THREE.Group;
  crateMeshGroup: THREE.Group;
  lidPivot: THREE.Group;
  parachuteGroup: THREE.Group;
  flareBeam: THREE.Mesh;
  labelSprite: THREE.Sprite;
  position: THREE.Vector3;
  targetGroundY: number;
  state: 'falling' | 'landed' | 'opened';
  openAnim: number; // 0 -> 1
  age: number;
  openedTimer: number;
  swayPhase: number;
}

export interface GroundLootItem {
  id: number;
  kind: LootKind;
  weaponId?: WeaponId;
  ammoAmount?: number;
  healAmount?: number;
  labelFa: string;
  group: THREE.Group;
  modelGroup: THREE.Group;
  ringMesh: THREE.Mesh;
  labelSprite: THREE.Sprite;
  startPos: THREE.Vector3;
  position: THREE.Vector3;
  hopTimer: number; // 0 -> 0.45s
  age: number;
}

const AMMO_DROP_AMOUNTS: Record<WeaponId, number> = {
  m4a1: 60,
  ak47: 60,
  ak47_mythic: 76,
  mp5: 70,
  p90: 100,
  shotgun: 16,
  awp: 15,
  deagle: 21,
};

export class SupplyDropManager {
  public crates: SupplyCrate[] = [];
  public lootItems: GroundLootItem[] = [];

  private scene: THREE.Scene;
  private textures: TextureBundle;
  private nextDropTimer = 6.0; // First drop arrives early so players experience it quickly!
  private seq = 1;

  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];

  private crateMat: THREE.MeshStandardMaterial;
  private crateTrimMat: THREE.MeshStandardMaterial;
  private chuteOrangeMat: THREE.MeshStandardMaterial;
  private chuteOliveMat: THREE.MeshStandardMaterial;
  private cordMat: THREE.LineBasicMaterial;
  private flareBeamMat: THREE.MeshBasicMaterial;
  private ammoBodyMat: THREE.MeshStandardMaterial;
  private brassMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, textures: TextureBundle) {
    this.scene = scene;
    this.textures = textures;

    this.crateMat = new THREE.MeshStandardMaterial({
      map: textures.woodMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.025,
      color: 0x62734b,
      roughness: 0.7,
      metalness: 0.25,
    });
    this.crateTrimMat = new THREE.MeshStandardMaterial({
      map: textures.gunMetalMap,
      color: 0x262c34,
      roughness: 0.42,
      metalness: 0.78,
    });
    this.chuteOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.8,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.chuteOliveMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3c9,
      roughness: 0.8,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.cordMat = new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.7 });
    this.flareBeamMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.ammoBodyMat = new THREE.MeshStandardMaterial({
      map: textures.gunMetalMap,
      color: 0x4b5d3b,
      roughness: 0.56,
      metalness: 0.55,
    });
    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a841,
      roughness: 0.28,
      metalness: 0.9,
    });

    this.sharedMats.push(
      this.crateMat,
      this.crateTrimMat,
      this.chuteOrangeMat,
      this.chuteOliveMat,
      this.cordMat,
      this.flareBeamMat,
      this.ammoBodyMat,
      this.brassMat
    );
  }

  public reset(): void {
    for (const c of this.crates) {
      this.disposeObjectTextures(c.group);
      this.scene.remove(c.group);
    }
    for (const l of this.lootItems) {
      this.disposeObjectTextures(l.group);
      this.scene.remove(l.group);
    }
    this.crates = [];
    this.lootItems = [];
    this.nextDropTimer = 6.5;
  }

  public update(
    dt: number,
    map: MapBuildResult,
    sound: SoundEngine,
    onAnnounce?: (msg: string) => void
  ): void {
    // Periodic supply drop spawner
    this.nextDropTimer -= dt;
    const activeUnopened = this.crates.filter((c) => c.state !== 'opened').length;
    if (this.nextDropTimer <= 0 && activeUnopened < 2) {
      this.spawnAirDrop(map);
      sound.playParachuteDropCue();
      onAnnounce?.('📦 AIR-DROP INCOMING! • جعبه تدارکات با چتر در حال فرود است');
      this.nextDropTimer = 24 + Math.random() * 6;
    }

    // Update crates (descent, parachute detach, lid opening, cleanup)
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      c.age += dt;

      if (c.state === 'falling') {
        c.swayPhase += dt * 1.6;
        c.position.y -= 5.6 * dt;
        c.crateMeshGroup.rotation.z = Math.sin(c.swayPhase) * 0.06;
        c.crateMeshGroup.rotation.x = Math.cos(c.swayPhase * 0.85) * 0.04;
        c.parachuteGroup.rotation.z = Math.sin(c.swayPhase) * 0.09;

        if (c.position.y <= c.targetGroundY) {
          c.position.y = c.targetGroundY;
          c.state = 'landed';
          c.crateMeshGroup.rotation.set(0, 0, 0);
          c.labelSprite.visible = true;
          c.parachuteGroup.visible = false;
        }
        c.group.position.copy(c.position);
      } else if (c.state === 'landed') {
        // Gentle flare pulse
        const pulse = 0.55 + Math.sin(c.age * 4.5) * 0.25;
        c.flareBeam.scale.set(pulse, 1, pulse);
        c.labelSprite.position.y = 1.45 + Math.sin(c.age * 2.6) * 0.06;
      } else if (c.state === 'opened') {
        c.openAnim = Math.min(1, c.openAnim + dt * 4.2);
        c.lidPivot.rotation.x = -c.openAnim * 1.75;
        c.flareBeam.visible = false;
        c.labelSprite.visible = false;
        c.openedTimer += dt;
        if (c.openedTimer > 14) {
          this.disposeObjectTextures(c.group);
          this.scene.remove(c.group);
          this.crates.splice(i, 1);
        }
      }
    }

    // Update spilled ground loot items (scatter hop arc + subtle hover spin + expiry)
    for (let i = this.lootItems.length - 1; i >= 0; i--) {
      const item = this.lootItems[i];
      item.age += dt;

      if (item.hopTimer < 0.45) {
        item.hopTimer = Math.min(0.45, item.hopTimer + dt);
        const t = item.hopTimer / 0.45;
        const arcY = Math.sin(t * Math.PI) * 0.95;
        item.group.position.set(
          THREE.MathUtils.lerp(item.startPos.x, item.position.x, t),
          THREE.MathUtils.lerp(item.startPos.y, item.position.y, t) + arcY,
          THREE.MathUtils.lerp(item.startPos.z, item.position.z, t)
        );
      } else {
        item.group.position.copy(item.position);
      }

      item.modelGroup.rotation.y += dt * 1.15;
      item.modelGroup.position.y = 0.22 + Math.sin(item.age * 3.0 + item.id) * 0.045;
      item.labelSprite.position.y = 0.82 + Math.sin(item.age * 2.5 + item.id) * 0.035;
      item.ringMesh.rotation.z += dt * 0.8;

      if (item.age > 75) {
        this.disposeObjectTextures(item.group);
        this.scene.remove(item.group);
        this.lootItems.splice(i, 1);
      }
    }
  }

  public spawnAirDrop(map: MapBuildResult): SupplyCrate {
    // Pick an open-sky spot from waypoints or coverPoints with no ceiling obstacle
    const candidates = [...map.waypoints, ...map.coverPoints].filter(
      (p) => !hasOverheadCoverOrObstacle(p.x, p.z, map.colliders, 1.35)
    );
    const pool = candidates.length > 0 ? candidates : map.waypoints;
    const basePt = pool[Math.floor(Math.random() * pool.length)];
    const x = THREE.MathUtils.clamp(
      basePt.x + (Math.random() - 0.5) * 2.2,
      map.worldBounds.minX + 3,
      map.worldBounds.maxX - 3
    );
    const z = THREE.MathUtils.clamp(
      basePt.z + (Math.random() - 0.5) * 2.2,
      map.worldBounds.minZ + 3,
      map.worldBounds.maxZ - 3
    );
    const groundY = sampleSurfaceHeight(x, z, map.colliders, 4.5);

    const group = new THREE.Group();
    const position = new THREE.Vector3(x, groundY + 38, z);
    group.position.copy(position);

    // Crate assembly
    const crateMeshGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.72, 0.92), this.crateMat);
    body.position.y = 0.36;
    body.castShadow = true;
    body.receiveShadow = true;
    crateMeshGroup.add(body);

    // Corner bumper frame bars
    const strap1 = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.76, 0.14), this.crateTrimMat);
    strap1.position.set(0, 0.38, 0.3);
    const strap2 = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.76, 0.14), this.crateTrimMat);
    strap2.position.set(0, 0.38, -0.3);
    crateMeshGroup.add(strap1, strap2);

    // Hinged lid pivot at back (-Z)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.72, -0.46);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.14, 0.96), this.crateTrimMat);
    lid.position.set(0, 0.07, 0.46);
    lid.castShadow = true;
    const goldStripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.06, 0.2),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: new THREE.Color(0xd97706),
        emissiveIntensity: 0.7,
        roughness: 0.35,
      })
    );
    goldStripe.position.set(0, 0.12, 0.46);
    lidPivot.add(lid, goldStripe);
    crateMeshGroup.add(lidPivot);

    // Signal flare beacon on top
    const flareBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.44, 24, 12, 1, true),
      this.flareBeamMat
    );
    flareBeam.position.y = 12.6;
    crateMeshGroup.add(flareBeam);

    group.add(crateMeshGroup);

    // Parachute canopy + 4 shroud lines
    const parachuteGroup = new THREE.Group();
    const canopyY = 3.85;
    for (let s = 0; s < 8; s++) {
      const seg = new THREE.Mesh(
        new THREE.SphereGeometry(
          2.1,
          8,
          6,
          (s * Math.PI) / 4,
          Math.PI / 4,
          0,
          Math.PI * 0.48
        ),
        s % 2 === 0 ? this.chuteOrangeMat : this.chuteOliveMat
      );
      seg.position.y = canopyY - 0.85;
      seg.scale.set(1, 0.75, 1);
      parachuteGroup.add(seg);
    }

    const rimRadius = 1.98;
    const rimY = canopyY - 0.78;
    const corners: Array<[number, number]> = [
      [-0.56, -0.42],
      [0.56, -0.42],
      [0.56, 0.42],
      [-0.56, 0.42],
    ];
    corners.forEach(([cx, cz], idx) => {
      const ang = (idx * Math.PI) / 2 + Math.PI / 4;
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(cx, 0.78, cz),
        new THREE.Vector3(Math.cos(ang) * rimRadius, rimY, Math.sin(ang) * rimRadius),
      ]);
      parachuteGroup.add(new THREE.Line(lineGeo, this.cordMat));
    });
    group.add(parachuteGroup);

    // Floating Crate Prompt Label
    const labelSprite = this.createTextSprite('📦 جعبه تدارکات • [E] باز کردن', '#f59e0b', '#1e1b14');
    labelSprite.position.set(0, 1.45, 0);
    labelSprite.scale.set(2.15, 0.52, 1);
    labelSprite.visible = false;
    group.add(labelSprite);

    this.scene.add(group);

    const crate: SupplyCrate = {
      id: this.seq++,
      group,
      crateMeshGroup,
      lidPivot,
      parachuteGroup,
      flareBeam,
      labelSprite,
      position,
      targetGroundY: groundY,
      state: 'falling',
      openAnim: 0,
      age: 0,
      openedTimer: 0,
      swayPhase: Math.random() * 6.28,
    };
    this.crates.push(crate);
    return crate;
  }

  public openCrate(
    crate: SupplyCrate,
    map: MapBuildResult,
    mode: GameMode,
    playerLoadout: [WeaponId, WeaponId],
    sound: SoundEngine
  ): void {
    if (crate.state === 'opened') return;
    crate.state = 'opened';
    crate.parachuteGroup.visible = false;
    crate.labelSprite.visible = false;
    sound.playCrateOpen();

    const origin = crate.position.clone().add(new THREE.Vector3(0, 0.6, 0));

    // Build loot table depending on mode
    const specs: Array<{ kind: LootKind; weaponId?: WeaponId }> = [];
    if (mode === 'knives') {
      specs.push({ kind: 'medkit' });
      specs.push({ kind: 'medkit' });
      specs.push({ kind: 'medkit' });
    } else {
      // 1-2 Firearms
      const gunCount = Math.random() < 0.65 ? 2 : 1;
      for (let g = 0; g < gunCount; g++) {
        const wId = WEAPON_ORDER[Math.floor(Math.random() * WEAPON_ORDER.length)];
        specs.push({ kind: 'weapon', weaponId: wId });
      }
      // 2-3 Weapon-specific Ammo Boxes (first one matches a player loadout gun!)
      const ammoGun1 = playerLoadout[Math.floor(Math.random() * playerLoadout.length)];
      specs.push({ kind: 'ammo', weaponId: ammoGun1 });
      const ammoGun2 = WEAPON_ORDER[Math.floor(Math.random() * WEAPON_ORDER.length)];
      specs.push({ kind: 'ammo', weaponId: ammoGun2 });
      if (Math.random() < 0.6) {
        const ammoGun3 = WEAPON_ORDER[Math.floor(Math.random() * WEAPON_ORDER.length)];
        specs.push({ kind: 'ammo', weaponId: ammoGun3 });
      }
      // 1-2 Medkits
      specs.push({ kind: 'medkit' });
      if (Math.random() < 0.45) specs.push({ kind: 'medkit' });
    }

    const total = specs.length;
    specs.forEach((spec, idx) => {
      const angle = (idx / total) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const radius = 1.45 + Math.random() * 0.95;
      const lx = THREE.MathUtils.clamp(
        crate.position.x + Math.cos(angle) * radius,
        map.worldBounds.minX + 1.4,
        map.worldBounds.maxX - 1.4
      );
      const lz = THREE.MathUtils.clamp(
        crate.position.z + Math.sin(angle) * radius,
        map.worldBounds.minZ + 1.4,
        map.worldBounds.maxZ - 1.4
      );
      const ly = sampleSurfaceHeight(lx, lz, map.colliders, 4.5);
      this.spawnGroundLoot(spec.kind, spec.weaponId, origin, new THREE.Vector3(lx, ly, lz));
    });
  }

  private spawnGroundLoot(
    kind: LootKind,
    weaponId: WeaponId | undefined,
    startPos: THREE.Vector3,
    endPos: THREE.Vector3
  ): void {
    const group = new THREE.Group();
    group.position.copy(startPos);

    const modelGroup = new THREE.Group();
    let labelFa = '';
    let borderColor = '#38bdf8';
    let ammoAmount: number | undefined;
    let healAmount: number | undefined;

    if (kind === 'weapon' && weaponId) {
      const built = buildWeaponModel(weaponId, 'matte_black', this.textures, false);
      const scale = weaponId === 'awp' ? 0.62 : weaponId === 'deagle' ? 1.15 : 0.78;
      built.group.scale.setScalar(scale);
      built.group.rotation.z = 0.18;
      modelGroup.add(built.group);
      labelFa = `🔫 اسلحه ${WEAPONS[weaponId].name}`;
      borderColor = weaponId === 'ak47_mythic' ? '#e879f9' : '#f5b82e';
    } else if (kind === 'ammo' && weaponId) {
      ammoAmount = AMMO_DROP_AMOUNTS[weaponId];
      const box = this.buildAmmoCrateProp(weaponId);
      modelGroup.add(box);
      labelFa = `🎯 خشاب ${WEAPONS[weaponId].name} (+${ammoAmount})`;
      borderColor = '#38bdf8';
    } else {
      healAmount = 65;
      const builtKit = buildMedkitModel(this.textures, false);
      builtKit.group.scale.setScalar(1.35);
      modelGroup.add(builtKit.group);
      labelFa = `➕ جعبه درمان (MEDKIT)`;
      borderColor = '#22c55e';
    }

    const ringGeo = new THREE.RingGeometry(0.28, 0.35, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: borderColor,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.03;

    const labelSprite = this.createTextSprite(labelFa, borderColor, '#0b1220');
    labelSprite.position.set(0, 0.82, 0);
    labelSprite.scale.set(1.72, 0.42, 1);

    group.add(ringMesh, modelGroup, labelSprite);
    this.scene.add(group);

    this.lootItems.push({
      id: this.seq++,
      kind,
      weaponId,
      ammoAmount,
      healAmount,
      labelFa,
      group,
      modelGroup,
      ringMesh,
      labelSprite,
      startPos: startPos.clone(),
      position: endPos.clone(),
      hopTimer: 0,
      age: 0,
    });
  }

  private buildAmmoCrateProp(weaponId: WeaponId): THREE.Group {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.22), this.ammoBodyMat);
    box.castShadow = true;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.24), this.crateTrimMat);
    lid.position.y = 0.12;
    const stripeColor =
      weaponId === 'ak47_mythic'
        ? 0xd946ef
        : weaponId === 'awp'
          ? 0xf59e0b
          : weaponId === 'shotgun'
            ? 0xef4444
            : weaponId === 'ak47'
              ? 0xf97316
              : 0x38bdf8;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.37, 0.055, 0.226),
      new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.4 })
    );
    stripe.position.y = 0.02;
    g.add(box, lid, stripe);

    // 4 visible brass cartridges lined up on side
    for (let i = 0; i < 4; i++) {
      const round = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.065, 8), this.brassMat);
      round.position.set(-0.09 + i * 0.06, 0.17, 0);
      g.add(round);
    }
    return g;
  }

  private createTextSprite(text: string, borderHex: string, bgHex: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 512, 128);
    // Pill background
    ctx.fillStyle = bgHex;
    ctx.globalAlpha = 0.88;
    this.roundRect(ctx, 18, 22, 476, 84, 22);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Border
    ctx.lineWidth = 5;
    ctx.strokeStyle = borderHex;
    this.roundRect(ctx, 18, 22, 476, 84, 22);
    ctx.stroke();

    // Text
    ctx.font = 'bold 31px Vazirmatn, Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 256, 65, 444);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: true,
    });
    return new THREE.Sprite(mat);
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  public getNearestUnopenedCrate(pos: THREE.Vector3, maxDist: number): SupplyCrate | null {
    let best: SupplyCrate | null = null;
    let bestD = maxDist * maxDist;
    for (const c of this.crates) {
      if (c.state !== 'landed') continue;
      const dSq =
        (c.position.x - pos.x) * (c.position.x - pos.x) +
        (c.position.z - pos.z) * (c.position.z - pos.z);
      if (dSq < bestD && Math.abs(c.position.y - pos.y) < 2.2) {
        bestD = dSq;
        best = c;
      }
    }
    return best;
  }

  public getNearestLoot(pos: THREE.Vector3, maxDist: number): GroundLootItem | null {
    let best: GroundLootItem | null = null;
    let bestD = maxDist * maxDist;
    for (const item of this.lootItems) {
      if (item.hopTimer < 0.32) continue;
      const dSq =
        (item.position.x - pos.x) * (item.position.x - pos.x) +
        (item.position.z - pos.z) * (item.position.z - pos.z);
      if (dSq < bestD && Math.abs(item.position.y - pos.y) < 2.0) {
        bestD = dSq;
        best = item;
      }
    }
    return best;
  }

  public removeLootItem(item: GroundLootItem): void {
    const idx = this.lootItems.indexOf(item);
    if (idx !== -1) {
      this.lootItems.splice(idx, 1);
    }
    this.disposeObjectTextures(item.group);
    this.scene.remove(item.group);
  }

  /**
   * Strategic objective query for AI bots so they notice, open, and loot air-drops!
   */
  public getBestAiObjective(
    botPos: THREE.Vector3,
    botHealth: number,
    isKnifeMode: boolean
  ):
    | { type: 'crate'; crate: SupplyCrate; position: THREE.Vector3 }
    | { type: 'loot'; item: GroundLootItem; position: THREE.Vector3 }
    | null {
    // 1. Injured bot strongly prioritizes spilled medkits!
    if (botHealth < 74) {
      let bestMed: GroundLootItem | null = null;
      let bestDist = 28;
      for (const item of this.lootItems) {
        if (item.kind !== 'medkit') continue;
        const d = botPos.distanceTo(item.position);
        if (d < bestDist) {
          bestDist = d;
          bestMed = item;
        }
      }
      if (bestMed) {
        return { type: 'loot', item: bestMed, position: bestMed.position };
      }
    }

    // 2. Unopened landed crate nearby (or wider search if low HP)
    const crateRange = botHealth < 70 ? 40 : 25;
    let bestCrate: SupplyCrate | null = null;
    let bestCrateDist = crateRange;
    for (const c of this.crates) {
      if (c.state !== 'landed') continue;
      const d = botPos.distanceTo(c.position);
      if (d < bestCrateDist) {
        bestCrateDist = d;
        bestCrate = c;
      }
    }
    if (bestCrate) {
      return { type: 'crate', crate: bestCrate, position: bestCrate.position };
    }

    // 3. Nearby spilled gun / ammo in gun modes
    if (!isKnifeMode) {
      let bestLoot: GroundLootItem | null = null;
      let bestDist = 16;
      for (const item of this.lootItems) {
        if (item.kind === 'medkit' && botHealth >= 88) continue;
        const d = botPos.distanceTo(item.position);
        if (d < bestDist) {
          bestDist = d;
          bestLoot = item;
        }
      }
      if (bestLoot) {
        return { type: 'loot', item: bestLoot, position: bestLoot.position };
      }
    }

    return null;
  }

  public getRadarMarkers(): SupplyDropRadarMarker[] {
    return this.crates
      .filter((c) => c.state !== 'opened')
      .map((c) => ({
        x: c.position.x,
        z: c.position.z,
        state: c.state,
      }));
  }

  private disposeObjectTextures(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if ((child as THREE.Sprite).isSprite) {
        const sp = child as THREE.Sprite;
        sp.material.map?.dispose();
        sp.material.dispose();
      } else if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (!this.sharedGeos.includes(mesh.geometry)) {
          mesh.geometry.dispose();
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && !this.sharedMats.includes(m)) {
            m.dispose();
          }
        }
      }
    });
  }

  public dispose(): void {
    this.reset();
    for (const m of this.sharedMats) m.dispose();
    for (const g of this.sharedGeos) g.dispose();
  }
}
