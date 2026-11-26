import {
  BotDifficulty,
  GameMode,
  GraphicsQuality,
  HudControlId,
  HudLayoutConfig,
  MapConfig,
  MapId,
  MeleeConfig,
  MeleeId,
  SkinConfig,
  SkinId,
  TargetFps,
  WeaponConfig,
  WeaponId,
} from './types';

export const MEDKIT_HEAL_AMOUNT = 65;
export const MEDKIT_USE_DURATION = 1.25;
export const MAX_MEDKITS = 3;

export const DEFAULT_HUD_LAYOUT: HudLayoutConfig = {
  stick: { xPct: 14, yPct: 75, scale: 1 },
  fire: { xPct: 86, yPct: 72, scale: 1 },
  ads: { xPct: 75, yPct: 68, scale: 1 },
  jump: { xPct: 91, yPct: 56, scale: 1 },
  crouch: { xPct: 80, yPct: 84, scale: 1 },
  reload: { xPct: 70, yPct: 82, scale: 1 },
  heal: { xPct: 50, yPct: 66, scale: 1 },
  interact: { xPct: 50, yPct: 56, scale: 1 },
  slots: { xPct: 50, yPct: 89, scale: 1 },
};

export const HUD_CONTROL_LABELS: Record<HudControlId, string> = {
  stick: 'جوی‌استیک حرکت',
  fire: 'دکمه شلیک (FIRE)',
  ads: 'نشانه / ایم (ADS)',
  jump: 'دکمه پرش (JUMP)',
  crouch: 'اسلاید / نشستن',
  reload: 'تعویض خشاب (RELOAD)',
  heal: 'افزایش HP (درمان)',
  interact: 'باز کردن جعبه / برداشتن',
  slots: 'نوار اسلحه و HP',
};

export const PLAYER_EYE_HEIGHT = 1.72;
export const PLAYER_CROUCH_HEIGHT = 1.08;
export const PLAYER_SLIDE_HEIGHT = 0.78;
export const PLAYER_DEATH_EYE_HEIGHT = 0.32;
export const PLAYER_RADIUS = 0.42;
export const PLAYER_WALK_SPEED = 7.6;
export const PLAYER_SPRINT_SPEED = 11.4;
export const PLAYER_CROUCH_SPEED = 4.8;
export const PLAYER_SLIDE_SPEED = 15.6;
export const PLAYER_SLIDE_DURATION = 0.56;
export const PLAYER_JUMP_VELOCITY = 8.2;
export const GRAVITY = 21.5;
export const MATCH_DURATION_SECONDS = 480; // 8 minutes

export const GRAPHICS_PRESETS: Array<{ id: GraphicsQuality; nameFa: string; descFa: string }> = [
  { id: 'low', nameFa: 'کم', descFa: 'حداکثر فریم‌ریت و ابرهای سبک' },
  { id: 'medium', nameFa: 'متوسط', descFa: 'سایه‌های استاندارد و ابرهای آسمان' },
  { id: 'high', nameFa: 'زیاد', descFa: 'سایه‌های نرم، HDR و ابرهای حجمی' },
  { id: 'ultra', nameFa: 'خیلی زیاد', descFa: 'سایه 4K، ابرهای متراکم و Bloom' },
];

export const FPS_OPTIONS: TargetFps[] = [30, 60, 90, 120];

export interface BotDifficultyConfig {
  id: BotDifficulty;
  nameFa: string;
  nameEn: string;
  descFa: string;
  reactionTime: number;
  aimSpreadMult: number;
  hitAccuracyMult: number;
  turnSpeed: number;
  moveSpeedMult: number;
  evadeChance: number;
  slideChance: number;
  crouchPeekChance: number;
  leadTarget: number;
  burstMax: number;
  memoryDuration: number;
  visionRange: number;
}

export const BOT_DIFFICULTY_ORDER: BotDifficulty[] = ['easy', 'normal', 'hard', 'veteran'];

