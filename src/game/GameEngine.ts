import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import {
  DEFAULT_HUD_LAYOUT,
  GAME_MODES,
  GRAVITY,
  MAPS,
  MATCH_DURATION_SECONDS,
  MAX_MEDKITS,
  MEDKIT_HEAL_AMOUNT,
  MEDKIT_USE_DURATION,
  MELEES,
  MELEE_ORDER,
  PLAYER_CROUCH_HEIGHT,
  PLAYER_CROUCH_SPEED,
  PLAYER_DEATH_EYE_HEIGHT,
  PLAYER_EYE_HEIGHT,
  PLAYER_JUMP_VELOCITY,
  PLAYER_RADIUS,
  PLAYER_SLIDE_DURATION,
  PLAYER_SLIDE_HEIGHT,
  PLAYER_SLIDE_SPEED,
  PLAYER_SPRINT_SPEED,
  PLAYER_WALK_SPEED,
  WEAPONS,
  WEAPON_ORDER,
} from '../constants';
import { SoundEngine } from '../audio/SoundEngine';
import { buildLobbyOperatorRig, LobbyOperatorRig } from '../graphics/BotBuilder';
import { CloudSystem } from '../graphics/CloudSystem';
import { createProceduralTextures, TextureBundle } from '../graphics/ProceduralTextures';
import {
  applyWeaponSkin,
  buildMedkitModel,
  buildMeleeModel,
  buildWeaponModel,
  BuiltWeapon,
} from '../graphics/WeaponBuilder';
import { buildMap } from '../maps/MapBuilder';
import {
  GameMode,
  GamePhase,
  GameSettings,
  GraphicsQuality,
  HudControlId,
  HudLayoutConfig,
  HudSnapshot,
  KillFeedEntry,
  MapBuildResult,
  MapId,
  MeleeId,
  ScoreboardEntry,
  SkinId,
  TargetFps,
  Team,
  WeaponId,
} from '../types';
import { BotAgent, BotManager } from './BotManager';
import { resolveCircleMovement } from './PhysicsUtils';
import { GroundLootItem, SupplyCrate, SupplyDropManager } from './SupplyDropManager';
import { VFXManager } from './VFXManager';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onHitmarker: (headshot: boolean, killed: boolean) => void;
  onDamageFlash: () => void;
  onKillCallout: (label: string, points: number, headshot: boolean) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onMatchEnd: (victory: boolean, snapshot: HudSnapshot) => void;
  onScoreboardToggle: (visible: boolean) => void;
  onLoadoutChanged?: () => void;
}

const SETTINGS_STORAGE_KEY = 'strikezone_settings_v1';
const HUD_LAYOUT_STORAGE_KEY = 'strikezone_hud_layout_v1';

interface WeaponAmmoState {
  mag: number;
  reserve: number;
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _rayDir = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();
const _ejectPos = new THREE.Vector3();
const _targetVec = new THREE.Vector3();

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public sound = new SoundEngine();

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private vignettePass: ShaderPass | null = null;
  private fxaaPass: ShaderPass | null = null;
  private textures: TextureBundle;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private skyFillLight: THREE.DirectionalLight;

  private currentMap: MapBuildResult | null = null;
  private mapMeshesForRay: THREE.Object3D[] = [];
  private shotRaycaster = new THREE.Raycaster();
  private hitTargets: THREE.Object3D[] = [];
  private clouds: CloudSystem;
  private botManager: BotManager;
  private supplyDrops: SupplyDropManager;
  private vfx: VFXManager;

  // Lobby showcase rig
  private lobbyAnchor = new THREE.Group();
  private lobbyOperatorRig: LobbyOperatorRig | null = null;
  private lobbyWeapon: BuiltWeapon | null = null;
  private lobbyTurntable: THREE.Group;
  private lobbyOrbitAngle = 0;
  private lobbyIdleTime = 0;
  private lobbyDragYaw = 0.14;
  public lobbyViewMode: 'main' | 'loadout' = 'main';

  // First-person viewmodel rig (attached to camera)
  private viewModelRoot = new THREE.Group();
  private viewWeapons: Partial<Record<WeaponId, BuiltWeapon>> = {};
  private viewMelees: Partial<Record<MeleeId, BuiltWeapon>> = {};
  private viewMedkit: BuiltWeapon | null = null;

  // Match & Loadout state
  public phase: GamePhase = 'lobby';
  public loadoutWeapons: [WeaponId, WeaponId] = ['m4a1', 'awp'];
  public activeLobbySlot: 0 | 1 = 0;
  public selectedWeapon: WeaponId = 'm4a1';
  public selectedMelee: MeleeId = 'knife';
  public lobbyShowcaseMode: 'gun' | 'melee' = 'gun';
  public selectedSkin: SkinId = 'matte_black';
  public selectedMap: MapId = 'nuketown';
  public selectedMode: GameMode = 'tdm';
  public settings: GameSettings = this.loadSavedSettings();
  public hudLayout: HudLayoutConfig = this.loadSavedHudLayout();
  public mouseSensitivity = 0.0048;

  // Player gameplay state
  private playerPos = new THREE.Vector3(0, 0, 0); // feet position
  private prevPlayerPos = new THREE.Vector3(0, 0, 0);
  private playerVelocity = new THREE.Vector3(0, 0, 0);
  private airVel = new THREE.Vector3(0, 0, 0);
  private playerVelY = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpTakeoffSpring = 0;
  private isCrouching = false;
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideDir = new THREE.Vector3(0, 0, -1);
  private cameraRoll = 0;
  private currentEyeHeight = PLAYER_EYE_HEIGHT;
  private yaw = 0;
  private pitch = 0;
  private recoilPitch = 0;
  private recoilYaw = 0;
  private cameraShake = 0;

  private playerHealth = 100;
  private playerMaxHealth = 100;
  private playerAlive = true;
  private playerRespawnTimer = 0;
  private playerKills = 0;
  private playerDeaths = 0;
  private playerName = 'YOU (GHOST)';

  private activeSlot: 0 | 1 | 2 | 3 = 0;
  private prevSlotBeforeMedkit: 0 | 1 | 2 = 0;
  private activeWeapon: WeaponId = 'm4a1';
  private ammoState: Record<WeaponId, WeaponAmmoState> = {
    m4a1: { mag: WEAPONS.m4a1.magSize, reserve: WEAPONS.m4a1.reserveAmmo },
    ak47: { mag: WEAPONS.ak47.magSize, reserve: WEAPONS.ak47.reserveAmmo },
    ak47_mythic: { mag: WEAPONS.ak47_mythic.magSize, reserve: WEAPONS.ak47_mythic.reserveAmmo },
    mp5: { mag: WEAPONS.mp5.magSize, reserve: WEAPONS.mp5.reserveAmmo },
    p90: { mag: WEAPONS.p90.magSize, reserve: WEAPONS.p90.reserveAmmo },
    shotgun: { mag: WEAPONS.shotgun.magSize, reserve: WEAPONS.shotgun.reserveAmmo },
    awp: { mag: WEAPONS.awp.magSize, reserve: WEAPONS.awp.reserveAmmo },
    deagle: { mag: WEAPONS.deagle.magSize, reserve: WEAPONS.deagle.reserveAmmo },
  };
  private medkitCount = 0;
  private isHealing = false;
  private healTimer = 0;
  private nearbyCrate: SupplyCrate | null = null;
  private nearbyLoot: GroundLootItem | null = null;

  private fireCooldown = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private isSwapping = false;
  private swapTimer = 0;
  private swapDuration = 0.68;
  private swapTargetSlot: 0 | 1 | 2 | 3 = 0;
  private swapSwitched = false;
  private meleeAttackTimer = 0;
  private meleeAttackDuration = 0.3;
  private meleeAttackHeavy = false;
  private meleeHitEvaluated = false;
  private isAds = false;
  private autoAdsHoldTimer = 0;
  private adsBlend = 0;
  private weaponKickZ = 0;
  private weaponKickRotX = 0;
  private walkBobTime = 0;
  private walkWeight = 0;
  private sprintBlend = 0;
  private isCurrentlySprinting = false;
  private lastStepSin = 0;
  private landingDip = 0;
  private idleBreathTime = 0;
  private deathElapsed = 0;
  private deathStartEye = PLAYER_EYE_HEIGHT;
  private deathRollDir = 1;

  // Match scores & feed
  private blueScore = 0;
  private redScore = 0;
  private timeRemaining = MATCH_DURATION_SECONDS;
  private killFeed: KillFeedEntry[] = [];
  private killFeedSeq = 1;

