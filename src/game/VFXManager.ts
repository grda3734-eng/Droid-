import * as THREE from 'three';

interface TracerItem {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  maxAge: number;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  active: boolean;
  age: number;
  maxAge: number;
  gravity: number;
  kind: 'casing' | 'spark' | 'blood' | 'smoke';
  startScale: number;
  endScale: number;
}

interface MuzzleBlastItem {
  group: THREE.Group;
  coreSprite: THREE.Sprite;
  haloSprite: THREE.Sprite;
  shockRing: THREE.Mesh;
  light: THREE.PointLight;
  age: number;
  maxAge: number;
  active: boolean;
  maxLight: number;
}

interface DiamondShardItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  active: boolean;
  age: number;
  maxAge: number;
  baseScale: number;
}

const _mid = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _fwd = new THREE.Vector3();
const _shardUp = new THREE.Vector3(0, 0, 1);

function createRadialTexture(
  size: number,
  stops: Array<[number, string]>
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [pos, col] of stops) {
    grad.addColorStop(pos, col);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStarburstTexture(size: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;

  // Soft outer fireball
  const outer = ctx.createRadialGradient(half, half, 0, half, half, half);
  outer.addColorStop(0, 'rgba(255,255,245,1)');
  outer.addColorStop(0.22, 'rgba(255,210,110,0.95)');
  outer.addColorStop(0.55, 'rgba(255,105,25,0.55)');
  outer.addColorStop(1, 'rgba(255,60,10,0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, size, size);

  // Sharp supersonic muzzle gas rays
  ctx.save();
  ctx.translate(half, half);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const rayGrad = ctx.createLinearGradient(0, -half * 0.95, 0, half * 0.95);
    rayGrad.addColorStop(0, 'rgba(255,140,40,0)');
    rayGrad.addColorStop(0.5, 'rgba(255,245,210,0.85)');
    rayGrad.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.055, half * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class VFXManager {
  private group = new THREE.Group();
  private tracers: TracerItem[] = [];
  private particles: ParticleItem[] = [];
  private blasts: MuzzleBlastItem[] = [];
  private diamondShards: DiamondShardItem[] = [];

  private flashStarTex: THREE.CanvasTexture;
  private flashCoreTex: THREE.CanvasTexture;
  private smokeTex: THREE.CanvasTexture;

  private tracerGeo: THREE.CylinderGeometry;
  private tracerMatPlayer: THREE.MeshBasicMaterial;
  private tracerMatEnemy: THREE.MeshBasicMaterial;
  private tracerMatMythic: THREE.MeshBasicMaterial;
  private casingGeo: THREE.CylinderGeometry;
  private casingMat: THREE.MeshStandardMaterial;
  private sparkGeo: THREE.BoxGeometry;
  private sparkMat: THREE.MeshBasicMaterial;
  private sparkMatMythic: THREE.MeshBasicMaterial;
  private bloodMat: THREE.MeshBasicMaterial;
  private smokeGeo: THREE.PlaneGeometry;
  private shockRingGeo: THREE.RingGeometry;
  private shockRingMat: THREE.MeshBasicMaterial;
  private blastCrossGeo: THREE.PlaneGeometry;
  private blastCrossMat: THREE.MeshBasicMaterial;
  private blastCrossMythicMat: THREE.MeshBasicMaterial;
  private diamondGeoPrism: THREE.OctahedronGeometry;
  private diamondGeoSpike: THREE.ConeGeometry;
  private diamondMats: THREE.MeshPhysicalMaterial[] = [];
  private disposableTextures: THREE.Texture[] = [];
  private disposableMaterials: THREE.Material[] = [];

  constructor(scene: THREE.Scene) {
    scene.add(this.group);

    this.flashStarTex = createStarburstTexture(256);
    this.flashCoreTex = createRadialTexture(128, [
      [0, 'rgba(255,255,245,1)'],
      [0.3, 'rgba(255,220,130,0.95)'],
      [0.65, 'rgba(255,110,20,0.45)'],
      [1, 'rgba(255,60,0,0)'],
    ]);
    this.smokeTex = createRadialTexture(128, [
      [0, 'rgba(215,220,228,0.68)'],
      [0.45, 'rgba(155,162,172,0.34)'],
      [1, 'rgba(110,116,126,0)'],
    ]);
    this.disposableTextures.push(this.flashStarTex, this.flashCoreTex, this.smokeTex);

    this.tracerGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 6);
    this.tracerMatPlayer = new THREE.MeshBasicMaterial({
      color: 0xffe484,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.tracerMatEnemy = new THREE.MeshBasicMaterial({
      color: 0xff6e40,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.tracerMatMythic = new THREE.MeshBasicMaterial({
      color: 0xe85cff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposableMaterials.push(this.tracerMatPlayer, this.tracerMatEnemy, this.tracerMatMythic);

    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(this.tracerGeo, this.tracerMatPlayer);
      mesh.visible = false;
      this.group.add(mesh);
      this.tracers.push({ mesh, active: false, age: 0, maxAge: 0.08 });
    }

    this.casingGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.036, 6);
    this.casingMat = new THREE.MeshStandardMaterial({
      color: 0xd9a83e,
      metalness: 0.88,
      roughness: 0.22,
    });
    this.sparkGeo = new THREE.BoxGeometry(0.025, 0.025, 0.14);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkMatMythic = new THREE.MeshBasicMaterial({
      color: 0x7df3ff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.bloodMat = new THREE.MeshBasicMaterial({
      color: 0xd91c2b,
      transparent: true,
      opacity: 0.9,
    });
    this.smokeGeo = new THREE.PlaneGeometry(0.28, 0.28);
    this.disposableMaterials.push(this.casingMat, this.sparkMat, this.sparkMatMythic, this.bloodMat);

    for (let i = 0; i < 140; i++) {
      let kind: ParticleItem['kind'] = 'spark';
      let geo: THREE.BufferGeometry = this.sparkGeo;
      let mat: THREE.Material = this.sparkMat;
      if (i < 24) {
        kind = 'casing';
        geo = this.casingGeo;
        mat = this.casingMat;
      } else if (i >= 104) {
        kind = 'smoke';
        geo = this.smokeGeo;
        mat = new THREE.MeshBasicMaterial({
          map: this.smokeTex,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        this.disposableMaterials.push(mat);
      }

      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        active: false,
        age: 0,
        maxAge: 0.6,
        gravity: 9.8,
        kind,
        startScale: 1,
        endScale: 1,
      });
    }

    // Pooled multi-layered volumetric Muzzle Explosion Blasts (player + nearby bots)
    this.shockRingGeo = new THREE.RingGeometry(0.06, 0.13, 24);
    this.shockRingMat = new THREE.MeshBasicMaterial({
      color: 0xffb85c,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.blastCrossGeo = new THREE.PlaneGeometry(0.42, 0.42);
    this.blastCrossMat = new THREE.MeshBasicMaterial({
      map: this.flashStarTex,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.blastCrossMythicMat = new THREE.MeshBasicMaterial({
      map: this.flashStarTex,
      color: 0xd94dff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposableMaterials.push(this.shockRingMat, this.blastCrossMat, this.blastCrossMythicMat);

    for (let i = 0; i < 8; i++) {
      const blastGroup = new THREE.Group();
      blastGroup.visible = false;

      const p1 = new THREE.Mesh(this.blastCrossGeo, this.blastCrossMat);
      const p2 = new THREE.Mesh(this.blastCrossGeo, this.blastCrossMat);
      p2.rotation.y = Math.PI / 2;
      const p3 = new THREE.Mesh(this.blastCrossGeo, this.blastCrossMat);
      p3.rotation.x = Math.PI / 2;

      const coreMat = new THREE.SpriteMaterial({
        map: this.flashCoreTex,
        color: 0xfff3d1,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloMat = new THREE.SpriteMaterial({
        map: this.flashStarTex,
        color: 0xff9436,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposableMaterials.push(coreMat, haloMat);

      const coreSprite = new THREE.Sprite(coreMat);
      coreSprite.scale.setScalar(0.32);
      const haloSprite = new THREE.Sprite(haloMat);
      haloSprite.scale.setScalar(0.56);

      const shockRing = new THREE.Mesh(this.shockRingGeo, this.shockRingMat.clone());
      this.disposableMaterials.push(shockRing.material as THREE.Material);

      const light = new THREE.PointLight(0xffae42, 0, 8, 2);
      blastGroup.add(p1, p2, p3, coreSprite, haloSprite, shockRing, light);
      this.group.add(blastGroup);

      this.blasts.push({
        group: blastGroup,
        coreSprite,
        haloSprite,
        shockRing,
        light,
        age: 0,
        maxAge: 0.085,
        active: false,
        maxLight: 7.5,
      });
    }

    // Pooled Mythic Diamond Shatter Crystal Shards (octahedron diamonds + faceted spikes)
    this.diamondGeoPrism = new THREE.OctahedronGeometry(0.11, 0);
    this.diamondGeoSpike = new THREE.ConeGeometry(0.085, 0.24, 5);
    const diamondPalette = [
      { color: 0x6ef2ff, emissive: 0x24d8ff }, // Ice Diamond Cyan
      { color: 0xe46bff, emissive: 0xb624ff }, // Radiant Violet
      { color: 0xff5fd7, emissive: 0xe61eb8 }, // Neon Magenta Crystal
    ];
    for (const pal of diamondPalette) {
      const dMat = new THREE.MeshPhysicalMaterial({
        color: pal.color,
        emissive: new THREE.Color(pal.emissive),
        emissiveIntensity: 1.55,
        metalness: 0.25,
        roughness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.94,
        flatShading: true,
      });
      this.diamondMats.push(dMat);
      this.disposableMaterials.push(dMat);
    }

    for (let i = 0; i < 84; i++) {
      const geo = i % 2 === 0 ? this.diamondGeoPrism : this.diamondGeoSpike;
      const baseMat = this.diamondMats[i % this.diamondMats.length].clone();
      this.disposableMaterials.push(baseMat);
      const mesh = new THREE.Mesh(geo, baseMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.diamondShards.push({
        mesh,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        active: false,
        age: 0,
        maxAge: 1.35,
        baseScale: 1,
      });
    }
  }

  public spawnMuzzleFlash(
    worldPos: THREE.Vector3,
    dir?: THREE.Vector3,
    variant: 'standard' | 'mythic' = 'standard'
  ): void {
    const slot = this.blasts.find((b) => !b.active) || this.blasts[0];
    const isMythic = variant === 'mythic';
    slot.active = true;
    slot.age = 0;
    slot.maxAge = isMythic ? 0.11 : 0.085;
    slot.maxLight = isMythic ? 9.5 : 7.5;
    slot.group.position.copy(worldPos);
    slot.group.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );
    const s = (isMythic ? 1.08 : 0.85) + Math.random() * 0.35;
    slot.group.scale.setScalar(s);
    slot.shockRing.scale.setScalar(0.6);

    const crossMat = isMythic ? this.blastCrossMythicMat : this.blastCrossMat;
    for (let i = 0; i < 3; i++) {
      (slot.group.children[i] as THREE.Mesh).material = crossMat;
    }
    (slot.coreSprite.material as THREE.SpriteMaterial).color.setHex(
      isMythic ? 0x99f6ff : 0xfff3d1
    );
    (slot.haloSprite.material as THREE.SpriteMaterial).color.setHex(
      isMythic ? 0xc026ff : 0xff9436
    );
    const ringMat = slot.shockRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(isMythic ? 0x5eeeff : 0xffb85c);
    ringMat.opacity = 0.88;
    slot.light.color.setHex(isMythic ? 0xd94dff : 0xffae42);
    slot.light.intensity = slot.maxLight;
    slot.group.visible = true;

    if (dir) _fwd.copy(dir).normalize();
    else _fwd.set(0, 0, -1);

    // Hot supersonic spark embers shooting out of barrel
    this.spawnBurstSparks(worldPos, _fwd, isMythic ? 12 : 10, isMythic ? 7.2 : 6.5, 0.14, variant);
    // Billowing gunsmoke puff drifting forward/up
    this.spawnSmokePuff(worldPos, _fwd, 3, 0.35, 0.55);
  }

  private spawnBurstSparks(
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    count: number,
    speed: number,
    life: number,
    variant: 'standard' | 'mythic' = 'standard'
  ): void {
    let spawned = 0;
    const mat = variant === 'mythic' ? this.sparkMatMythic : this.sparkMat;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.kind !== 'spark' || p.active) continue;
      p.active = true;
      p.age = 0;
      p.maxAge = life * (0.75 + Math.random() * 0.5);
      p.gravity = 9.0;
      p.startScale = 0.85;
      p.endScale = 0.15;
      p.mesh.material = mat;
      p.mesh.position.copy(pos);
      p.mesh.scale.setScalar(0.9);
      p.vel.set(
        normal.x * speed + (Math.random() - 0.5) * speed * 0.85,
        normal.y * speed + (Math.random() - 0.3) * speed * 0.85,
        normal.z * speed + (Math.random() - 0.5) * speed * 0.85
      );
      _dir.copy(p.vel).normalize();
      p.mesh.quaternion.setFromUnitVectors(_shardUp, _dir);
      p.rotVel.set(0, 0, 0);
      p.mesh.visible = true;
      spawned++;
    }
  }

  private spawnSmokePuff(
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    count: number,
    startScale: number,
    endScale: number
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.kind !== 'smoke' || p.active) continue;
      p.active = true;
      p.age = 0;
      p.maxAge = 0.38 + Math.random() * 0.24;
      p.gravity = -1.2; // Gentle upward thermal rise
      p.startScale = startScale;
      p.endScale = endScale + Math.random() * 0.35;
      p.mesh.position.copy(pos).addScaledVector(normal, 0.08 + Math.random() * 0.14);
      p.mesh.rotation.set(0, 0, Math.random() * Math.PI * 2);
      p.mesh.scale.setScalar(startScale);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.42;
      p.vel.set(
        normal.x * 1.1 + (Math.random() - 0.5) * 0.7,
        0.45 + Math.random() * 0.6,
        normal.z * 1.1 + (Math.random() - 0.5) * 0.7
      );
      p.rotVel.set(0, 0, (Math.random() - 0.5) * 3.0);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnTracer(
    start: THREE.Vector3,
    end: THREE.Vector3,
    style: boolean | 'player' | 'enemy' | 'mythic'
  ): void {
    const slot = this.tracers.find((t) => !t.active) || this.tracers[0];
    _dir.subVectors(end, start);
    const len = _dir.length();
    if (len < 0.1) return;

    _mid.addVectors(start, end).multiplyScalar(0.5);
    _dir.normalize();
    _quat.setFromUnitVectors(_up, _dir);

    const isMythic = style === 'mythic';
    const isEnemy = style === true || style === 'enemy';
    slot.mesh.material = isMythic
      ? this.tracerMatMythic
      : isEnemy
        ? this.tracerMatEnemy
        : this.tracerMatPlayer;
    slot.mesh.position.copy(_mid);
    slot.mesh.quaternion.copy(_quat);
    slot.mesh.scale.set(isMythic ? 1.45 : 1, len, isMythic ? 1.45 : 1);
    slot.mesh.visible = true;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = isMythic ? 0.11 : 0.075;
  }

  public spawnShellCasing(
    worldPos: THREE.Vector3,
    rightDir: THREE.Vector3,
    upDir: THREE.Vector3
  ): void {
    const slot = this.particles.find((p) => p.kind === 'casing' && !p.active);
    if (!slot) return;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 1.1;
    slot.gravity = 12.5;
    slot.mesh.position.copy(worldPos);
    slot.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    slot.mesh.scale.setScalar(1);
    slot.mesh.visible = true;
    slot.vel
      .copy(rightDir)
      .multiplyScalar(1.8 + Math.random() * 0.9)
      .addScaledVector(upDir, 1.4 + Math.random() * 0.6);
    slot.rotVel.set(18 + Math.random() * 14, 14 + Math.random() * 12, 20);
  }

  public spawnImpact(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    isBodyHit: boolean,
    variant: 'standard' | 'mythic' = 'standard'
  ): void {
    if (isBodyHit) {
      let spawned = 0;
      const mat = variant === 'mythic' ? this.sparkMatMythic : this.bloodMat;
      for (let i = 0; i < this.particles.length && spawned < 8; i++) {
        const p = this.particles[i];
        if (p.kind !== 'spark' || p.active) continue;
        p.active = true;
        p.age = 0;
        p.maxAge = 0.28;
        p.gravity = 10;
        p.startScale = 1.25;
        p.endScale = 0.4;
        p.mesh.material = mat;
        p.mesh.position.copy(point);
        p.mesh.scale.setScalar(1.2);
        p.mesh.visible = true;
        p.vel.set(
          normal.x * 2.5 + (Math.random() - 0.5) * 4.0,
          normal.y * 2.5 + Math.random() * 3.0,
          normal.z * 2.5 + (Math.random() - 0.5) * 4.0
        );
        p.rotVel.set(8, 8, 8);
        spawned++;
      }
      return;
    }

    // Ricochet spark burst + concrete/metal dust cloud on impact
    this.spawnBurstSparks(point, normal, variant === 'mythic' ? 11 : 8, 4.4, 0.24, variant);
    this.spawnSmokePuff(point, normal, 2, 0.55, 1.35);
  }

  /**
   * Mythic Kill Signature Effect: shatters defeated enemy into tumbling glowing diamond crystals
   * that burst outward, bounce across the floor, shimmer, and dissolve.
   */
  public spawnDiamondShatter(worldPos: THREE.Vector3): void {
    // 1. Expanding violet-cyan diamond flash ring at torso center
    const flashPos = _mid.set(worldPos.x, worldPos.y + 1.05, worldPos.z);
    this.spawnMuzzleFlash(flashPos, _up, 'mythic');

    // 2. Burst 30 faceted diamond shards across the body volume
    let spawned = 0;
    for (let i = 0; i < this.diamondShards.length && spawned < 30; i++) {
      const shard = this.diamondShards[i];
      if (shard.active) continue;
      shard.active = true;
      shard.age = 0;
      shard.maxAge = 1.15 + Math.random() * 0.45;
      shard.baseScale = 0.72 + Math.random() * 0.85;

      const bodyY = worldPos.y + 0.22 + Math.random() * 1.48;
      shard.mesh.position.set(
        worldPos.x + (Math.random() - 0.5) * 0.45,
        bodyY,
        worldPos.z + (Math.random() - 0.5) * 0.45
      );
      shard.mesh.rotation.set(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2
      );
      shard.mesh.scale.set(
        shard.baseScale * (0.75 + Math.random() * 0.5),
        shard.baseScale * (0.9 + Math.random() * 0.7),
        shard.baseScale * (0.75 + Math.random() * 0.5)
      );
      const mat = shard.mesh.material as THREE.MeshPhysicalMaterial;
      mat.opacity = 0.96;
      mat.emissiveIntensity = 1.85;
      shard.mesh.visible = true;

      const angle = Math.random() * Math.PI * 2;
      const horizSpeed = 2.0 + Math.random() * 4.2;
      shard.vel.set(
        Math.cos(angle) * horizSpeed,
        2.2 + Math.random() * 4.4,
        Math.sin(angle) * horizSpeed
      );
      shard.rotVel.set(
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16
      );
      spawned++;
    }
  }

  public update(dt: number, cameraPos?: THREE.Vector3): void {
    for (let i = 0; i < this.blasts.length; i++) {
      const b = this.blasts[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.maxAge) {
        b.active = false;
        b.group.visible = false;
        b.light.intensity = 0;
        continue;
      }
      const t = b.age / b.maxAge;
      const fade = 1 - t;
      b.group.scale.setScalar(1.0 + t * 0.45);
      b.shockRing.scale.setScalar(0.6 + t * 2.8);
      (b.shockRing.material as THREE.MeshBasicMaterial).opacity = fade * 0.78;
      b.light.intensity = b.maxLight * fade * fade;
    }

    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      t.age += dt;
      if (t.age >= t.maxAge) {
        t.active = false;
        t.mesh.visible = false;
      }
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      if (p.kind === 'smoke') {
        if (cameraPos) p.mesh.lookAt(cameraPos);
        p.mesh.rotateZ(p.rotVel.z * dt);
        const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
        p.mesh.scale.setScalar(sc);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.42;
      } else if (p.kind === 'spark') {
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
        p.mesh.scale.setScalar(sc);
      } else {
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        p.mesh.rotation.z += p.rotVel.z * dt;
        if (p.mesh.position.y < 0.03) {
          p.mesh.position.y = 0.03;
          p.vel.y = Math.abs(p.vel.y) * 0.35;
          p.vel.x *= 0.6;
          p.vel.z *= 0.6;
        }
      }
    }

    for (let i = 0; i < this.diamondShards.length; i++) {
      const shard = this.diamondShards[i];
      if (!shard.active) continue;
      shard.age += dt;
      if (shard.age >= shard.maxAge) {
        shard.active = false;
        shard.mesh.visible = false;
        continue;
      }
      const t = shard.age / shard.maxAge;
      shard.vel.y -= 18.5 * dt;
      shard.mesh.position.addScaledVector(shard.vel, dt);
      shard.mesh.rotation.x += shard.rotVel.x * dt;
      shard.mesh.rotation.y += shard.rotVel.y * dt;
      shard.mesh.rotation.z += shard.rotVel.z * dt;
      if (shard.mesh.position.y < 0.06) {
        shard.mesh.position.y = 0.06;
        shard.vel.y = Math.abs(shard.vel.y) * 0.42;
        shard.vel.x *= 0.72;
        shard.vel.z *= 0.72;
        shard.rotVel.multiplyScalar(0.75);
      }
      const fadeOut = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
      const mat = shard.mesh.material as THREE.MeshPhysicalMaterial;
      mat.opacity = 0.96 * fadeOut;
      mat.emissiveIntensity = (1.65 + Math.sin(shard.age * 16 + i) * 0.45) * fadeOut;
      shard.mesh.scale.setScalar(shard.baseScale * (0.25 + 0.75 * fadeOut));
    }
  }

  public clear(): void {
    this.blasts.forEach((b) => {
      b.active = false;
      b.group.visible = false;
      b.light.intensity = 0;
    });
    this.tracers.forEach((t) => {
      t.active = false;
      t.mesh.visible = false;
    });
    this.particles.forEach((p) => {
      p.active = false;
      p.mesh.visible = false;
    });
    this.diamondShards.forEach((s) => {
      s.active = false;
      s.mesh.visible = false;
    });
  }

  public dispose(): void {
    this.clear();
    this.tracerGeo.dispose();
    this.casingGeo.dispose();
    this.sparkGeo.dispose();
    this.smokeGeo.dispose();
    this.shockRingGeo.dispose();
    this.blastCrossGeo.dispose();
    this.diamondGeoPrism.dispose();
    this.diamondGeoSpike.dispose();
    this.disposableTextures.forEach((t) => t.dispose());
    this.disposableMaterials.forEach((m) => m.dispose());
  }
}