export const BOT_DIFFICULTY_CONFIGS: Record<BotDifficulty, BotDifficultyConfig> = {
  easy: {
    id: 'easy',
    nameFa: 'آسان',
    nameEn: 'RECRUIT',
    descFa: 'واکنش آرام و دقت پایین‌تر برای تمرین',
    reactionTime: 0.56,
    aimSpreadMult: 1.55,
    hitAccuracyMult: 0.52,
    turnSpeed: 5.5,
    moveSpeedMult: 0.88,
    evadeChance: 0.12,
    slideChance: 0.0,
    crouchPeekChance: 0.08,
    leadTarget: 0.0,
    burstMax: 3,
    memoryDuration: 2.2,
    visionRange: 38,
  },
  normal: {
    id: 'normal',
    nameFa: 'متوسط',
    nameEn: 'REGULAR',
    descFa: 'نبرد متعادل با پناهگیری و حرکت تاکتیکی',
    reactionTime: 0.3,
    aimSpreadMult: 1.0,
    hitAccuracyMult: 0.88,
    turnSpeed: 8.8,
    moveSpeedMult: 1.0,
    evadeChance: 0.35,
    slideChance: 0.14,
    crouchPeekChance: 0.25,
    leadTarget: 0.35,
    burstMax: 5,
    memoryDuration: 3.8,
    visionRange: 48,
  },
  hard: {
    id: 'hard',
    nameFa: 'سخت',
    nameEn: 'HARDENED',
    descFa: 'دقت بالا، اسلاید فرار و تعقیب هوشمند',
    reactionTime: 0.18,
    aimSpreadMult: 0.65,
    hitAccuracyMult: 1.18,
    turnSpeed: 12.2,
    moveSpeedMult: 1.12,
    evadeChance: 0.62,
    slideChance: 0.34,
    crouchPeekChance: 0.52,
    leadTarget: 0.72,
    burstMax: 7,
    memoryDuration: 5.2,
    visionRange: 56,
  },
  veteran: {
    id: 'veteran',
    nameFa: 'حرفه‌ای',
    nameEn: 'VETERAN',
    descFa: 'واکنش برق‌آسا، پیش‌بینی حرکت و تیراندازی مرگبار',
    reactionTime: 0.11,
    aimSpreadMult: 0.42,
    hitAccuracyMult: 1.44,
    turnSpeed: 16.0,
    moveSpeedMult: 1.2,
    evadeChance: 0.85,
    slideChance: 0.52,
    crouchPeekChance: 0.72,
    leadTarget: 0.96,
    burstMax: 9,
    memoryDuration: 6.8,
    visionRange: 64,
  },
};

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  m4a1: {
    id: 'm4a1',
    name: 'M4A1',
    categoryFa: 'تفنگ تهاجمی',
    descriptionFa: 'تعادل عالی بین قدرت، دقت و سرعت شلیک همراه با دوربین رفلکس هولوگرافیک.',
    slot: 1,
    damage: 27,
    headshotMultiplier: 1.8,
    rpm: 690,
    automatic: true,
    magSize: 30,
    reserveAmmo: 150,
    reloadTime: 1.75,
    adsFov: 52,
    adsSpeed: 12,
    moveSpeedMult: 1.0,
    hipSpread: 0.022,
    adsSpread: 0.0024,
    recoilPitch: 0.016,
    recoilYaw: 0.0085,
    range: 135,
    isSniperScope: false,
    stats: { damage: 72, fireRate: 78, accuracy: 84, mobility: 76 },
  },
  ak47: {
    id: 'ak47',
    name: 'AK-47',
    categoryFa: 'رایفل سنگین',
    descriptionFa: 'کالیبر ۷.۶۲ با قدرت تخریب بسیار بالا، خشاب موزی و لگد کنترل‌شدنی.',
    slot: 1,
    damage: 35,
    headshotMultiplier: 1.9,
    rpm: 560,
    automatic: true,
    magSize: 30,
    reserveAmmo: 150,
    reloadTime: 1.9,
    adsFov: 52,
    adsSpeed: 11,
    moveSpeedMult: 0.96,
    hipSpread: 0.028,
    adsSpread: 0.0032,
    recoilPitch: 0.022,
    recoilYaw: 0.012,
    range: 140,
    isSniperScope: false,
    stats: { damage: 85, fireRate: 66, accuracy: 76, mobility: 71 },
  },
  ak47_mythic: {
    id: 'ak47_mythic',
    name: 'AK-47 RADIANCE',
    categoryFa: 'رایفل متیک • MYTHIC',
    descriptionFa: 'نسخه افسانه‌ای متیک با هسته پلاسمای بنفش، خشاب کریستالی الماس‌گون، رگبار تقویت‌شده و انفجار کریستالی دشمنان.',
    rarity: 'mythic',
    slot: 1,
    damage: 42,
    headshotMultiplier: 2.0,
    rpm: 620,
    automatic: true,
    magSize: 38,
    reserveAmmo: 190,
    reloadTime: 1.65,
    adsFov: 50,
    adsSpeed: 13,
    moveSpeedMult: 0.99,
    hipSpread: 0.02,
    adsSpread: 0.0018,
    recoilPitch: 0.017,
    recoilYaw: 0.0085,
    range: 150,
    isSniperScope: false,
    stats: { damage: 94, fireRate: 76, accuracy: 88, mobility: 78 },
  },
  mp5: {
    id: 'mp5',
    name: 'MP5',
    categoryFa: 'مسلسل دستی SMG',
    descriptionFa: 'نرخ شلیک بالا و تحرک فوق‌العاده با صداخفه‌کن تاکتیکی برای نبردهای نزدیک.',
    slot: 2,
    damage: 21,
    headshotMultiplier: 1.65,
    rpm: 900,
    automatic: true,
    magSize: 35,
    reserveAmmo: 175,
    reloadTime: 1.45,
    adsFov: 58,
    adsSpeed: 15,
    moveSpeedMult: 1.12,
    hipSpread: 0.017,
    adsSpread: 0.0042,
    recoilPitch: 0.0115,
    recoilYaw: 0.01,
    range: 88,
    isSniperScope: false,
    stats: { damage: 58, fireRate: 92, accuracy: 72, mobility: 94 },
  },
  p90: {
    id: 'p90',
    name: 'P90 PDW',
    categoryFa: 'مسلسل تاکتیکی SMG',
    descriptionFa: 'طراحی بول‌پاپ ارگونومیک با خشاب ۵۰ تیری و سرعت شلیک رگبار فوق‌العاده.',
    slot: 2,
    damage: 19,
    headshotMultiplier: 1.6,
    rpm: 980,
    automatic: true,
    magSize: 50,
    reserveAmmo: 200,
    reloadTime: 1.65,
    adsFov: 58,
    adsSpeed: 15,
    moveSpeedMult: 1.14,
    hipSpread: 0.015,
    adsSpread: 0.0048,
    recoilPitch: 0.01,
    recoilYaw: 0.011,
    range: 82,
    isSniperScope: false,
    stats: { damage: 54, fireRate: 98, accuracy: 70, mobility: 96 },
  },
  shotgun: {
    id: 'shotgun',
    name: 'M870 TAC',
    categoryFa: 'شاتگان پامپ‌اکشن',
    descriptionFa: 'شلیک ۸ ساچمه همزمان با قدرت نابودکننده در درگیری‌های داخل ساختمان و نزدیک.',
    slot: 2,
    damage: 18,
    headshotMultiplier: 1.5,
    rpm: 76,
    automatic: false,
    pellets: 8,
    magSize: 8,
    reserveAmmo: 40,
    reloadTime: 2.05,
    adsFov: 60,
    adsSpeed: 13,
    moveSpeedMult: 1.04,
    hipSpread: 0.088,
    adsSpread: 0.056,
    recoilPitch: 0.048,
    recoilYaw: 0.018,
    range: 38,
    isSniperScope: false,
    stats: { damage: 96, fireRate: 30, accuracy: 48, mobility: 84 },
  },
  awp: {
    id: 'awp',
    name: 'AWP',
    categoryFa: 'تک‌تیرانداز',
    descriptionFa: 'تخریب مرگبار تک‌تیر با دوربین زوم نرم و حرفه‌ای برای حذف اهداف دوربرد.',
    slot: 3,
    damage: 98,
    headshotMultiplier: 2.0,
    rpm: 52,
    automatic: false,
    magSize: 5,
    reserveAmmo: 30,
    reloadTime: 2.45,
    adsFov: 22,
    adsSpeed: 7.5,
    moveSpeedMult: 0.85,
    hipSpread: 0.065,
    adsSpread: 0.0004,
    recoilPitch: 0.055,
    recoilYaw: 0.018,
    range: 210,
    isSniperScope: true,
    stats: { damage: 99, fireRate: 24, accuracy: 97, mobility: 54 },
  },
  deagle: {
    id: 'deagle',
    name: 'DESERT EAGLE',
    categoryFa: 'کلت کمری سنگین',
    descriptionFa: 'تپانچه کالیبر ۵۰ بسیار سریع با جابجایی فوری، دقت بالا و هدشات مرگبار.',
    slot: 2,
    damage: 52,
    headshotMultiplier: 2.0,
    rpm: 240,
    automatic: false,
    magSize: 7,
    reserveAmmo: 49,
    reloadTime: 1.25,
    adsFov: 62,
    adsSpeed: 18,
    moveSpeedMult: 1.18,
    hipSpread: 0.018,
    adsSpread: 0.0018,
    recoilPitch: 0.032,
    recoilYaw: 0.012,
    range: 95,
    isSniperScope: false,
    stats: { damage: 86, fireRate: 52, accuracy: 86, mobility: 99 },
  },
};

