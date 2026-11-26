import * as THREE from 'three';

export type WeaponId =
  | 'm4a1'
  | 'ak47'
  | 'ak47_mythic'
  | 'mp5'
  | 'p90'
  | 'shotgun'
  | 'awp'
  | 'deagle';
export type MeleeId = 'knife' | 'wrench' | 'katana';
export type SkinId = 'matte_black' | 'gold' | 'red_tiger' | 'cyber_neon';
export type MapId = 'nuketown' | 'cargo' | 'killhouse' | 'bazaar';
export type GameMode = 'deathmatch' | 'tdm' | 'knives';
export type Team = 'blue' | 'red' | 'ffa';
export type GamePhase = 'lobby' | 'playing' | 'paused' | 'gameover';

export interface WeaponStats {
  damage: number;
  fireRate: number;
  accuracy: number;
  mobility: number;
}

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  categoryFa: string;
  descriptionFa: string;
  rarity?: 'standard' | 'mythic';
  slot: 1 | 2 | 3;
  damage: number;
  headshotMultiplier: number;
  rpm: number;
  automatic: boolean;
  pellets?: number;
  magSize: number;
  reserveAmmo: number;
  reloadTime: number; // seconds
  adsFov: number;
  adsSpeed: number;
  moveSpeedMult: number;
  hipSpread: number;
  adsSpread: number;
  recoilPitch: number;
  recoilYaw: number;
  range: number;
  isSniperScope: boolean;
  stats: WeaponStats;
}

export interface MeleeConfig {
  id: MeleeId;
  name: string;
  nameFa: string;
  categoryFa: string;
  descriptionFa: string;
  damage: number;
  heavyDamage: number;
  headshotMultiplier: number;
  cooldown: number;
  heavyCooldown: number;
  reach: number; // exact max hit distance in meters (1mm farther = miss)
  moveSpeedMult: number;
  stats: {
    damage: number;
    speed: number;
    reach: number;
    mobility: number;
  };
}

export interface SkinConfig {
  id: SkinId;
  nameFa: string;
  nameEn: string;
  swatchColor: string;
  accentColor: string;
}

export interface MapConfig {
  id: MapId;
  nameEn: string;
  nameFa: string;
  subtitleFa: string;
  skyTop: number;
  skyBottom: number;
  fogColor: number;
  fogDensity: number;
  ambientSky: number;
  ambientGround: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isRamp?: boolean;
  rampAxis?: 'x' | 'z';
  rampSlope?: 1 | -1;
  hollowUnder?: boolean;
}

export interface MapBuildResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  blueSpawns: THREE.Vector3[];
  redSpawns: THREE.Vector3[];
  ffaSpawns: THREE.Vector3[];
  waypoints: THREE.Vector3[];
  coverPoints: THREE.Vector3[];
  worldBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  dispose: () => void;
}

export interface KillFeedEntry {
  id: number;
  killerName: string;
  killerTeam: Team;
  victimName: string;
  victimTeam: Team;
  weaponId: WeaponId | MeleeId;
  headshot: boolean;
  timestamp: number;
}

export interface ScoreboardEntry {
  id: string;
  name: string;
  team: Team;
  kills: number;
  deaths: number;
  isPlayer: boolean;
}

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type TargetFps = 30 | 60 | 90 | 120;
export type BotDifficulty = 'easy' | 'normal' | 'hard' | 'veteran';

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  targetFps: TargetFps;
  sensitivity: number; // 1.0 - 10.0
  botDifficulty: BotDifficulty;
  autoAdsOnFire: boolean;
}

export type HudControlId =
  | 'stick'
  | 'fire'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'heal'
  | 'interact'
  | 'slots';

export interface HudControlPlacement {
  xPct: number; // center X % (0-100)
  yPct: number; // center Y % (0-100)
  scale: number; // 0.65 - 1.5
}

export type HudLayoutConfig = Record<HudControlId, HudControlPlacement>;

export type LootKind = 'weapon' | 'ammo' | 'medkit';

export interface SupplyDropRadarMarker {
  x: number;
  z: number;
  state: 'falling' | 'landed' | 'opened';
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  ammoInMag: number;
  ammoReserve: number;
  isReloading: boolean;
  reloadProgress: number;
  isSwapping: boolean;
  activeSlot: 0 | 1 | 2 | 3;
  activeWeapon: WeaponId;
  activeMelee: MeleeId;
  isMeleeEquipped: boolean;
  isMedkitEquipped: boolean;
  medkitCount: number;
  maxMedkits: number;
  isHealing: boolean;
  healProgress: number;
  meleeReachMeters: number;
  loadoutWeapons: [WeaponId, WeaponId];
  isAds: boolean;
  adsBlend: number;
  isSliding: boolean;
  currentFps: number;
  blueScore: number;
  redScore: number;
  targetScore: number;
  timeRemaining: number;
  gameMode: GameMode;
  playerKills: number;
  playerDeaths: number;
  playerName: string;
  isDead: boolean;
  respawnTimer: number;
  crosshairSpread: number;
  pointerLocked: boolean;
  nearbyInteractPrompt: string | null;
  nearbyInteractKind: 'crate' | 'weapon' | 'ammo' | 'medkit' | null;
  mapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  playerPos: { x: number; z: number; yaw: number };
  radarEntities: Array<{
    x: number;
    z: number;
    yaw: number;
    team: Team;
    isFriendly: boolean;
  }>;
  supplyDropsOnRadar: SupplyDropRadarMarker[];
  killFeed: KillFeedEntry[];
  scoreboard: ScoreboardEntry[];
}