  // Inputs & FPS pacing
  private keys = new Set<string>();
  private firingHeld = false;
  private fireJustPressed = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private pointerLocked = false;
  private lastTime = performance.now();
  private lastRenderTime = performance.now();
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private frameId = 0;
  private disposed = false;
  private hudThrottle = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      72,
      window.innerWidth / window.innerHeight,
      0.04,
      300
    );
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Studio RoomEnvironment PMREM reflections for crisp metallic PBR guns & containers
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.62;
    pmrem.dispose();

    // Post-processing Bloom + Vignette + FXAA on GPU
    // Threshold = 1.18 ensures sunlit white roofs/walls NEVER glow — only true bright emissives & gunfire blasts bloom!
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.16,
        0.3,
        1.18
      );
      this.composer.addPass(this.bloomPass);

      this.vignettePass = new ShaderPass(VignetteShader);
      this.vignettePass.uniforms['offset'].value = 1.05;
      this.vignettePass.uniforms['darkness'].value = 0.78;
      this.composer.addPass(this.vignettePass);

      this.fxaaPass = new ShaderPass(FXAAShader);
      const pr = this.renderer.getPixelRatio();
      this.fxaaPass.material.uniforms['resolution'].value.set(
        1 / (window.innerWidth * pr),
        1 / (window.innerHeight * pr)
      );
      this.composer.addPass(this.fxaaPass);
    }

    // Lighting (low-angle directional sun for crisp long shadows + opposite cool sky bounce)
    this.hemiLight = new THREE.HemisphereLight(0x9ecaff, 0x7d6b52, 0.68);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.55);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 175;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.skyFillLight = new THREE.DirectionalLight(0x88b4e8, 0.38);
    this.skyFillLight.position.set(48, 22, -32);
    this.scene.add(this.skyFillLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.clouds = new CloudSystem();
    this.scene.add(this.clouds.group);
    this.botManager = new BotManager(this.scene, this.textures);
    this.botManager.setDifficulty(this.settings.botDifficulty);
    this.mouseSensitivity = this.settings.sensitivity * 0.001;
    this.supplyDrops = new SupplyDropManager(this.scene, this.textures);
    this.vfx = new VFXManager(this.scene);

    // Setup Lobby Showcase Pedestal + Operator Rig attached to camera
    this.lobbyTurntable = this.createLobbyPedestal();
    this.lobbyAnchor.add(this.lobbyTurntable);
    this.lobbyOperatorRig = buildLobbyOperatorRig(this.textures);
    this.lobbyAnchor.add(this.lobbyOperatorRig.root);
    this.lobbyAnchor.position.set(0, -0.82, -2.55);
    this.camera.add(this.lobbyAnchor);

    // Setup First-person Viewmodels attached to camera
    this.camera.add(this.viewModelRoot);
    this.buildAllViewWeapons();
    this.viewModelRoot.visible = false;

    // Load initial map & lobby showcase weapon
    this.loadMap(this.selectedMap);
    this.rebuildLobbyWeapon();
    this.applyGraphicsQuality(this.settings.graphicsQuality);

    this.bindEvents();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.startLoop();
  }

  private createLobbyPedestal(): THREE.Group {
    const g = new THREE.Group();
    const ringGeo = new THREE.TorusGeometry(0.58, 0.01, 8, 56);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf5b82e,
      transparent: true,
      opacity: 0.8,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.012;
    const discGeo = new THREE.CylinderGeometry(0.56, 0.62, 0.036, 40);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x111824,
      metalness: 0.85,
      roughness: 0.25,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -0.018;
    g.add(ring, disc);
    return g;
  }

  private buildAllViewWeapons(): void {
    for (const id of WEAPON_ORDER) {
      const built = buildWeaponModel(id, this.selectedSkin, this.textures, true);
      built.group.visible = false;
      this.viewModelRoot.add(built.group);
      this.viewWeapons[id] = built;
    }
    for (const mId of MELEE_ORDER) {
      const built = buildMeleeModel(mId, this.selectedSkin, this.textures, true);
      built.group.visible = false;
      this.viewModelRoot.add(built.group);
      this.viewMelees[mId] = built;
    }
    this.viewMedkit = buildMedkitModel(this.textures, true);
    this.viewMedkit.group.visible = false;
    this.viewModelRoot.add(this.viewMedkit.group);
  }

  public setLobbySlot(slot: 0 | 1): void {
    this.activeLobbySlot = slot;
    this.lobbyShowcaseMode = 'gun';
    this.selectedWeapon = this.loadoutWeapons[slot];
    if (this.phase === 'lobby') {
      this.rebuildLobbyWeapon();
    }
  }

  public setLoadoutWeapon(weaponId: WeaponId, slot: 0 | 1 = this.activeLobbySlot): void {
    const otherSlot: 0 | 1 = slot === 0 ? 1 : 0;
    if (this.loadoutWeapons[otherSlot] === weaponId) {
      // Auto-swap slots so the player always carries 2 distinct firearms into battle
      this.loadoutWeapons[otherSlot] = this.loadoutWeapons[slot];
    }
    this.loadoutWeapons[slot] = weaponId;
    this.selectedWeapon = weaponId;
    this.lobbyShowcaseMode = 'gun';
    this.activeWeapon = this.loadoutWeapons[0];
    if (this.phase === 'lobby') {
      this.rebuildLobbyWeapon();
    } else {
      this.switchToSlot(slot, true);
    }
  }

  public setWeapon(weaponId: WeaponId): void {
    this.setLoadoutWeapon(weaponId, this.activeLobbySlot);
  }

  public setMelee(meleeId: MeleeId): void {
    this.selectedMelee = meleeId;
    this.lobbyShowcaseMode = 'melee';
    if (this.phase === 'lobby') {
      this.rebuildLobbyWeapon();
    } else if (this.activeSlot === 2) {
      this.switchToSlot(2, true);
    }
  }

  public setSkin(skinId: SkinId): void {
    this.selectedSkin = skinId;
    if (this.lobbyWeapon) {
      applyWeaponSkin(this.lobbyWeapon, skinId, this.textures);
    }
    for (const id of WEAPON_ORDER) {
      const w = this.viewWeapons[id];
      if (w) applyWeaponSkin(w, skinId, this.textures);
    }
    for (const mId of MELEE_ORDER) {
      const m = this.viewMelees[mId];
      if (m) applyWeaponSkin(m, skinId, this.textures);
    }
  }

  public setMap(mapId: MapId): void {
    if (this.selectedMap === mapId && this.currentMap) return;
    this.selectedMap = mapId;
    this.loadMap(mapId);
  }

  public setMode(mode: GameMode): void {
    this.selectedMode = mode;
  }

  public setLobbyViewMode(mode: 'main' | 'loadout'): void {
    this.lobbyViewMode = mode;
    this.lobbyDragYaw = mode === 'main' ? 0.14 : 0;
    this.lobbyAnchor.rotation.y = this.lobbyDragYaw;
    if (this.phase === 'lobby') {
      this.rebuildLobbyWeapon();
    }
  }

  public addLobbyDragYaw(dx: number): void {
    if (this.phase !== 'lobby') return;
    this.lobbyDragYaw += dx * 0.0085;
  }

  private rebuildLobbyWeapon(): void {
    if (this.lobbyWeapon) {
      this.lobbyWeapon.group.removeFromParent();
      this.disposeModelGeometriesAndMaterials(this.lobbyWeapon.group);
      this.lobbyWeapon = null;
    }

    const built =
      this.lobbyShowcaseMode === 'melee'
        ? buildMeleeModel(this.selectedMelee, this.selectedSkin, this.textures, false)
        : buildWeaponModel(this.selectedWeapon, this.selectedSkin, this.textures, false);

    if (this.lobbyViewMode === 'main' && this.lobbyOperatorRig) {
      this.lobbyAnchor.position.set(0, -0.82, -2.55);
      this.lobbyTurntable.position.set(0, 0, 0);
      this.lobbyTurntable.scale.setScalar(1.0);
      this.lobbyOperatorRig.root.visible = true;
      this.lobbyOperatorRig.weaponAnchor.position.set(0.02, 0.21, 0.32);
      this.lobbyOperatorRig.weaponAnchor.rotation.set(0.08, 1.72, -0.06);

      if (this.lobbyShowcaseMode === 'melee') {
        const scale =
          this.selectedMelee === 'katana' ? 0.62 : this.selectedMelee === 'wrench' ? 0.88 : 0.95;
        built.group.scale.setScalar(scale);
        built.group.rotation.set(-0.35, -0.55, -0.35);
      } else {
        const scale =
          this.selectedWeapon === 'deagle'
            ? 1.05
            : this.selectedWeapon === 'awp'
              ? 0.72
              : this.selectedWeapon === 'shotgun'
                ? 0.82
                : 0.88;
        built.group.scale.setScalar(scale);
        built.group.rotation.set(0, 0, 0);
      }
      this.lobbyOperatorRig.weaponAnchor.add(built.group);
      this.lobbyWeapon = built;
      return;
    }

    // Dedicated Loadout preview stage (centered large weapon showcase)
    if (this.lobbyOperatorRig) {
      this.lobbyOperatorRig.root.visible = false;
    }
    this.lobbyAnchor.position.set(0.04, -0.02, -0.94);
    this.lobbyTurntable.position.set(0, -0.19, 0);
    this.lobbyTurntable.scale.setScalar(0.56);

    if (this.lobbyShowcaseMode === 'melee') {
      const scale =
        this.selectedMelee === 'katana' ? 0.68 : this.selectedMelee === 'wrench' ? 1.15 : 1.32;
      built.group.scale.setScalar(scale);
      built.group.rotation.y = Math.PI / 2.2;
      this.lobbyAnchor.add(built.group);
      this.lobbyWeapon = built;
      return;
    }

    const scale =
      this.selectedWeapon === 'deagle'
        ? 1.38
        : this.selectedWeapon === 'p90' || this.selectedWeapon === 'mp5'
          ? 1.06
          : this.selectedWeapon === 'awp'
            ? 0.78
            : this.selectedWeapon === 'shotgun'
              ? 0.88
              : 0.95;
    built.group.scale.setScalar(scale);
    built.group.rotation.y = Math.PI / 2.2;
    this.lobbyAnchor.add(built.group);
    this.lobbyWeapon = built;
  }

  private loadMap(mapId: MapId): void {
    if (this.currentMap) {
      this.scene.remove(this.currentMap.group);
      this.currentMap.dispose();
    }
    const cfg = MAPS[mapId];
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
    this.hemiLight.color.setHex(cfg.ambientSky);
    this.hemiLight.groundColor.setHex(cfg.ambientGround);
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.sunLight.position.set(...cfg.sunPosition);
    this.skyFillLight.color.setHex(cfg.ambientSky);
    this.skyFillLight.position.set(-cfg.sunPosition[0] * 0.75, 22, -cfg.sunPosition[2] * 0.75);

    this.currentMap = buildMap(mapId, this.textures);
    this.scene.add(this.currentMap.group);
    this.clouds.configureForMap(mapId);
    this.clouds.setQuality(this.settings.graphicsQuality);

    this.mapMeshesForRay = [];
    this.currentMap.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        this.mapMeshesForRay.push(obj);
      }
    });
  }

  public deployMatch(): void {
    if (!this.currentMap) return;
    this.sound.unlock();
    this.sound.playDeploy();

    this.phase = 'playing';
    this.callbacks.onPhaseChange('playing');

    this.lobbyAnchor.visible = false;
    this.viewModelRoot.visible = true;

    this.blueScore = 0;
    this.redScore = 0;
    this.playerKills = 0;
    this.playerDeaths = 0;
    this.timeRemaining = MATCH_DURATION_SECONDS;
    this.killFeed = [];
    this.vfx.clear();
    this.supplyDrops.reset();

    // Reset weapon ammo & medkit inventory
    for (const id of WEAPON_ORDER) {
      this.ammoState[id] = {
        mag: WEAPONS[id].magSize,
        reserve: WEAPONS[id].reserveAmmo,
      };
    }
    this.medkitCount = 0;
    this.isHealing = false;
    this.healTimer = 0;
    this.autoAdsHoldTimer = 0;
    this.nearbyCrate = null;
    this.nearbyLoot = null;
    this.isSwapping = false;
    this.isReloading = false;
    this.meleeAttackTimer = 0;
    this.meleeHitEvaluated = false;
    this.activeWeapon = this.loadoutWeapons[0];

    if (this.selectedMode === 'knives') {
      this.prevSlotBeforeMedkit = 2;
      this.switchToSlot(2, true);
    } else {
      this.prevSlotBeforeMedkit = 0;
      this.switchToSlot(0, true);
    }

    // Spawn player + AI bots
    this.spawnPlayer();
    this.botManager.spawnMatchBots(this.selectedMode, this.currentMap, this.settings.botDifficulty);

    this.requestLock();
    this.emitHud(true);
  }

  public returnToLobby(): void {
    this.exitLock();
    this.phase = 'lobby';
    this.lobbyViewMode = 'main';
    this.lobbyDragYaw = 0.14;
    this.lobbyAnchor.rotation.y = this.lobbyDragYaw;
    this.firingHeld = false;
    this.fireJustPressed = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.keys.clear();
    this.callbacks.onPhaseChange('lobby');
    this.botManager.disposeBots();
    this.supplyDrops.reset();
    this.vfx.clear();
    this.medkitCount = 0;
    this.isHealing = false;
    this.healTimer = 0;
    this.viewModelRoot.visible = false;
    this.lobbyAnchor.visible = true;
    this.isAds = false;
    this.autoAdsHoldTimer = 0;
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
    this.rebuildLobbyWeapon();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.callbacks.onPhaseChange('playing');
    this.requestLock();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.isAds = false;
    this.autoAdsHoldTimer = 0;
    this.firingHeld = false;
    this.fireJustPressed = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.keys.clear();
    this.exitLock();
    this.callbacks.onPhaseChange('paused');
  }

  public requestLock(): void {
    const el = this.renderer.domElement;
    if (document.pointerLockElement !== el && el.requestPointerLock) {
      try {
        const res = el.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Ignore on touch or restricted contexts
      }
    }
  }

  public exitLock(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  private loadSavedSettings(): GameSettings {
    const defaults: GameSettings = {
      graphicsQuality: 'high',
      targetFps: 120,
      sensitivity: 4.8,
      botDifficulty: 'normal',
      autoAdsOnFire: false,
    };
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        graphicsQuality: parsed.graphicsQuality ?? defaults.graphicsQuality,
        targetFps: parsed.targetFps ?? defaults.targetFps,
        sensitivity:
          typeof parsed.sensitivity === 'number'
            ? THREE.MathUtils.clamp(parsed.sensitivity, 1, 10)
            : defaults.sensitivity,
        botDifficulty: parsed.botDifficulty ?? defaults.botDifficulty,
        autoAdsOnFire: Boolean(parsed.autoAdsOnFire),
      };
    } catch {
      return defaults;
    }
  }

  private loadSavedHudLayout(): HudLayoutConfig {
    const copy: HudLayoutConfig = {
      stick: { ...DEFAULT_HUD_LAYOUT.stick },
      fire: { ...DEFAULT_HUD_LAYOUT.fire },
      ads: { ...DEFAULT_HUD_LAYOUT.ads },
      jump: { ...DEFAULT_HUD_LAYOUT.jump },
      crouch: { ...DEFAULT_HUD_LAYOUT.crouch },
      reload: { ...DEFAULT_HUD_LAYOUT.reload },
      heal: { ...DEFAULT_HUD_LAYOUT.heal },
      interact: { ...DEFAULT_HUD_LAYOUT.interact },
      slots: { ...DEFAULT_HUD_LAYOUT.slots },
    };
    try {
      const raw = localStorage.getItem(HUD_LAYOUT_STORAGE_KEY);
      if (!raw) return copy;
      const parsed = JSON.parse(raw) as Partial<Record<HudControlId, Partial<{ xPct: number; yPct: number; scale: number }>>>;
      (Object.keys(DEFAULT_HUD_LAYOUT) as HudControlId[]).forEach((id) => {
        const p = parsed[id];
        if (p && typeof p.xPct === 'number' && typeof p.yPct === 'number' && typeof p.scale === 'number') {
          copy[id] = {
            xPct: THREE.MathUtils.clamp(p.xPct, 4, 96),
            yPct: THREE.MathUtils.clamp(p.yPct, 8, 95),
            scale: THREE.MathUtils.clamp(p.scale, 0.65, 1.5),
          };
        }
      });
    } catch {
      // ignore invalid storage
    }
    return copy;
  }

  public getHudLayout(): HudLayoutConfig {
    return this.hudLayout;
  }

  public setHudLayout(layout: HudLayoutConfig): void {
    this.hudLayout = layout;
    try {
      localStorage.setItem(HUD_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // ignore quota errors
    }
  }

  public resetHudLayout(): HudLayoutConfig {
    const fresh: HudLayoutConfig = {
      stick: { ...DEFAULT_HUD_LAYOUT.stick },
      fire: { ...DEFAULT_HUD_LAYOUT.fire },
      ads: { ...DEFAULT_HUD_LAYOUT.ads },
      jump: { ...DEFAULT_HUD_LAYOUT.jump },
      crouch: { ...DEFAULT_HUD_LAYOUT.crouch },
      reload: { ...DEFAULT_HUD_LAYOUT.reload },
      heal: { ...DEFAULT_HUD_LAYOUT.heal },
      interact: { ...DEFAULT_HUD_LAYOUT.interact },
      slots: { ...DEFAULT_HUD_LAYOUT.slots },
    };
    this.setHudLayout(fresh);
    return fresh;
  }

  // Settings & Graphics Quality Management
  public updateSettings(partial: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.mouseSensitivity = this.settings.sensitivity * 0.001;
    if (partial.botDifficulty) {
      this.botManager.setDifficulty(partial.botDifficulty);
    }
    if (partial.graphicsQuality) {
      this.applyGraphicsQuality(partial.graphicsQuality);
    }
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore quota errors
    }
  }

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    const dpr = window.devicePixelRatio || 1;
    let targetRatio = 1;
    let shadowEnabled = false;
    let shadowSize = 1024;
    let bloomEnabled = false;
    let vignetteEnabled = false;
    let fxaaEnabled = false;

    // Keep exposure & environmentIntensity calibrated & consistent across ALL 4 levels
    // so textures stay rich and bright roofs/surfaces never blow out on High/Ultra.
    const exposure = 1.0;
    const envIntensity = 0.62;

    if (quality === 'low') {
      targetRatio = 0.85;
      shadowEnabled = false;
    } else if (quality === 'medium') {
      targetRatio = Math.min(dpr, 1.0);
      shadowEnabled = !this.isSoftwareGl;
      shadowSize = 1024;
      bloomEnabled = false;
      fxaaEnabled = false;
    } else if (quality === 'high') {
      targetRatio = Math.min(dpr, 1.5);
      shadowEnabled = !this.isSoftwareGl;
      shadowSize = 2048;
      bloomEnabled = true;
      vignetteEnabled = true;
      fxaaEnabled = true;
    } else {
      // Ultra
      targetRatio = Math.min(dpr, 2.0);
      shadowEnabled = !this.isSoftwareGl;
      shadowSize = 4096;
      bloomEnabled = true;
      vignetteEnabled = true;
      fxaaEnabled = true;
    }

    if (this.isSoftwareGl) {
      targetRatio = 1;
      shadowEnabled = false;
    }

    this.renderer.setPixelRatio(targetRatio);
    this.renderer.toneMappingExposure = exposure;
    this.scene.environmentIntensity = envIntensity;
    this.renderer.shadowMap.enabled = shadowEnabled;
    this.sunLight.castShadow = shadowEnabled;

    if (shadowEnabled && this.sunLight.shadow.mapSize.x !== shadowSize) {
      this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    if (this.composer) {
      this.composer.setPixelRatio(targetRatio);
      this.composer.setSize(window.innerWidth, window.innerHeight);
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = bloomEnabled;
      this.bloomPass.threshold = 1.18;
      this.bloomPass.radius = 0.3;
      this.bloomPass.strength = quality === 'ultra' ? 0.22 : 0.16;
    }
    if (this.vignettePass) {
      this.vignettePass.enabled = vignetteEnabled;
    }
    if (this.fxaaPass) {
      this.fxaaPass.enabled = fxaaEnabled;
      this.fxaaPass.material.uniforms['resolution'].value.set(
        1 / (window.innerWidth * targetRatio),
        1 / (window.innerHeight * targetRatio)
      );
    }
    this.clouds.setQuality(quality);
  }

  public setTargetFps(fps: TargetFps): void {
    this.settings.targetFps = fps;
  }

  // Touch / Mobile Input hooks
  public setTouchMove(nx: number, ny: number): void {
    this.touchMoveX = nx;
    this.touchMoveY = ny;
  }

  public addTouchLook(dx: number, dy: number): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    const zoomScale = this.isAds ? (this.activeWeapon === 'awp' ? 0.36 : 0.65) : 1.0;
    const sens = this.mouseSensitivity * 1.85 * zoomScale;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.42, 1.42);
  }

  public setTouchFire(active: boolean): void {
    if (active && !this.firingHeld) {
      this.fireJustPressed = true;
    }
    this.firingHeld = active;
  }

  public setTouchAds(active: boolean): void {
    if (this.phase !== 'playing') return;
    if (this.activeSlot === 2) {
      this.isAds = false;
      if (active) this.triggerMeleeAttack(true);
      return;
    }
    if (this.activeSlot === 3) {
      this.isAds = false;
      return;
    }
    if (active && !this.isReloading) this.isAds = true;
    else if (!active) this.isAds = false;
  }

  public toggleTouchAds(): void {
    if (this.phase !== 'playing') return;
    if (this.activeSlot === 2) {
      this.isAds = false;
      this.triggerMeleeAttack(true);
      return;
    }
    if (this.activeSlot === 3) {
      this.isAds = false;
      return;
    }
    this.isAds = !this.isAds;
  }

  public triggerJump(): void {
    if (this.phase === 'playing' && this.playerAlive) {
      this.jumpBufferTimer = 0.13;
    }
  }

  public triggerCrouchOrSlide(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;

    const movingForward =
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      this.touchMoveY < -0.35;
    const sprintingOrFast =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchMoveY < -0.75;

    if (
      this.isGrounded &&
      this.slideTimer <= 0 &&
      this.slideCooldown <= 0 &&
      (sprintingOrFast || movingForward)
    ) {
      this.slideTimer = PLAYER_SLIDE_DURATION;
      this.slideCooldown = 0.72;
      this.isCrouching = false;

      let f = 0;
      let r = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) r += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) r -= 1;
      f -= this.touchMoveY;
      r += this.touchMoveX;

      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this.slideDir.set(0, 0, 0).addScaledVector(_forward, f).addScaledVector(_right, r);
      if (this.slideDir.lengthSq() < 0.01) {
        this.slideDir.copy(_forward);
      } else {
        this.slideDir.normalize();
      }
      this.sound.playSlide();
      return;
    }

    this.isCrouching = !this.isCrouching;
  }

  public triggerReload(): void {
    if (
      this.phase !== 'playing' ||
      !this.playerAlive ||
      this.activeSlot === 2 ||
      this.activeSlot === 3 ||
      this.isReloading ||
      this.isSwapping
    ) {
      return;
    }
    const cfg = WEAPONS[this.activeWeapon];
    const ammo = this.ammoState[this.activeWeapon];
    if (ammo.mag >= cfg.magSize || ammo.reserve <= 0) return;
    this.isReloading = true;
    this.isAds = false;
    this.reloadTimer = cfg.reloadTime;
    this.sound.playReload(cfg.reloadTime);
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing' || !this.playerAlive || !this.currentMap) return;
    if (this.nearbyCrate) {
      this.supplyDrops.openCrate(
        this.nearbyCrate,
        this.currentMap,
        this.selectedMode,
        this.loadoutWeapons,
        this.sound
      );
      this.nearbyCrate = null;
      this.callbacks.onKillCallout('📦 جعبه تدارکات باز شد!', 0, true);
      return;
    }
    if (this.nearbyLoot) {
      this.pickupLoot(this.nearbyLoot);
      this.nearbyLoot = null;
    }
  }

  public triggerHeal(): void {
    if (
      this.phase !== 'playing' ||
      !this.playerAlive ||
      this.medkitCount <= 0 ||
      this.isHealing
    ) {
      return;
    }
    if (this.playerHealth >= this.playerMaxHealth) {
      this.callbacks.onKillCallout('💚 جان شما کامل است (۱۰۰ HP)', 0, false);
      return;
    }
    if (this.activeSlot !== 3) {
      this.switchToSlot(3, true);
    }
    this.isHealing = true;
    this.healTimer = MEDKIT_USE_DURATION;
    this.isAds = false;
    this.autoAdsHoldTimer = 0;
    this.sound.playMedkitHeal();
  }

  private pickupLoot(item: GroundLootItem): void {
    if (item.kind === 'medkit') {
      if (this.medkitCount >= MAX_MEDKITS) {
        this.callbacks.onKillCallout(`➕ ظرفیت جعبه درمان پر است (${MAX_MEDKITS}/${MAX_MEDKITS})`, 0, false);
        return;
      }
      this.medkitCount += 1;
      this.sound.playLootPickup();
      this.supplyDrops.removeLootItem(item);
      this.callbacks.onKillCallout('➕ جعبه درمان برداشته شد [کلید 4 یا H]', 0, true);
      return;
    }

    if (this.selectedMode === 'knives') return;

    if (item.kind === 'ammo' && item.weaponId) {
      const amt = item.ammoAmount ?? 30;
      this.ammoState[item.weaponId].reserve += amt;
      this.sound.playLootPickup();
      this.supplyDrops.removeLootItem(item);
      this.callbacks.onKillCallout(`🎯 خشاب ${WEAPONS[item.weaponId].name} (+${amt})`, 0, false);
      return;
    }

    if (item.kind === 'weapon' && item.weaponId) {
      const wId = item.weaponId;
      const existingIdx = this.loadoutWeapons.indexOf(wId);
      if (existingIdx === 0 || existingIdx === 1) {
        this.ammoState[wId].reserve += WEAPONS[wId].magSize * 2;
        this.switchToSlot(existingIdx as 0 | 1, true);
      } else {
        const targetSlot: 0 | 1 = this.activeSlot === 1 ? 1 : 0;
        this.loadoutWeapons[targetSlot] = wId;
        this.ammoState[wId] = {
          mag: WEAPONS[wId].magSize,
          reserve: Math.max(this.ammoState[wId].reserve, WEAPONS[wId].magSize * 3),
        };
        this.switchToSlot(targetSlot, true);
        this.callbacks.onLoadoutChanged?.();
      }
      this.sound.playLootPickup();
      this.supplyDrops.removeLootItem(item);
      this.callbacks.onKillCallout(`🔫 اسلحه ${WEAPONS[wId].name} تجهیز شد`, 0, true);
    }
  }

  private resetWeaponRigPose(wep: BuiltWeapon | undefined): void {
    if (!wep) return;
    wep.magMesh.visible = true;
    wep.magMesh.position.copy(wep.magRestPos);
    wep.magMesh.rotation.set(wep.magMesh.rotation.x, 0, 0);
    wep.leftHand.position.copy(wep.leftHandRestPos);
    wep.leftHand.rotation.set(0, 0, 0);
    wep.chargingHandle.position.z = wep.chargingRestZ;
  }

  private hideAllViewModels(): void {
    for (const wId of WEAPON_ORDER) {
      const m = this.viewWeapons[wId];
      if (m) {
        m.group.visible = false;
        this.resetWeaponRigPose(m);
      }
    }
    for (const mId of MELEE_ORDER) {
      const mm = this.viewMelees[mId];
      if (mm) {
        mm.group.visible = false;
        mm.leftHand.position.copy(mm.leftHandRestPos);
      }
    }
    if (this.viewMedkit) {
      this.viewMedkit.group.visible = false;
      this.viewMedkit.leftHand.position.copy(this.viewMedkit.leftHandRestPos);
    }
  }

  public switchToSlot(slot: 0 | 1 | 2 | 3, immediate = false): void {
    if (this.selectedMode === 'knives' && (slot === 0 || slot === 1)) return;
    if (slot === 3 && this.medkitCount <= 0) return;

    if (!immediate && slot === this.activeSlot && !this.isSwapping) return;
    if (!immediate && this.isSwapping && slot === this.swapTargetSlot) return;

    if (this.isReloading) {
      this.isReloading = false;
      this.reloadTimer = 0;
    }
    if (this.isHealing) {
      this.isHealing = false;
      this.healTimer = 0;
    }
    this.isAds = false;
    this.autoAdsHoldTimer = 0;
    this.meleeAttackTimer = 0;
    this.meleeHitEvaluated = false;

    if (slot !== 3) {
      this.prevSlotBeforeMedkit = slot;
    }

    if (immediate) {
      this.isSwapping = false;
      this.swapTimer = 0;
      this.swapSwitched = true;
      this.activeSlot = slot;
      if (slot === 0 || slot === 1) {
        this.activeWeapon = this.loadoutWeapons[slot];
      }
      this.fireCooldown = 0.15;
      this.hideAllViewModels();
      if (slot === 3) {
        if (this.viewMedkit) this.viewMedkit.group.visible = true;
      } else if (slot === 2) {
        const mm = this.viewMelees[this.selectedMelee];
        if (mm) mm.group.visible = true;
      } else {
        const w = this.viewWeapons[this.activeWeapon];
        if (w) w.group.visible = true;
      }
      return;
    }

    this.isSwapping = true;
    this.swapTimer = this.swapDuration;
    this.swapTargetSlot = slot;
    this.swapSwitched = false;
    this.fireCooldown = 0.25;
  }

  public switchActiveWeapon(id: WeaponId, immediate = false): void {
    const idx = this.loadoutWeapons.indexOf(id);
    if (idx !== 0 && idx !== 1) return;
    this.switchToSlot(idx as 0 | 1, immediate);
  }

  public toggleQuickSwap(): void {
    if (this.selectedMode === 'knives') {
      if (this.medkitCount > 0) {
        this.switchToSlot(this.activeSlot === 3 ? 2 : 3);
      }
      return;
    }
    const slots: Array<0 | 1 | 2 | 3> = this.medkitCount > 0 ? [0, 1, 2, 3] : [0, 1, 2];
    const curIdx = slots.indexOf(this.activeSlot);
    const nextSlot = slots[(curIdx + 1) % slots.length];
    this.switchToSlot(nextSlot);
  }

  private spawnPlayer(): void {
    if (!this.currentMap) return;
    const isTeamMode = this.selectedMode === 'tdm' || this.selectedMode === 'knives';
    const pool = isTeamMode ? this.currentMap.blueSpawns : this.currentMap.ffaSpawns;
    const spawn = pool[Math.floor(Math.random() * pool.length)];
    this.playerPos.copy(spawn);
    this.prevPlayerPos.copy(spawn);
    this.playerVelocity.set(0, 0, 0);
    this.airVel.set(0, 0, 0);
    this.playerVelY = 0;
    this.isGrounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpTakeoffSpring = 0;
    this.isCrouching = false;
    this.slideTimer = 0;
    this.walkWeight = 0;
    this.sprintBlend = 0;
    this.adsBlend = 0;
    this.autoAdsHoldTimer = 0;
    this.isHealing = false;
    this.healTimer = 0;
    this.cameraRoll = 0;
    this.landingDip = 0;
    this.deathElapsed = 0;
    this.currentEyeHeight = PLAYER_EYE_HEIGHT;
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
    this.viewModelRoot.position.set(0, 0, 0);
    this.viewModelRoot.rotation.set(0, 0, 0);
    this.playerHealth = this.playerMaxHealth;
    this.playerAlive = true;
    this.yaw = spawn.x < 0 ? -Math.PI / 2 : Math.PI / 2;
    this.pitch = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
  }

  private onContextMenu = (e: Event) => {
    e.preventDefault();
  };

  private onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = this.renderer.getPixelRatio();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.resolution.set(w, h);
    if (this.fxaaPass) {
      this.fxaaPass.material.uniforms['resolution'].value.set(1 / (w * pr), 1 / (h * pr));
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked && this.phase === 'playing') {
      this.firingHeld = false;
      this.isAds = false;
      this.autoAdsHoldTimer = 0;
    }
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.firingHeld = false;
    this.fireJustPressed = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.isAds = false;
    this.autoAdsHoldTimer = 0;
    this.callbacks.onScoreboardToggle(false);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);

    if (this.phase !== 'playing') return;

    if (e.code === 'Tab') {
      e.preventDefault();
      this.callbacks.onScoreboardToggle(true);
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyC' || e.code === 'ControlLeft') {
      if (!e.repeat) this.triggerCrouchOrSlide();
    } else if (e.code === 'KeyR') {
      this.triggerReload();
    } else if (e.code === 'KeyE' || e.code === 'KeyF') {
      if (!e.repeat) this.triggerInteract();
    } else if (e.code === 'KeyH') {
      if (!e.repeat) this.triggerHeal();
    } else if (e.code === 'Digit1') {
      this.switchToSlot(0);
    } else if (e.code === 'Digit2') {
      this.switchToSlot(1);
    } else if (e.code === 'Digit3') {
      this.switchToSlot(2);
    } else if (e.code === 'Digit4') {
      this.switchToSlot(3);
    } else if (e.code === 'KeyQ') {
      if (!e.repeat) this.toggleQuickSwap();
    } else if (e.code === 'KeyP') {
      if (!e.repeat) {
        e.preventDefault();
        this.pauseGame();
      }
    } else if (e.code === 'Escape') {
      if (!this.pointerLocked) {
        this.pauseGame();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'Tab') {
      e.preventDefault();
      this.callbacks.onScoreboardToggle(false);
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || !this.pointerLocked || !this.playerAlive) return;
    const sens = this.mouseSensitivity * (this.isAds ? (this.activeWeapon === 'awp' ? 0.38 : 0.7) : 1.0);
    this.yaw -= e.movementX * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.42, 1.42);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (!this.pointerLocked) {
      this.requestLock();
    }
    // Check both button and buttons bitmask so simultaneous LMB + RMB never drop
    if (e.button === 0 || (e.buttons & 1) !== 0) {
      if (!this.firingHeld) this.fireJustPressed = true;
      this.firingHeld = true;
    }
    if (e.button === 2 || (e.buttons & 2) !== 0) {
      if (this.activeSlot === 2) {
        this.isAds = false;
        this.triggerMeleeAttack(true);
      } else if (!this.isReloading) {
        this.isAds = true;
      }
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.firingHeld = false;
    else if (e.button === 2) this.isAds = false;
  };

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();

      if (!this.isSoftwareGl && this.settings.targetFps < 120) {
        const minInterval = 1000 / this.settings.targetFps;
        if (now - this.lastRenderTime < minInterval - 1.5) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
      }

      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      this.lastRenderTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.fpsFrames += 1;
      this.fpsAccum += rawDt;
      if (this.fpsAccum >= 0.4) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsFrames = 0;
        this.fpsAccum = 0;
      }

      this.update(dt);

      if (this.isSoftwareGl || !this.composer) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    this.clouds.update(dt, this.camera.position);

    if (this.phase === 'lobby') {
      this.updateLobby(dt);
      return;
    }
    if (this.phase !== 'playing') {
      return;
    }

    // Match timer
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.finishMatch();
      return;
    }

    // Player respawn & realistic death fall
    if (!this.playerAlive) {
      this.playerVelocity.set(0, 0, 0);
      this.updatePlayerDeath(dt);
      this.playerRespawnTimer -= dt;
      if (this.playerRespawnTimer <= 0) {
        this.spawnPlayer();
      }
    } else {
      this.prevPlayerPos.copy(this.playerPos);
      this.updatePlayerMovement(dt);
      if (dt > 0.001) {
        this.playerVelocity.set(
          (this.playerPos.x - this.prevPlayerPos.x) / dt,
          0,
          (this.playerPos.z - this.prevPlayerPos.z) / dt
        );
      }
      this.updateWeaponSystem(dt);
    }

    // Update Air-Drop Supply Crates & Ground Loot + Check Player Proximity
    if (this.currentMap) {
      this.supplyDrops.update(dt, this.currentMap, this.sound, (msg) =>
        this.callbacks.onKillCallout(msg, 0, true)
      );

      if (this.playerAlive) {
        this.nearbyCrate = this.supplyDrops.getNearestUnopenedCrate(this.playerPos, 3.2);
        this.nearbyLoot = this.supplyDrops.getNearestLoot(this.playerPos, 2.2);

        // Smart Auto-Pickup within 1.55m for Medkits & Matching Loadout Ammo
        if (this.nearbyLoot && !this.nearbyCrate) {
          const distSq =
            (this.nearbyLoot.position.x - this.playerPos.x) *
              (this.nearbyLoot.position.x - this.playerPos.x) +
            (this.nearbyLoot.position.z - this.playerPos.z) *
              (this.nearbyLoot.position.z - this.playerPos.z);
          if (distSq < 1.55 * 1.55) {
            if (this.nearbyLoot.kind === 'medkit' && this.medkitCount < MAX_MEDKITS) {
              this.pickupLoot(this.nearbyLoot);
              this.nearbyLoot = null;
            } else if (
              this.selectedMode !== 'knives' &&
              this.nearbyLoot.kind === 'ammo' &&
              this.nearbyLoot.weaponId &&
              this.loadoutWeapons.includes(this.nearbyLoot.weaponId)
            ) {
              this.pickupLoot(this.nearbyLoot);
              this.nearbyLoot = null;
            }
          }
        }
      } else {
        this.nearbyCrate = null;
        this.nearbyLoot = null;
      }

      const isTeamMode = this.selectedMode === 'tdm' || this.selectedMode === 'knives';
      const playerTeam: Team = isTeamMode ? 'blue' : 'ffa';
      const eyeWorld = _targetVec.set(
        this.playerPos.x,
        this.playerPos.y + this.currentEyeHeight,
        this.playerPos.z
      );
      this.botManager.update(
        dt,
        this.currentMap,
        eyeWorld,
        this.playerVelocity,
        this.playerAlive,
        playerTeam,
        this.selectedMode,
        this.loadoutWeapons,
        this.supplyDrops,
        this.vfx,
        this.sound,
        (dmg, attacker) => this.applyPlayerDamage(dmg, attacker),
        (killer, victim) => this.handleBotKilledBot(killer, victim)
      );
    }

    this.vfx.update(dt, this.camera.position);

    // Prune old kill feed entries (> 6.5s)
    const now = performance.now();
    if (this.killFeed.length > 0 && now - this.killFeed[0].timestamp > 6500) {
      this.killFeed = this.killFeed.filter((k) => now - k.timestamp <= 6500);
    }

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.05) {
      this.hudThrottle = 0;
      this.emitHud(false);
    }
  }

  private updateLobby(dt: number): void {
    this.lobbyOrbitAngle += dt * 0.14;
    this.lobbyIdleTime += dt;
    const radius = 22;
    this.camera.position.set(
      Math.cos(this.lobbyOrbitAngle) * radius,
      7.5,
      Math.sin(this.lobbyOrbitAngle) * radius
    );
    this.camera.lookAt(0, 2.2, 0);

    this.lobbyWeapon?.animate?.(this.lobbyIdleTime);

    if (this.lobbyViewMode === 'main') {
      this.lobbyOperatorRig?.updateIdle(this.lobbyIdleTime);
      this.lobbyAnchor.rotation.y = THREE.MathUtils.damp(
        this.lobbyAnchor.rotation.y,
        this.lobbyDragYaw,
        10,
        dt
      );
      if (this.lobbyWeapon) {
        this.lobbyWeapon.group.position.y = 0;
      }
    } else if (this.lobbyWeapon) {
      this.lobbyAnchor.rotation.y = THREE.MathUtils.damp(
        this.lobbyAnchor.rotation.y,
        this.lobbyDragYaw,
        10,
        dt
      );
      this.lobbyWeapon.group.rotation.y += dt * 0.55;
      this.lobbyWeapon.group.position.y = Math.sin(this.lobbyIdleTime * 2.1) * 0.015;
    }
  }

  private updatePlayerDeath(dt: number): void {
    this.deathElapsed += dt;
    const t = Math.min(1, this.deathElapsed / 0.56);
    const ease = 1 - Math.pow(1 - t, 2.5);
    const bounce = t > 0.7 ? Math.sin(((t - 0.7) / 0.3) * Math.PI) * 0.07 : 0;

    this.currentEyeHeight = THREE.MathUtils.lerp(
      this.deathStartEye,
      PLAYER_DEATH_EYE_HEIGHT,
      ease
    ) + bounce;

    this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
    this.camera.position.set(
      this.playerPos.x,
      this.playerPos.y + this.currentEyeHeight,
      this.playerPos.z
    );
    this.camera.rotation.set(
      THREE.MathUtils.clamp(this.pitch + 0.36 * ease, -1.48, 1.48),
      this.yaw + this.deathRollDir * 0.22 * ease,
      this.deathRollDir * 0.88 * ease,
      'YXZ'
    );

    if (Math.abs(this.camera.fov - 72) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 72, 8, dt);
      this.camera.updateProjectionMatrix();
    }

    // Weapon collapses down with the player
    this.viewModelRoot.position.y = -0.45 * ease;
    this.viewModelRoot.rotation.z = this.deathRollDir * 0.75 * ease;
    this.viewModelRoot.rotation.x = 0.45 * ease;
  }

  private updatePlayerMovement(dt: number): void {
    if (!this.currentMap) return;

    if (this.slideCooldown > 0) this.slideCooldown -= dt;
    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    const moveSpeedMult =
      this.activeSlot === 2
        ? MELEES[this.selectedMelee].moveSpeedMult
        : this.activeSlot === 3
          ? 1.12
          : WEAPONS[this.activeWeapon].moveSpeedMult;
    let sliding = this.slideTimer > 0;
    const sprinting =
      !sliding &&
      !this.isCrouching &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchMoveY < -0.75) &&
      (this.keys.has('KeyW') || this.touchMoveY < -0.2);
    this.isCurrentlySprinting = sprinting;

    let inputF = 0;
    let inputR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputR -= 1;

    inputF -= this.touchMoveY;
    inputR += this.touchMoveX;

    const len = Math.hypot(inputF, inputR);
    if (len > 1) {
      inputF /= len;
      inputR /= len;
    }

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const baseSpeed = this.isCrouching
      ? PLAYER_CROUCH_SPEED
      : sprinting
        ? PLAYER_SPRINT_SPEED
        : PLAYER_WALK_SPEED;
    const groundSpeed = baseSpeed * moveSpeedMult * (this.isAds ? 0.78 : 1.0);

    // Buffered + Coyote-time natural jump execution with Slide-Jump momentum carry
    if (this.jumpBufferTimer > 0 && (this.isGrounded || this.coyoteTimer > 0)) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.playerVelY = PLAYER_JUMP_VELOCITY;
      this.isGrounded = false;
      this.isCrouching = false;
      this.jumpTakeoffSpring = -0.058;
      this.sound.playJumpTakeoff();

      if (sliding) {
        const t = Math.max(0, this.slideTimer / PLAYER_SLIDE_DURATION);
        const slideSpeed = THREE.MathUtils.lerp(PLAYER_WALK_SPEED * 0.9, PLAYER_SLIDE_SPEED, t * t);
        this.airVel.copy(this.slideDir).multiplyScalar(slideSpeed * 0.94);
        this.slideTimer = 0;
        sliding = false;
      } else {
        this.airVel
          .set(0, 0, 0)
          .addScaledVector(_forward, inputF * groundSpeed)
          .addScaledVector(_right, inputR * groundSpeed);
      }
    }

    if (sliding) {
      this.slideTimer -= dt;
      const t = Math.max(0, this.slideTimer / PLAYER_SLIDE_DURATION);
      const slideSpeed = THREE.MathUtils.lerp(PLAYER_WALK_SPEED * 0.9, PLAYER_SLIDE_SPEED, t * t);
      this.playerPos.addScaledVector(this.slideDir, slideSpeed * dt);
      // Slight lateral steering during slide
      this.playerPos.addScaledVector(_right, inputR * 2.2 * dt);
    } else if (this.isGrounded) {
      this.playerPos.addScaledVector(_forward, inputF * groundSpeed * dt);
      this.playerPos.addScaledVector(_right, inputR * groundSpeed * dt);
      this.airVel
        .set(0, 0, 0)
        .addScaledVector(_forward, inputF * groundSpeed)
        .addScaledVector(_right, inputR * groundSpeed);
    } else {
      // Smooth mid-air momentum conservation + responsive air-strafe control
      this.airVel.multiplyScalar(Math.exp(-1.15 * dt));
      _targetVec
        .set(0, 0, 0)
        .addScaledVector(_forward, inputF)
        .addScaledVector(_right, inputR);
      if (_targetVec.lengthSq() > 0.001) {
        _targetVec.normalize();
        const maxAirSpeed = Math.max(PLAYER_SPRINT_SPEED * 1.12, this.airVel.length());
        this.airVel.addScaledVector(_targetVec, 13.5 * dt);
        if (this.airVel.length() > maxAirSpeed) {
          this.airVel.setLength(maxAirSpeed);
        }
      }
      this.playerPos.addScaledVector(this.airVel, dt);
    }

    // Gravity, vertical jump & realistic landing impact compression
    const wasGrounded = this.isGrounded;
    const prevVelY = this.playerVelY;
    this.playerVelY -= GRAVITY * dt;
    this.playerPos.y += this.playerVelY * dt;

    const bodyH =
      sliding
        ? PLAYER_SLIDE_HEIGHT + 0.25
        : this.isCrouching
          ? PLAYER_CROUCH_HEIGHT + 0.25
          : PLAYER_EYE_HEIGHT + 0.15;
    const { groundY } = resolveCircleMovement(
      this.playerPos,
      PLAYER_RADIUS,
      bodyH,
      this.currentMap.colliders,
      this.currentMap.worldBounds
    );

    if (this.playerPos.y <= groundY) {
      this.playerPos.y = groundY;
      this.playerVelY = 0;
      this.isGrounded = true;
      this.coyoteTimer = 0.12;
      if (!wasGrounded && prevVelY < -3.2) {
        this.landingDip = -Math.min(0.14, Math.abs(prevVelY) * 0.015);
        this.sound.playLandImpact();
      }
    } else {
      this.isGrounded = false;
    }

    this.landingDip = THREE.MathUtils.damp(this.landingDip, 0, 12, dt);
    this.jumpTakeoffSpring = THREE.MathUtils.damp(this.jumpTakeoffSpring, 0, 15, dt);

    // Smooth crouch / slide camera height
    const targetEye = sliding
      ? PLAYER_SLIDE_HEIGHT
      : this.isCrouching
        ? PLAYER_CROUCH_HEIGHT
        : PLAYER_EYE_HEIGHT;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEye, 16, dt);

    // Recoil recovery & camera shake decay
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 12, dt);
    this.recoilYaw = THREE.MathUtils.damp(this.recoilYaw, 0, 12, dt);
    this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 16, dt);

    // Realistic biomechanical gait: vertical heel-strike + lateral weight shift + step roll + synced footsteps
    const moving = len > 0.1 && this.isGrounded && !sliding;
    this.walkWeight = THREE.MathUtils.damp(this.walkWeight, moving ? 1 : 0, 11, dt);
    this.idleBreathTime += dt;

    if (moving) {
      const strideFreq = sprinting ? 13.8 : this.isCrouching ? 7.6 : 10.0;
      this.walkBobTime += dt * strideFreq;

      // Sync footstep sound precisely to bottom of each stride cycle
      const stepSin = Math.sin(this.walkBobTime);
      if (
        (this.lastStepSin < 0 && stepSin >= 0) ||
        (this.lastStepSin > 0 && stepSin <= 0)
      ) {
        this.sound.playFootstep(sprinting);
      }
      this.lastStepSin = stepSin;
    }

    const bobAtten = this.walkWeight * (1 - this.adsBlend * 0.82);
    const bobVertAmp = sprinting ? 0.095 : this.isCrouching ? 0.038 : 0.064;
    const bobVert = (Math.abs(Math.sin(this.walkBobTime)) - 0.5) * bobVertAmp * bobAtten;
    const bobHoriz = Math.cos(this.walkBobTime) * (sprinting ? 0.044 : 0.024) * bobAtten;
    const stepRoll = Math.sin(this.walkBobTime) * (sprinting ? 0.017 : 0.0085) * bobAtten;
    const stepPitch = Math.cos(this.walkBobTime * 2) * (sprinting ? 0.0085 : 0.004) * bobAtten;
    const strafeRoll = -inputR * 0.016 * (1 - this.adsBlend * 0.65);

    const targetRoll = sliding ? -0.075 : stepRoll + strafeRoll;
    this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 14, dt);

    const shakeX = (Math.random() - 0.5) * this.cameraShake;
    const shakeY = (Math.random() - 0.5) * this.cameraShake;

    this.camera.position.set(
      this.playerPos.x + _right.x * bobHoriz,
      this.playerPos.y + this.currentEyeHeight + this.landingDip + this.jumpTakeoffSpring + bobVert,
      this.playerPos.z + _right.z * bobHoriz
    );
    this.camera.rotation.set(
      THREE.MathUtils.clamp(this.pitch + this.recoilPitch + stepPitch + shakeY, -1.48, 1.48),
      this.yaw + this.recoilYaw + shakeX,
      this.cameraRoll,
      'YXZ'
    );
  }

  private updateWeaponSystem(dt: number): void {
    // Handle animated weapon/melee/medkit swap lifecycle
    if (this.isSwapping) {
      this.swapTimer -= dt;
      const swapProgress = THREE.MathUtils.clamp(1 - this.swapTimer / this.swapDuration, 0, 1);

      if (swapProgress >= 0.34 && !this.swapSwitched) {
        this.swapSwitched = true;
        this.activeSlot = this.swapTargetSlot;
        if (this.activeSlot === 0 || this.activeSlot === 1) {
          this.activeWeapon = this.loadoutWeapons[this.activeSlot];
        }
        this.hideAllViewModels();
        if (this.activeSlot === 3) {
          if (this.viewMedkit) this.viewMedkit.group.visible = true;
        } else if (this.activeSlot === 2) {
          const mm = this.viewMelees[this.selectedMelee];
          if (mm) mm.group.visible = true;
        } else {
          const w = this.viewWeapons[this.activeWeapon];
          if (w) w.group.visible = true;
        }
        this.sound.playWeaponEquip();
      }

      if (this.swapTimer <= 0) {
        this.isSwapping = false;
        this.swapTimer = 0;
        if (this.activeSlot === 0 || this.activeSlot === 1) {
          this.resetWeaponRigPose(this.viewWeapons[this.activeWeapon]);
        }
      }
    }

    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    // =================== MEDKIT EQUIPPED (SLOT 4) ===================
    if (this.activeSlot === 3) {
      this.isAds = false;
      this.autoAdsHoldTimer = 0;
      this.adsBlend = THREE.MathUtils.damp(this.adsBlend, 0, 14, dt);
      if (Math.abs(this.camera.fov - 72) > 0.02) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 72, 12, dt);
        this.camera.updateProjectionMatrix();
      }

      if (this.fireJustPressed) {
        this.fireJustPressed = false;
        this.triggerHeal();
      } else {
        this.fireJustPressed = false;
      }

      let healBob = 0;
      if (this.isHealing) {
        this.healTimer -= dt;
        const hpProgress = THREE.MathUtils.clamp(1 - this.healTimer / MEDKIT_USE_DURATION, 0, 1);
        healBob = Math.sin(hpProgress * Math.PI * 3) * 0.018;
        if (this.healTimer <= 0) {
          this.isHealing = false;
          this.healTimer = 0;
          this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + MEDKIT_HEAL_AMOUNT);
          this.medkitCount = Math.max(0, this.medkitCount - 1);
          this.sound.playLootPickup();
          this.callbacks.onKillCallout(`💚 +${MEDKIT_HEAL_AMOUNT} HP بازیابی شد`, 0, true);
          if (this.medkitCount <= 0) {
            const backSlot = this.selectedMode === 'knives' ? 2 : this.prevSlotBeforeMedkit;
            this.switchToSlot(backSlot, false);
          }
        }
      }

      if (this.viewMedkit) {
        this.viewMedkit.group.visible = true;
        const wAmp = this.walkWeight;
        const swayX = Math.cos(this.walkBobTime) * 0.016 * wAmp;
        const swayY = Math.abs(Math.sin(this.walkBobTime)) * 0.02 * wAmp;
        const breathY = Math.sin(this.idleBreathTime * 1.9) * 0.0025;

        this.viewMedkit.group.position.copy(this.viewMedkit.hipOffset);
        this.viewMedkit.group.position.x += swayX;
        this.viewMedkit.group.position.y -= swayY + breathY - this.landingDip * 0.25 - healBob;
        if (this.isHealing) {
          this.viewMedkit.group.position.z += 0.04;
          this.viewMedkit.group.position.y += 0.025;
        }
        this.viewMedkit.group.rotation.set(
          this.isHealing ? 0.14 : 0,
          this.isHealing ? Math.sin(this.idleBreathTime * 6) * 0.05 : 0,
          Math.sin(this.walkBobTime) * 0.03 * wAmp
        );
      }
      return;
    }

    // =================== MELEE EQUIPPED (SLOT 3) ===================
    if (this.activeSlot === 2) {
      this.isAds = false;
      this.autoAdsHoldTimer = 0;
      this.adsBlend = THREE.MathUtils.damp(this.adsBlend, 0, 14, dt);
      if (Math.abs(this.camera.fov - 72) > 0.02) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 72, 12, dt);
        this.camera.updateProjectionMatrix();
      }
      this.weaponKickZ = THREE.MathUtils.damp(this.weaponKickZ, 0, 16, dt);
      this.weaponKickRotX = THREE.MathUtils.damp(this.weaponKickRotX, 0, 14, dt);

      const wantsLightSwing = this.fireJustPressed || this.firingHeld;
      this.fireJustPressed = false;
      if (
        wantsLightSwing &&
        !this.isSwapping &&
        this.fireCooldown <= 0 &&
        this.meleeAttackTimer <= 0
      ) {
        this.triggerMeleeAttack(false);
      }

      // Advance swing & evaluate millimeter-exact hit on strike apex
      let swingP = 0;
      if (this.meleeAttackTimer > 0) {
        this.meleeAttackTimer -= dt;
        swingP = THREE.MathUtils.clamp(
          1 - this.meleeAttackTimer / Math.max(0.01, this.meleeAttackDuration),
          0,
          1
        );
        if (swingP >= 0.28 && !this.meleeHitEvaluated) {
          this.meleeHitEvaluated = true;
          this.evaluateMeleeHit();
        }
        if (this.meleeAttackTimer <= 0) {
          this.meleeAttackTimer = 0;
        }
      }

      const wantsTacSprint =
        this.isCurrentlySprinting &&
        this.walkWeight > 0.35 &&
        !this.isSwapping &&
        this.meleeAttackTimer <= 0;
      this.sprintBlend = THREE.MathUtils.damp(this.sprintBlend, wantsTacSprint ? 1 : 0, 10, dt);

      const viewMelee = this.viewMelees[this.selectedMelee];
      if (viewMelee) {
        viewMelee.group.visible = true;
        const wAmp = this.walkWeight;
        const swayX = Math.cos(this.walkBobTime) * (0.02 + this.sprintBlend * 0.024) * wAmp;
        const swayY = Math.abs(Math.sin(this.walkBobTime)) * (0.024 + this.sprintBlend * 0.026) * wAmp;
        const breathY = Math.sin(this.idleBreathTime * 1.9) * 0.0028;

        viewMelee.group.position.copy(viewMelee.hipOffset);
        viewMelee.group.position.x += swayX - 0.04 * this.sprintBlend;
        viewMelee.group.position.y -= swayY + breathY + 0.02 * this.sprintBlend - this.landingDip * 0.28;
        viewMelee.group.position.z += 0.02 * this.sprintBlend;

        const slideCant = this.slideTimer > 0 ? 0.32 : 0;
        const walkRoll = Math.sin(this.walkBobTime) * 0.044 * wAmp;
        const walkPitch = Math.cos(this.walkBobTime * 2) * 0.026 * wAmp;

        let extraRotX = 0;
        let extraRotY = 0;
        let extraRotZ = 0;

        if (this.isSwapping) {
          const sp = THREE.MathUtils.clamp(1 - this.swapTimer / this.swapDuration, 0, 1);
          if (sp < 0.34) {
            const down = sp / 0.34;
            const easeDown = down * down;
            viewMelee.group.position.y -= 0.34 * easeDown;
            extraRotX = -0.62 * easeDown;
            extraRotZ = 0.28 * easeDown;
          } else {
            const up = (sp - 0.34) / 0.66;
            const easeLift = 1 - Math.pow(1 - Math.min(1, up / 0.48), 3);
            viewMelee.group.position.y -= 0.34 * (1 - easeLift);
            extraRotX = -0.48 * (1 - easeLift) + Math.sin(up * Math.PI) * 0.14;
            extraRotZ = 0.35 * Math.sin(up * Math.PI);
          }
        } else if (this.meleeAttackTimer > 0) {
          // Crisp windup -> violent strike -> smooth recovery
          const lunge = swingP < 0.3 ? swingP / 0.3 : 1 - (swingP - 0.3) / 0.7;
          const easeStrike =
            swingP < 0.16
              ? -Math.sin((swingP / 0.16) * Math.PI * 0.5) * 0.35
              : swingP < 0.38
                ? THREE.MathUtils.lerp(-0.35, 1.0, (swingP - 0.16) / 0.22)
                : 1.0 - (swingP - 0.38) / 0.62;

          if (this.selectedMelee === 'knife') {
            if (this.meleeAttackHeavy) {
              // Heavy reverse-grip downward stab
              viewMelee.group.position.z -= 0.16 * lunge;
              viewMelee.group.position.x -= 0.08 * easeStrike;
              viewMelee.group.position.y += 0.04 * (1 - swingP) - 0.09 * Math.max(0, easeStrike);
              extraRotX = -0.78 * easeStrike;
              extraRotY = 0.42 * easeStrike;
              extraRotZ = 0.55 * easeStrike;
            } else {
              // Fast diagonal tactical slash
              viewMelee.group.position.z -= 0.13 * lunge;
              viewMelee.group.position.x -= 0.17 * easeStrike;
              viewMelee.group.position.y -= 0.05 * Math.max(0, easeStrike);
              extraRotX = -0.34 * easeStrike;
              extraRotY = 0.92 * easeStrike;
              extraRotZ = 0.85 * easeStrike;
            }
          } else if (this.selectedMelee === 'wrench') {
            // Heavy overhead industrial bash
            const mult = this.meleeAttackHeavy ? 1.25 : 1.0;
            viewMelee.group.position.z -= 0.14 * lunge;
            viewMelee.group.position.x -= 0.1 * easeStrike;
            viewMelee.group.position.y += 0.08 * Math.max(0, -easeStrike) - 0.12 * Math.max(0, easeStrike);
            extraRotX = -1.05 * easeStrike * mult;
            extraRotY = 0.48 * easeStrike;
            extraRotZ = 0.42 * easeStrike;
          } else {
            // Katana wide sweeping Iaido cleave
            if (this.meleeAttackHeavy) {
              viewMelee.group.position.z -= 0.19 * lunge;
              viewMelee.group.position.x -= 0.18 * easeStrike;
              viewMelee.group.position.y -= 0.12 * Math.max(0, easeStrike);
              extraRotX = -1.15 * easeStrike;
              extraRotY = 0.68 * easeStrike;
              extraRotZ = 0.72 * easeStrike;
            } else {
              viewMelee.group.position.z -= 0.15 * lunge;
              viewMelee.group.position.x -= 0.22 * easeStrike;
              viewMelee.group.position.y -= 0.04 * easeStrike;
              extraRotX = -0.38 * easeStrike;
              extraRotY = 1.15 * easeStrike;
              extraRotZ = 1.02 * easeStrike;
            }
          }
        }

        viewMelee.group.rotation.set(
          extraRotX + walkPitch + 0.1 * this.sprintBlend,
          extraRotY + 0.36 * this.sprintBlend,
          extraRotZ + slideCant + walkRoll - 0.18 * this.sprintBlend
        );
      }
      return;
    }

    // =================== FIREARM EQUIPPED (SLOT 1 / 2) ===================
    const cfg = WEAPONS[this.activeWeapon];
    const ammo = this.ammoState[this.activeWeapon];
    const viewWep = this.viewWeapons[this.activeWeapon];

    // Reload timer
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const needed = cfg.magSize - ammo.mag;
        const transfer = Math.min(needed, ammo.reserve);
        ammo.mag += transfer;
        ammo.reserve -= transfer;
        this.isReloading = false;
        this.resetWeaponRigPose(viewWep);
      }
    }

    // Firing check (blocked while swapping or reloading)
    const wantsFire = cfg.automatic ? this.firingHeld : this.fireJustPressed;
    this.fireJustPressed = false;

    // Auto-ADS on Fire (when enabled in settings)
    if (this.settings.autoAdsOnFire && !this.isReloading && !this.isSwapping) {
      if (wantsFire || (this.firingHeld && !cfg.automatic)) {
        this.autoAdsHoldTimer = cfg.automatic ? 0.16 : 0.34;
      }
    }
    if (this.autoAdsHoldTimer > 0) {
      this.autoAdsHoldTimer = Math.max(0, this.autoAdsHoldTimer - dt);
    }

    const allowAds =
      (this.isAds || (this.settings.autoAdsOnFire && this.autoAdsHoldTimer > 0)) &&
      !this.isReloading &&
      !this.isSwapping;

    if (wantsFire && !this.isReloading && !this.isSwapping && this.fireCooldown <= 0) {
      if (ammo.mag > 0) {
        this.firePlayerWeapon(allowAds);
      } else {
        this.fireCooldown = 0.35;
        this.sound.playEmptyClick();
        if (ammo.reserve > 0) this.triggerReload();
      }
    }

    // Smooth ADS FOV & Viewmodel positioning (coupled smoothstep curve for sniper scope lift + zoom)
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, allowAds ? 1 : 0, cfg.adsSpeed, dt);
    const adsEase = this.adsBlend * this.adsBlend * (3 - 2 * this.adsBlend);
    const smoothFov = THREE.MathUtils.lerp(72, cfg.adsFov, adsEase);
    if (Math.abs(this.camera.fov - smoothFov) > 0.02) {
      this.camera.fov = smoothFov;
      this.camera.updateProjectionMatrix();
    }

    this.weaponKickZ = THREE.MathUtils.damp(this.weaponKickZ, 0, 16, dt);
    this.weaponKickRotX = THREE.MathUtils.damp(this.weaponKickRotX, 0, 14, dt);

    const wantsTacSprint =
      this.isCurrentlySprinting &&
      this.walkWeight > 0.35 &&
      !this.firingHeld &&
      !allowAds &&
      !this.isReloading &&
      !this.isSwapping &&
      this.fireCooldown <= 0;
    this.sprintBlend = THREE.MathUtils.damp(this.sprintBlend, wantsTacSprint ? 1 : 0, 10, dt);

    if (viewWep) {
      viewWep.animate?.(this.idleBreathTime);

      // Hide 3D gun smoothly once AWP scope eye-relief meets the camera lens
      const hideForScope = cfg.isSniperScope && this.adsBlend > 0.78 && !this.isSwapping;
      viewWep.group.visible = !hideForScope;

      const wAmp = this.walkWeight * (1 - this.adsBlend * 0.88);
      const swayX = Math.cos(this.walkBobTime) * (0.019 + this.sprintBlend * 0.025) * wAmp;
      const swayY = Math.abs(Math.sin(this.walkBobTime)) * (0.022 + this.sprintBlend * 0.026) * wAmp;
      const breathY = Math.sin(this.idleBreathTime * 1.9) * 0.0026 * (1 - this.adsBlend * 0.75);
      const airLagY = !this.isGrounded
        ? THREE.MathUtils.clamp(-this.playerVelY * 0.0038, -0.028, 0.022) * (1 - this.adsBlend * 0.7)
        : 0;

      viewWep.group.position.lerpVectors(viewWep.hipOffset, viewWep.adsOffset, this.adsBlend);
      viewWep.group.position.x += swayX - 0.055 * this.sprintBlend;
      viewWep.group.position.y -=
        swayY + breathY + 0.034 * this.sprintBlend - this.landingDip * 0.28 - airLagY;
      viewWep.group.position.z += this.weaponKickZ + 0.024 * this.sprintBlend;

      const slideCant = this.slideTimer > 0 && !allowAds ? 0.34 : 0;
      const walkRoll = Math.sin(this.walkBobTime) * 0.042 * wAmp;
      const walkPitch = Math.cos(this.walkBobTime * 2) * 0.025 * wAmp;

      let extraRotX = 0;
      let extraRotY = 0;
      let extraRotZ = 0;

      if (this.isSwapping) {
        const sp = THREE.MathUtils.clamp(1 - this.swapTimer / this.swapDuration, 0, 1);
        if (sp < 0.34) {
          // Lower current gun cleanly
          const down = sp / 0.34;
          const easeDown = down * down;
          viewWep.group.position.y -= 0.34 * easeDown;
          viewWep.group.position.z += 0.06 * easeDown;
          extraRotX = -0.62 * easeDown;
          extraRotZ = 0.25 * easeDown;
          viewWep.leftHand.position.copy(viewWep.leftHandRestPos);
          viewWep.chargingHandle.position.z = viewWep.chargingRestZ;
        } else {
          // Bring new gun up & animate left hand pulling the charging handle / bolt
          const up = (sp - 0.34) / 0.66;
          const lift = Math.min(1, up / 0.36);
          const easeLift = 1 - Math.pow(1 - lift, 3);
          viewWep.group.position.y -= 0.34 * (1 - easeLift);
          extraRotX = -0.45 * (1 - easeLift) + Math.sin(up * Math.PI) * 0.08;
          extraRotY = 0.22 * Math.sin(up * Math.PI);
          extraRotZ = 0.32 * Math.sin(up * Math.PI);

          // Left hand reaches up to charging handle -> pulls back -> releases -> back to foregrip
          if (up < 0.28) {
            const k = up / 0.28;
            viewWep.leftHand.position.lerpVectors(
              viewWep.leftHandRestPos,
              viewWep.chargingHandOffset,
              k
            );
            viewWep.chargingHandle.position.z = viewWep.chargingRestZ;
          } else if (up < 0.56) {
            const pull = (up - 0.28) / 0.28;
            const pullZ = pull * 0.056;
            viewWep.chargingHandle.position.z = viewWep.chargingRestZ + pullZ;
            viewWep.leftHand.position.copy(viewWep.chargingHandOffset);
            viewWep.leftHand.position.z += pullZ;
          } else if (up < 0.72) {
            const snap = 1 - (up - 0.56) / 0.16;
            const pullZ = snap * 0.056;
            viewWep.chargingHandle.position.z = viewWep.chargingRestZ + pullZ;
            viewWep.leftHand.position.copy(viewWep.chargingHandOffset);
            viewWep.leftHand.position.z += pullZ * 0.6;
          } else {
            const ret = (up - 0.72) / 0.28;
            viewWep.chargingHandle.position.z = viewWep.chargingRestZ;
            viewWep.leftHand.position.lerpVectors(
              viewWep.chargingHandOffset,
              viewWep.leftHandRestPos,
              ret
            );
          }
        }
      } else if (this.isReloading) {
        // Multi-stage visible hand magazine swap + charging handle rack
        const p = THREE.MathUtils.clamp(1 - this.reloadTimer / cfg.reloadTime, 0, 1);
        const cant = Math.sin(p * Math.PI);
        viewWep.group.position.x -= 0.03 * cant;
        viewWep.group.position.y -= 0.015 * cant;
        extraRotX = 0.18 * cant;
        extraRotY = 0.32 * cant;
        extraRotZ = 0.36 * cant;

        const magGrabPos = _targetVec.set(
          viewWep.magRestPos.x - 0.018,
          viewWep.magRestPos.y - 0.068,
          viewWep.magRestPos.z
        );
        const magOutY = viewWep.magRestPos.y - 0.19;

        if (p < 0.16) {
          // Stage 1: Left hand leaves foregrip and grips magazine
          const k = p / 0.16;
          viewWep.leftHand.position.lerpVectors(viewWep.leftHandRestPos, magGrabPos, k);
          viewWep.magMesh.visible = true;
          viewWep.magMesh.position.copy(viewWep.magRestPos);
          viewWep.chargingHandle.position.z = viewWep.chargingRestZ;
        } else if (p < 0.42) {
          // Stage 2: Pull empty magazine out downward
          const k = (p - 0.16) / 0.26;
          const drop = k * k;
          viewWep.magMesh.visible = p < 0.38;
          viewWep.magMesh.position.set(
            viewWep.magRestPos.x,
            THREE.MathUtils.lerp(viewWep.magRestPos.y, magOutY, drop),
            viewWep.magRestPos.z
          );
          viewWep.leftHand.position.set(
            magGrabPos.x,
            THREE.MathUtils.lerp(magGrabPos.y, magOutY - 0.055, drop),
            magGrabPos.z
          );
          viewWep.chargingHandle.position.z = viewWep.chargingRestZ;
        } else if (p < 0.68) {
          // Stage 3: Bring fresh magazine up and lock into magwell
          const k = (p - 0.42) / 0.26;
          const ease = 1 - Math.pow(1 - k, 2.5);
          viewWep.magMesh.visible = p > 0.45;
          viewWep.magMesh.position.set(
            viewWep.magRestPos.x,
            THREE.MathUtils.lerp(magOutY, viewWep.magRestPos.y, ease),
            viewWep.magRestPos.z
          );
          viewWep.leftHand.position.set(
            magGrabPos.x,
            THREE.MathUtils.lerp(magOutY - 0.055, magGrabPos.y, ease),
            magGrabPos.z
          );
          viewWep.chargingHandle.position.z = viewWep.chargingRestZ;
        } else if (p < 0.88) {
          // Stage 4: Left hand reaches up and racks charging handle / bolt
          viewWep.magMesh.visible = true;
          viewWep.magMesh.position.copy(viewWep.magRestPos);
          const r = (p - 0.68) / 0.2;
          if (r < 0.38) {
            const k = r / 0.38;
            viewWep.leftHand.position.lerpVectors(magGrabPos, viewWep.chargingHandOffset, k);
            viewWep.chargingHandle.position.z = viewWep.chargingRestZ;
          } else if (r < 0.72) {
            const pull = (r - 0.38) / 0.34;
            const pullZ = pull * 0.056;
            viewWep.chargingHandle.position.z = viewWep.chargingRestZ + pullZ;
            viewWep.leftHand.position.copy(viewWep.chargingHandOffset);
            viewWep.leftHand.position.z += pullZ;
          } else {
            const snap = 1 - (r - 0.72) / 0.28;
            const pullZ = snap * 0.056;
            viewWep.chargingHandle.position.z = viewWep.chargingRestZ + pullZ;
            viewWep.leftHand.position.copy(viewWep.chargingHandOffset);
            viewWep.leftHand.position.z += pullZ * 0.5;
          }
        } else {
          // Stage 5: Left hand returns cleanly to foregrip
          viewWep.magMesh.visible = true;
          viewWep.magMesh.position.copy(viewWep.magRestPos);
          viewWep.chargingHandle.position.z = viewWep.chargingRestZ;
          const k = (p - 0.88) / 0.12;
          viewWep.leftHand.position.lerpVectors(
            viewWep.chargingHandOffset,
            viewWep.leftHandRestPos,
            k
          );
        }
      } else {
        // Ready idle/walk pose
        viewWep.magMesh.visible = true;
        viewWep.magMesh.position.copy(viewWep.magRestPos);
        viewWep.leftHand.position.copy(viewWep.leftHandRestPos);
        viewWep.chargingHandle.position.z = viewWep.chargingRestZ;
      }

      viewWep.group.rotation.set(
        this.weaponKickRotX + extraRotX + walkPitch + 0.12 * this.sprintBlend,
        extraRotY + 0.44 * this.sprintBlend,
        extraRotZ + slideCant + walkRoll - 0.22 * this.sprintBlend
      );
    }
  }

  public triggerMeleeAttack(heavy: boolean): void {
    if (
      this.phase !== 'playing' ||
      !this.playerAlive ||
      this.activeSlot !== 2 ||
      this.isSwapping ||
      this.fireCooldown > 0 ||
      this.meleeAttackTimer > 0
    ) {
      return;
    }
    const cfg = MELEES[this.selectedMelee];
    this.meleeAttackHeavy = heavy;
    this.meleeAttackDuration = heavy ? 0.42 : 0.29;
    this.meleeAttackTimer = this.meleeAttackDuration;
    this.fireCooldown = heavy ? cfg.heavyCooldown : cfg.cooldown;
    this.meleeHitEvaluated = false;
    this.sound.playMeleeSwing(this.selectedMelee, heavy);
  }

  private evaluateMeleeHit(): void {
    const cfg = MELEES[this.selectedMelee];
    const botHitboxes = this.botManager.getAllHitboxes();
    this.hitTargets.length = 0;
    for (let i = 0; i < botHitboxes.length; i++) this.hitTargets.push(botHitboxes[i]);
    for (let i = 0; i < this.mapMeshesForRay.length; i++) this.hitTargets.push(this.mapMeshesForRay[i]);

    // Millimeter-exact reach check along camera center line — NO forgiving sphere padding!
    // If target is even 1 millimeter beyond cfg.reach, raycast returns empty and deals ZERO damage.
    _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    this.shotRaycaster.near = 0.05;
    this.shotRaycaster.far = cfg.reach;
    this.shotRaycaster.set(this.camera.position, _rayDir);

    const hits = this.shotRaycaster.intersectObjects(this.hitTargets, false);
    if (hits.length === 0) return;

    const hit = hits[0];
    if (hit.distance > cfg.reach) return;

    const normal = hit.face ? hit.face.normal.clone() : new THREE.Vector3(0, 1, 0);
    const botId = hit.object.userData?.botId as string | undefined;
    const part = hit.object.userData?.part as 'head' | 'body' | undefined;

    if (botId) {
      const bot = this.botManager.findBot(botId);
      const isTeamMode = this.selectedMode === 'tdm' || this.selectedMode === 'knives';
      const isEnemy = bot && (!isTeamMode || bot.team !== 'blue');
      if (bot && isEnemy && bot.alive) {
        const headshot = part === 'head';
        const baseDmg = this.meleeAttackHeavy ? cfg.heavyDamage : cfg.damage;
        const dmg = Math.round(baseDmg * (headshot ? cfg.headshotMultiplier : 1));
        this.vfx.spawnImpact(hit.point, normal, true);

        const res = this.botManager.damageBot(bot, dmg, 'blue', this.playerPos);
        this.sound.playMeleeHit(this.selectedMelee, headshot ? 'head' : 'flesh');
        this.sound.playHitmarker(headshot, res.killed);
        this.callbacks.onHitmarker(headshot, res.killed);
        this.cameraShake = this.meleeAttackHeavy ? 0.022 : 0.012;

        if (res.killed) {
          this.playerKills += 1;
          this.sound.playDeathGroan(bot.position.distanceTo(this.camera.position));
          if (isTeamMode) this.blueScore += 1;
          else this.blueScore = Math.max(this.blueScore, this.playerKills);

          this.pushKillFeed(
            this.playerName,
            isTeamMode ? 'blue' : 'ffa',
            bot.name,
            bot.team,
            this.selectedMelee,
            headshot
          );
          this.callbacks.onKillCallout(
            headshot ? `${cfg.name} HEADSHOT!` : `${cfg.name} KILL`,
            headshot ? 160 : 125,
            headshot
          );
          this.checkScoreVictory();
        }
        return;
      }
    }

    // Wall / hard obstacle hit within exact reach
    this.vfx.spawnImpact(hit.point, normal, false);
    this.sound.playMeleeHit(this.selectedMelee, 'wall');
    this.cameraShake = 0.006;
  }

  private firePlayerWeapon(effectiveAds = this.isAds): void {
    const cfg = WEAPONS[this.activeWeapon];
    const ammo = this.ammoState[this.activeWeapon];
    const viewWep = this.viewWeapons[this.activeWeapon];

    ammo.mag -= 1;
    this.fireCooldown = 60 / cfg.rpm;

    // Recoil + visual kick
    this.recoilPitch += cfg.recoilPitch * (effectiveAds ? 0.65 : 1.0);
    this.recoilYaw += (Math.random() - 0.5) * cfg.recoilYaw;
    const isMythic = this.activeWeapon === 'ak47_mythic';
    const heavyKick = this.activeWeapon === 'awp' || this.activeWeapon === 'shotgun';
    const medKick =
      this.activeWeapon === 'deagle' ||
      this.activeWeapon === 'ak47' ||
      this.activeWeapon === 'ak47_mythic';
    this.weaponKickZ = heavyKick ? 0.11 : medKick ? 0.072 : 0.044;
    this.weaponKickRotX = heavyKick ? 0.18 : medKick ? 0.12 : 0.062;
    this.cameraShake = heavyKick ? 0.025 : medKick ? 0.015 : 0.0075;

    this.sound.playShot(this.activeWeapon, 1.0);

    if (viewWep) {
      viewWep.muzzleAnchor.getWorldPosition(_muzzlePos);
      if (!cfg.isSniperScope || this.adsBlend < 0.78) {
        _forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
        this.vfx.spawnMuzzleFlash(_muzzlePos, _forward, isMythic ? 'mythic' : 'standard');
      }
      viewWep.ejectAnchor.getWorldPosition(_ejectPos);
      _right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
      _up.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      this.vfx.spawnShellCasing(_ejectPos, _right, _up);
    } else {
      _muzzlePos.copy(this.camera.position);
    }

    const botHitboxes = this.botManager.getAllHitboxes();
    this.hitTargets.length = 0;
    for (let i = 0; i < botHitboxes.length; i++) this.hitTargets.push(botHitboxes[i]);
    for (let i = 0; i < this.mapMeshesForRay.length; i++) this.hitTargets.push(this.mapMeshesForRay[i]);

    const spread = effectiveAds ? cfg.adsSpread : cfg.hipSpread;
    const pellets = cfg.pellets ?? 1;

    this.shotRaycaster.near = 0.1;
    this.shotRaycaster.far = cfg.range;

    const isTeamMode = this.selectedMode === 'tdm' || this.selectedMode === 'knives';
    const botDmgTotals = new Map<BotAgent, { dmg: number; headshot: boolean }>();
    let anyHeadshot = false;
    let anyKilled = false;

    for (let p = 0; p < pellets; p++) {
      _rayDir.set(
        (Math.random() - 0.5) * spread,
        (Math.random() - 0.5) * spread,
        -1
      );
      _rayDir.normalize().applyQuaternion(this.camera.quaternion);
      this.shotRaycaster.set(this.camera.position, _rayDir);

      const hits = this.shotRaycaster.intersectObjects(this.hitTargets, false);
      if (hits.length > 0) {
        const hit = hits[0];
        const botId = hit.object.userData?.botId as string | undefined;
        const part = hit.object.userData?.part as 'head' | 'body' | undefined;

        this.vfx.spawnTracer(_muzzlePos, hit.point, isMythic ? 'mythic' : false);
        const normal = hit.face ? hit.face.normal.clone() : new THREE.Vector3(0, 1, 0);

        if (botId) {
          const bot = this.botManager.findBot(botId);
          const isEnemy = bot && (!isTeamMode || bot.team !== 'blue');
          if (bot && isEnemy) {
            const headshot = part === 'head';
            const dmg = Math.round(cfg.damage * (headshot ? cfg.headshotMultiplier : 1));
            this.vfx.spawnImpact(hit.point, normal, true, isMythic ? 'mythic' : 'standard');
            const prev = botDmgTotals.get(bot);
            if (prev) {
              prev.dmg += dmg;
              prev.headshot = prev.headshot || headshot;
            } else {
              botDmgTotals.set(bot, { dmg, headshot });
            }
            continue;
          }
        }
        this.vfx.spawnImpact(hit.point, normal, false, isMythic ? 'mythic' : 'standard');
      } else {
        const farEnd = this.camera.position.clone().addScaledVector(_rayDir, 60);
        this.vfx.spawnTracer(_muzzlePos, farEnd, isMythic ? 'mythic' : false);
      }
    }

    if (botDmgTotals.size > 0) {
      for (const [bot, info] of botDmgTotals) {
        if (!bot.alive) continue;
        const res = this.botManager.damageBot(
          bot,
          info.dmg,
          'blue',
          this.playerPos,
          isMythic ? 'diamond' : 'normal'
        );
        if (info.headshot) anyHeadshot = true;
        if (res.killed) {
          anyKilled = true;
          this.playerKills += 1;
          if (isMythic) {
            this.vfx.spawnDiamondShatter(bot.position);
            this.sound.playCrystalShatter();
          } else {
            this.sound.playDeathGroan(bot.position.distanceTo(this.camera.position));
          }
          if (isTeamMode) this.blueScore += 1;
          else this.blueScore = Math.max(this.blueScore, this.playerKills);

          this.pushKillFeed(
            this.playerName,
            isTeamMode ? 'blue' : 'ffa',
            bot.name,
            bot.team,
            this.activeWeapon,
            info.headshot
          );
          this.callbacks.onKillCallout(
            isMythic
              ? info.headshot
                ? '💎 MYTHIC HEADSHOT SHATTER!'
                : '💎 CRYSTAL SHATTER KILL!'
              : info.headshot
                ? 'HEADSHOT KILL!'
                : `ELIMINATED ${bot.name}`,
            info.headshot ? 150 : 100,
            info.headshot
          );
        }
      }
      this.sound.playBulletBodyImpact(anyHeadshot);
      this.sound.playHitmarker(anyHeadshot, anyKilled);
      this.callbacks.onHitmarker(anyHeadshot, anyKilled);
      if (anyKilled) this.checkScoreVictory();
    }
  }

  private applyPlayerDamage(amount: number, attacker: BotAgent): void {
    if (!this.playerAlive || this.phase !== 'playing') return;
    this.playerHealth = Math.max(0, this.playerHealth - amount);
    this.cameraShake = 0.022;
    this.sound.playHurt();
    this.callbacks.onDamageFlash();

    if (this.playerHealth <= 0) {
      this.playerAlive = false;
      this.playerDeaths += 1;
      this.playerRespawnTimer = 3.0;
      this.deathElapsed = 0;
      this.deathStartEye = this.currentEyeHeight;
      this.deathRollDir = Math.random() > 0.5 ? 1 : -1;
      this.isAds = false;
      this.autoAdsHoldTimer = 0;
      this.isHealing = false;
      this.healTimer = 0;
      this.firingHeld = false;
      this.sound.playDeathGroan(0);
      attacker.kills += 1;

      const isTeamMode = this.selectedMode === 'tdm' || this.selectedMode === 'knives';
      if (isTeamMode) {
        this.redScore += 1;
      }
      this.pushKillFeed(
        attacker.name,
        attacker.team,
        this.playerName,
        isTeamMode ? 'blue' : 'ffa',
        attacker.holdingMelee ? attacker.meleeId : attacker.weapon,
        false
      );
      this.checkScoreVictory();
    }
  }

  private handleBotKilledBot(killer: BotAgent, victim: BotAgent): void {
    const isTeamMode = this.selectedMode === 'tdm' || this.selectedMode === 'knives';
    if (isTeamMode) {
      if (killer.team === 'blue') this.blueScore += 1;
      else if (killer.team === 'red') this.redScore += 1;
    } else {
      this.redScore = Math.max(this.redScore, killer.kills);
    }

    this.pushKillFeed(
      killer.name,
      killer.team,
      victim.name,
      victim.team,
      killer.holdingMelee ? killer.meleeId : killer.weapon,
      false
    );
    this.checkScoreVictory();
  }

  private pushKillFeed(
    killerName: string,
    killerTeam: Team,
    victimName: string,
    victimTeam: Team,
    weaponId: WeaponId | MeleeId,
    headshot: boolean
  ): void {
    this.killFeed.push({
      id: this.killFeedSeq++,
      killerName,
      killerTeam,
      victimName,
      victimTeam,
      weaponId,
      headshot,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) {
      this.killFeed.shift();
    }
  }

  private checkScoreVictory(): void {
    const target = GAME_MODES[this.selectedMode].targetScore;
    const isTeamMode = this.selectedMode === 'tdm' || this.selectedMode === 'knives';
    if (isTeamMode) {
      if (this.blueScore >= target || this.redScore >= target) {
        this.finishMatch();
      }
    } else {
      const topBotKills = this.botManager.bots.reduce((m, b) => Math.max(m, b.kills), 0);
      if (this.playerKills >= target || topBotKills >= target) {
        this.finishMatch();
      }
    }
  }

  private finishMatch(): void {
    if (this.phase === 'gameover') return;
    this.phase = 'gameover';
    this.isAds = false;
    this.autoAdsHoldTimer = 0;
    this.isHealing = false;
    this.firingHeld = false;
    this.fireJustPressed = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.keys.clear();
    this.exitLock();

    const isTeamMode = this.selectedMode === 'tdm' || this.selectedMode === 'knives';
    let victory = false;
    if (isTeamMode) {
      victory = this.blueScore >= this.redScore;
    } else {
      const topBot = this.botManager.bots.reduce((m, b) => Math.max(m, b.kills), 0);
      victory = this.playerKills >= topBot;
    }

    this.sound.playMatchEnd(victory);
    const snap = this.buildSnapshot();
    this.callbacks.onPhaseChange('gameover');
    this.callbacks.onMatchEnd(victory, snap);
  }

  private buildSnapshot(): HudSnapshot {
    const cfg = WEAPONS[this.activeWeapon];
    const ammo = this.ammoState[this.activeWeapon];
    const modeCfg = GAME_MODES[this.selectedMode];
    const isTeamMode = this.selectedMode === 'tdm' || this.selectedMode === 'knives';

    const scoreboard: ScoreboardEntry[] = [
      {
        id: 'player',
        name: this.playerName,
        team: (isTeamMode ? 'blue' : 'ffa') as Team,
        kills: this.playerKills,
        deaths: this.playerDeaths,
        isPlayer: true,
      },
      ...this.botManager.bots.map((b) => ({
        id: b.id,
        name: b.name,
        team: b.team,
        kills: b.kills,
        deaths: b.deaths,
        isPlayer: false,
      })),
    ].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);

    const topFfaBot = this.botManager.bots.reduce((m, b) => Math.max(m, b.kills), 0);

    let nearbyInteractPrompt: string | null = null;
    let nearbyInteractKind: 'crate' | 'weapon' | 'ammo' | 'medkit' | null = null;
    if (this.nearbyCrate) {
      nearbyInteractPrompt = '📦 باز کردن جعبه تدارکات [E]';
      nearbyInteractKind = 'crate';
    } else if (this.nearbyLoot) {
      nearbyInteractPrompt = `${this.nearbyLoot.labelFa} • برداشتن [E]`;
      nearbyInteractKind = this.nearbyLoot.kind;
    }

    return {
      health: this.playerHealth,
      maxHealth: this.playerMaxHealth,
      ammoInMag: ammo.mag,
      ammoReserve: ammo.reserve,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - this.reloadTimer / cfg.reloadTime : 0,
      isSwapping: this.isSwapping,
      activeSlot: this.activeSlot,
      activeWeapon: this.activeWeapon,
      activeMelee: this.selectedMelee,
      isMeleeEquipped: this.activeSlot === 2,
      isMedkitEquipped: this.activeSlot === 3,
      medkitCount: this.medkitCount,
      maxMedkits: MAX_MEDKITS,
      isHealing: this.isHealing,
      healProgress: this.isHealing ? 1 - this.healTimer / MEDKIT_USE_DURATION : 0,
      meleeReachMeters: MELEES[this.selectedMelee].reach,
      loadoutWeapons: [...this.loadoutWeapons],
      isAds: this.isAds || (this.settings.autoAdsOnFire && this.autoAdsHoldTimer > 0),
      adsBlend: this.adsBlend,
      isSliding: this.slideTimer > 0,
      currentFps: this.currentFps,
      blueScore: isTeamMode ? this.blueScore : this.playerKills,
      redScore: isTeamMode ? this.redScore : topFfaBot,
      targetScore: modeCfg.targetScore,
      timeRemaining: this.timeRemaining,
      gameMode: this.selectedMode,
      playerKills: this.playerKills,
      playerDeaths: this.playerDeaths,
      playerName: this.playerName,
      isDead: !this.playerAlive,
      respawnTimer: Math.max(0, this.playerRespawnTimer),
      crosshairSpread:
        this.activeSlot === 2
          ? this.meleeAttackTimer > 0
            ? 20
            : 8
          : this.activeSlot === 3
            ? 6
            : this.isAds || (this.settings.autoAdsOnFire && this.autoAdsHoldTimer > 0)
              ? 4
              : this.firingHeld
                ? 24
                : 12,
      pointerLocked: this.pointerLocked,
      nearbyInteractPrompt,
      nearbyInteractKind,
      mapBounds: this.currentMap?.worldBounds ?? { minX: -36, maxX: 36, minZ: -24, maxZ: 24 },
      playerPos: { x: this.playerPos.x, z: this.playerPos.z, yaw: this.yaw },
      radarEntities: this.botManager.bots
        .filter((b) => b.alive)
        .map((b) => ({
          x: b.position.x,
          z: b.position.z,
          yaw: b.yaw,
          team: b.team,
          isFriendly: isTeamMode && b.team === 'blue',
        })),
      supplyDropsOnRadar: this.supplyDrops.getRadarMarkers(),
      killFeed: [...this.killFeed],
      scoreboard,
    };
  }

  private emitHud(force: boolean): void {
    void force;
    this.callbacks.onHudUpdate(this.buildSnapshot());
  }

  private disposeModelGeometriesAndMaterials(root: THREE.Object3D): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);

    if (this.lobbyWeapon) {
      this.disposeModelGeometriesAndMaterials(this.lobbyWeapon.group);
      this.lobbyWeapon = null;
    }
    this.lobbyOperatorRig?.dispose();
    this.botManager.disposeBots();
    this.supplyDrops.dispose();
    this.vfx.dispose();
    this.currentMap?.dispose();
    this.clouds.dispose();
    this.textures.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