export const WEAPON_ORDER: WeaponId[] = [
  'm4a1',
  'ak47',
  'ak47_mythic',
  'mp5',
  'p90',
  'shotgun',
  'awp',
  'deagle',
];

export const MELEES: Record<MeleeId, MeleeConfig> = {
  knife: {
    id: 'knife',
    name: 'COMBAT KNIFE',
    nameFa: 'چاقو تاکتیکی',
    categoryFa: 'سلاح سرد سریع',
    descriptionFa: 'ضربات برق‌آسا و حرکت بسیار سریع؛ برد دقیق ۱.۶۵ متر (یک میلی‌متر عقب‌تر اصابت نمی‌کند).',
    damage: 55,
    heavyDamage: 90,
    headshotMultiplier: 1.85,
    cooldown: 0.4,
    heavyCooldown: 0.62,
    reach: 1.65,
    moveSpeedMult: 1.24,
    stats: { damage: 64, speed: 96, reach: 56, mobility: 99 },
  },
  wrench: {
    id: 'wrench',
    name: 'HEAVY WRENCH',
    nameFa: 'آچار سنگین',
    categoryFa: 'سلاح سرد کوبنده',
    descriptionFa: 'آچار فولادی مهندسی با ضربه سهمگین و برد دقیق ۱.۸۲ متر برای درگیری تن‌به‌تن.',
    damage: 78,
    heavyDamage: 112,
    headshotMultiplier: 1.75,
    cooldown: 0.56,
    heavyCooldown: 0.8,
    reach: 1.82,
    moveSpeedMult: 1.18,
    stats: { damage: 84, speed: 74, reach: 72, mobility: 90 },
  },
  katana: {
    id: 'katana',
    name: 'KATANA',
    nameFa: 'کاتانا سامورایی',
    categoryFa: 'شمشیر بلند',
    descriptionFa: 'شمشیر ژاپنی با لبه برنده مرگبار و بیشترین برد دقیق ۲.۳۵ متر (۱۰۰ دمیج تک‌ضرب).',
    damage: 100,
    heavyDamage: 145,
    headshotMultiplier: 1.65,
    cooldown: 0.66,
    heavyCooldown: 0.88,
    reach: 2.35,
    moveSpeedMult: 1.22,
    stats: { damage: 100, speed: 68, reach: 96, mobility: 94 },
  },
};

export const MELEE_ORDER: MeleeId[] = ['knife', 'wrench', 'katana'];

export const SKINS: Record<SkinId, SkinConfig> = {
  matte_black: {
    id: 'matte_black',
    nameFa: 'مشکی تاکتیکی مات',
    nameEn: 'Obsidian Ops',
    swatchColor: '#1c2026',
    accentColor: '#56606e',
  },
  gold: {
    id: 'gold',
    nameFa: 'طلایی براق',
    nameEn: 'Gold Camo',
    swatchColor: '#d4af37',
    accentColor: '#fff1a8',
  },
  red_tiger: {
    id: 'red_tiger',
    nameFa: 'استتار قرمز',
    nameEn: 'Red Tiger',
    swatchColor: '#9e1c24',
    accentColor: '#ff3b47',
  },
  cyber_neon: {
    id: 'cyber_neon',
    nameFa: 'نئون آبی سایبری',
    nameEn: 'Cyber Neon',
    swatchColor: '#0c2338',
    accentColor: '#00e5ff',
  },
};

export const SKIN_ORDER: SkinId[] = ['matte_black', 'gold', 'red_tiger', 'cyber_neon'];

export const MAPS: Record<MapId, MapConfig> = {
  nuketown: {
    id: 'nuketown',
    nameEn: 'NUKETOWN',
    nameFa: 'نوک‌تاون',
    subtitleFa: 'دو خانه دوطبقه قابل ورود، پله داخلی و اتوبوس مدرسه',
    skyTop: 0x256cc4,
    skyBottom: 0xd9ecfa,
    fogColor: 0xcbe0ee,
    fogDensity: 0.006,
    ambientSky: 0x99cbff,
    ambientGround: 0x7c6850,
    sunColor: 0xfff0d1,
    sunIntensity: 2.55,
    sunPosition: [-58, 25, 36],
  },
  cargo: {
    id: 'cargo',
    nameEn: 'CARGO',
    nameFa: 'بندر کارگو',
    subtitleFa: 'اسکله کانتینری با انبار قابل ورود، پل‌های مرتفع و جرثقیل',
    skyTop: 0x182b47,
    skyBottom: 0x627c98,
    fogColor: 0x32465c,
    fogDensity: 0.0082,
    ambientSky: 0x739bc9,
    ambientGround: 0x28313c,
    sunColor: 0xffc682,
    sunIntensity: 2.35,
    sunPosition: [-62, 20, 32],
  },
  killhouse: {
    id: 'killhouse',
    nameEn: 'KILLHOUSE',
    nameFa: 'خانه نبرد CQB',
    subtitleFa: 'ساختمان تودرتو، راهروهای آموزشی، برج دیده‌بانی و پل فلزی',
    skyTop: 0x2b5582,
    skyBottom: 0xc3d6e8,
    fogColor: 0x9fb4c7,
    fogDensity: 0.0068,
    ambientSky: 0x9fc0de,
    ambientGround: 0x52565c,
    sunColor: 0xffeed6,
    sunIntensity: 2.45,
    sunPosition: [52, 28, -38],
  },
  bazaar: {
    id: 'bazaar',
    nameEn: 'BAZAAR',
    nameFa: 'بازار کویری',
    subtitleFa: 'کوچه‌های سنگی تودرتو، ساختمان‌های دوطبقه و پشت‌بام‌های متصل',
    skyTop: 0x1d68c2,
    skyBottom: 0xf0dbb4,
    fogColor: 0xdec9a4,
    fogDensity: 0.0065,
    ambientSky: 0xaad2ff,
    ambientGround: 0x8c6d4a,
    sunColor: 0xffe4ad,
    sunIntensity: 2.65,
    sunPosition: [-50, 29, -32],
  },
};

export const MAP_ORDER: MapId[] = ['nuketown', 'cargo', 'killhouse', 'bazaar'];

export const GAME_MODE_ORDER: GameMode[] = ['tdm', 'deathmatch', 'knives'];

export const GAME_MODES: Record<
  GameMode,
  { id: GameMode; nameFa: string; nameEn: string; targetScore: number; descFa: string }
> = {
  tdm: {
    id: 'tdm',
    nameFa: 'نبرد تیمی 5v5',
    nameEn: 'TEAM DEATHMATCH',
    targetScore: 30,
    descFa: 'تیم آبی (شما + ۴ یار هوشمند) در مقابل تیم قرمز • امتیاز هدف: ۳۰',
  },
  deathmatch: {
    id: 'deathmatch',
    nameFa: 'رقابت آزاد',
    nameEn: 'FREE-FOR-ALL',
    targetScore: 20,
    descFa: 'همه دشمن یکدیگرند • اولین نفر با ۲۰ امتیاز برنده می‌شود',
  },
  knives: {
    id: 'knives',
    nameFa: 'جنگ نایف به نایف',
    nameEn: 'KNIFE FIGHT',
    targetScore: 25,
    descFa: 'همه بازیکنان فقط سلاح سرد دارند! نبرد تن‌به‌تن تیمی • امتیاز هدف: ۲۵',
  },
};

export const BOT_NAMES_BLUE = ['GHOST-01', 'SOAP-7', 'PRICE-X', 'ROACH-4'];
export const BOT_NAMES_RED = ['VIPER-9', 'REAPER', 'SPECTRE', 'KRAKEN', 'PHANTOM'];
export const BOT_NAMES_FFA = [
  'VIPER-9',
  'REAPER',
  'SPECTRE',
  'KRAKEN',
  'PHANTOM',
  'SHADOW-3',
  'APEX-2',
];
