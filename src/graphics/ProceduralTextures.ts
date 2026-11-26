import * as THREE from 'three';

export interface TextureBundle {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  stuccoBlueMap: THREE.CanvasTexture;
  stuccoYellowMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  dockConcreteMap: THREE.CanvasTexture;
  dockConcreteRoughness: THREE.CanvasTexture;
  containerBump: THREE.CanvasTexture;
  containerRedMap: THREE.CanvasTexture;
  containerBlueMap: THREE.CanvasTexture;
  containerYellowMap: THREE.CanvasTexture;
  containerGreenMap: THREE.CanvasTexture;
  busYellowMap: THREE.CanvasTexture;
  hazardStripeMap: THREE.CanvasTexture;
  skinCarbonMap: THREE.CanvasTexture;
  skinGoldMap: THREE.CanvasTexture;
  skinRedTigerMap: THREE.CanvasTexture;
  skinCyberNeonMap: THREE.CanvasTexture;
  skinCyberNeonEmissive: THREE.CanvasTexture;
  gunMetalMap: THREE.CanvasTexture;
  gunMetalBump: THREE.CanvasTexture;
  gunMetalRoughness: THREE.CanvasTexture;
  polymerGripMap: THREE.CanvasTexture;
  polymerBump: THREE.CanvasTexture;
  tacticalGloveMap: THREE.CanvasTexture;
  tacticalGloveBump: THREE.CanvasTexture;
  skinFleshMap: THREE.CanvasTexture;
  skinFleshBump: THREE.CanvasTexture;
  watchDialMap: THREE.CanvasTexture;
  sleeveFabricMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  barrelRedMap: THREE.CanvasTexture;
  barrelBlueMap: THREE.CanvasTexture;
  barrelHazardMap: THREE.CanvasTexture;
  roofShingleMap: THREE.CanvasTexture;
  windowFrameMap: THREE.CanvasTexture;
  nuketownSignMap: THREE.CanvasTexture;
  woodOakMap: THREE.CanvasTexture;
  woodOakBump: THREE.CanvasTexture;
  interiorTileMap: THREE.CanvasTexture;
  plasterWallMap: THREE.CanvasTexture;
  sandstoneMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  terracottaMap: THREE.CanvasTexture;
  tacticalConcreteMap: THREE.CanvasTexture;
  tacticalConcreteBump: THREE.CanvasTexture;
  treadPlateMap: THREE.CanvasTexture;
  tireTreadMap: THREE.CanvasTexture;
  carMetallicMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createProceduralTextures(maxAnisotropy: number): TextureBundle {
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Asphalt Road + Roughness
  const [aspC, aspCtx] = makeCanvas(512, 512);
  const [aspRC, aspRCtx] = makeCanvas(512, 512);
  const rand1 = seededRand(101);
  aspCtx.fillStyle = '#33363b';
  aspCtx.fillRect(0, 0, 512, 512);
  aspRCtx.fillStyle = '#d4d4d4';
  aspRCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const x = rand1() * 512;
    const y = rand1() * 512;
    const v = 38 + Math.floor(rand1() * 38);
    aspCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    aspCtx.fillRect(x, y, 2, 2);
    const rv = 175 + Math.floor(rand1() * 65);
    aspRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    aspRCtx.fillRect(x, y, 2, 2);
  }
  // Subtle cracks & tire wear
  aspCtx.strokeStyle = 'rgba(18, 20, 22, 0.55)';
  aspCtx.lineWidth = 1.5;
  for (let c = 0; c < 6; c++) {
    aspCtx.beginPath();
    let cx = rand1() * 512;
    let cy = rand1() * 512;
    aspCtx.moveTo(cx, cy);
    for (let s = 0; s < 8; s++) {
      cx += (rand1() - 0.5) * 45;
      cy += (rand1() - 0.5) * 45;
      aspCtx.lineTo(cx, cy);
    }
    aspCtx.stroke();
  }
  const asphaltMap = track(configureTexture(aspC, true, 12, 12, maxAnisotropy));
  const asphaltRoughness = track(configureTexture(aspRC, false, 12, 12, maxAnisotropy));

  // 2. Brick + Bump
  const [brkC, brkCtx] = makeCanvas(512, 512);
  const [brkBC, brkBCtx] = makeCanvas(512, 512);
  const rand2 = seededRand(202);
  brkCtx.fillStyle = '#8b7f72';
  brkCtx.fillRect(0, 0, 512, 512);
  brkBCtx.fillStyle = '#404040';
  brkBCtx.fillRect(0, 0, 512, 512);
  const rows = 16;
  const cols = 8;
  const bh = 512 / rows;
  const bw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offset;
      const by = r * bh;
      const shade = 0.8 + rand2() * 0.35;
      const red = Math.min(255, Math.floor(148 * shade));
      const grn = Math.min(255, Math.floor(68 * shade));
      const blu = Math.min(255, Math.floor(52 * shade));
      brkCtx.fillStyle = `rgb(${red},${grn},${blu})`;
      brkCtx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
      // Weathering speckle
      for (let k = 0; k < 18; k++) {
        brkCtx.fillStyle = rand2() > 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,220,190,0.08)';
        brkCtx.fillRect(bx + 4 + rand2() * (bw - 10), by + 4 + rand2() * (bh - 10), 4, 3);
      }
      brkBCtx.fillStyle = `rgb(${200 + Math.floor(rand2() * 40)},${200 + Math.floor(rand2() * 40)},${200 + Math.floor(rand2() * 40)})`;
      brkBCtx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
    }
  }
  const brickMap = track(configureTexture(brkC, true, 3, 2, maxAnisotropy));
  const brickBump = track(configureTexture(brkBC, false, 3, 2, maxAnisotropy));

  // 3. Stucco House Siding (Blue-Mint & Warm Ochre)
  const makeStucco = (baseHex: string, plankColor: string, seed: number) => {
    const [c, ctx] = makeCanvas(512, 512);
    const rnd = seededRand(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      ctx.fillStyle = plankColor;
      ctx.fillRect(0, y, 512, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, y + 3, 512, 2);
    }
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(rnd() * 512, rnd() * 512, 3, 3);
    }
    return track(configureTexture(c, true, 2, 2, maxAnisotropy));
  };
  const stuccoBlueMap = makeStucco('#7ca5b8', 'rgba(30,52,64,0.35)', 301);
  const stuccoYellowMap = makeStucco('#d8b878', 'rgba(110,80,32,0.3)', 302);

  // 4. Wood Crates & Planks
  const [wdC, wdCtx] = makeCanvas(512, 512);
  const [wdBC, wdBCtx] = makeCanvas(512, 512);
  const rand4 = seededRand(404);
  wdCtx.fillStyle = '#9c7143';
  wdCtx.fillRect(0, 0, 512, 512);
  wdBCtx.fillStyle = '#909090';
  wdBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 600; i++) {
    const y = rand4() * 512;
    wdCtx.fillStyle = rand4() > 0.5 ? 'rgba(62,38,16,0.2)' : 'rgba(218,175,120,0.14)';
    wdCtx.fillRect(0, y, 512, 2 + rand4() * 3);
  }
  // Crate border & diagonal brace
  wdCtx.strokeStyle = '#6c4924';
  wdCtx.lineWidth = 28;
  wdCtx.strokeRect(14, 14, 484, 484);
  wdCtx.lineWidth = 22;
  wdCtx.beginPath();
  wdCtx.moveTo(24, 24);
  wdCtx.lineTo(488, 488);
  wdCtx.stroke();
  wdBCtx.strokeStyle = '#ffffff';
  wdBCtx.lineWidth = 28;
  wdBCtx.strokeRect(14, 14, 484, 484);
  const woodMap = track(configureTexture(wdC, true, 1, 1, maxAnisotropy));
  const woodBump = track(configureTexture(wdBC, false, 1, 1, maxAnisotropy));

  // 5. Wet Dock Concrete (for Cargo cinematic floor reflections!)
  const [dkC, dkCtx] = makeCanvas(512, 512);
  const [dkRC, dkRCtx] = makeCanvas(512, 512);
  const rand5 = seededRand(505);
  dkCtx.fillStyle = '#3b424c';
  dkCtx.fillRect(0, 0, 512, 512);
  dkRCtx.fillStyle = '#b8b8b8';
  dkRCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 46 + Math.floor(rand5() * 32);
    dkCtx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    dkCtx.fillRect(rand5() * 512, rand5() * 512, 3, 3);
  }
  // Slab expansion joints
  dkCtx.strokeStyle = '#242930';
  dkCtx.lineWidth = 4;
  dkCtx.strokeRect(2, 2, 508, 508);
  dkCtx.beginPath();
  dkCtx.moveTo(256, 0);
  dkCtx.lineTo(256, 512);
  dkCtx.moveTo(0, 256);
  dkCtx.lineTo(512, 256);
  dkCtx.stroke();
  // Wet puddles in roughness map (darker = glossier reflection!)
  for (let p = 0; p < 7; p++) {
    const px = 60 + rand5() * 390;
    const py = 60 + rand5() * 390;
    const pr = 40 + rand5() * 75;
    const grad = dkRCtx.createRadialGradient(px, py, 4, px, py, pr);
    grad.addColorStop(0, 'rgba(32,32,32,0.95)');
    grad.addColorStop(0.65, 'rgba(70,70,70,0.65)');
    grad.addColorStop(1, 'rgba(184,184,184,0)');
    dkRCtx.fillStyle = grad;
    dkRCtx.beginPath();
    dkRCtx.arc(px, py, pr, 0, Math.PI * 2);
    dkRCtx.fill();

    const dGrad = dkCtx.createRadialGradient(px, py, 4, px, py, pr);
    dGrad.addColorStop(0, 'rgba(18,22,28,0.45)');
    dGrad.addColorStop(1, 'rgba(18,22,28,0)');
    dkCtx.fillStyle = dGrad;
    dkCtx.beginPath();
    dkCtx.arc(px, py, pr, 0, Math.PI * 2);
    dkCtx.fill();
  }
  const dockConcreteMap = track(configureTexture(dkC, true, 10, 10, maxAnisotropy));
  const dockConcreteRoughness = track(configureTexture(dkRC, false, 10, 10, maxAnisotropy));

  // 6. Corrugated Shipping Container Bump + Colors
  const [cbC, cbCtx] = makeCanvas(512, 512);
  for (let x = 0; x < 512; x += 24) {
    const grad = cbCtx.createLinearGradient(x, 0, x + 24, 0);
    grad.addColorStop(0, '#404040');
    grad.addColorStop(0.25, '#e8e8e8');
    grad.addColorStop(0.75, '#e8e8e8');
    grad.addColorStop(1, '#404040');
    cbCtx.fillStyle = grad;
    cbCtx.fillRect(x, 0, 24, 512);
  }
  cbCtx.fillStyle = '#ffffff';
  cbCtx.fillRect(0, 0, 512, 20);
  cbCtx.fillRect(0, 492, 512, 20);
  const containerBump = track(configureTexture(cbC, false, 2, 1, maxAnisotropy));

  const makeContainerMap = (mainColor: string, darkColor: string, code: string, seed: number) => {
    const [c, ctx] = makeCanvas(512, 512);
    const rnd = seededRand(seed);
    ctx.fillStyle = mainColor;
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 24) {
      ctx.fillStyle = darkColor;
      ctx.fillRect(x, 0, 6, 512);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 6, 0, 4, 512);
    }
    // Steel frame rails
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(0, 0, 512, 22);
    ctx.fillRect(0, 490, 512, 22);
    // Rust & grime streaks
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(65,35,18,0.16)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect(rnd() * 512, rnd() * 512, 3 + rnd() * 6, 8 + rnd() * 35);
    }
    // Stencil cargo markings
    ctx.fillStyle = 'rgba(240,244,248,0.78)';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(code, 34, 82);
    ctx.font = 'bold 16px monospace';
    ctx.fillText('MAX GROSS 30,480 KG', 34, 110);
    return track(configureTexture(c, true, 1, 1, maxAnisotropy));
  };

  const containerRedMap = makeContainerMap('#9e2b25', 'rgba(40,8,8,0.38)', 'MAERSK-842', 601);
  const containerBlueMap = makeContainerMap('#224b7a', 'rgba(8,18,35,0.38)', 'COSCO-319', 602);
  const containerYellowMap = makeContainerMap('#c98f22', 'rgba(55,35,5,0.35)', 'CARGO-704', 603);
  const containerGreenMap = makeContainerMap('#2b5c43', 'rgba(10,25,18,0.38)', 'EVER-518', 604);

  // 7. School Bus Yellow + Hazard Stripe
  const [busC, busCtx] = makeCanvas(512, 512);
  busCtx.fillStyle = '#e5a817';
  busCtx.fillRect(0, 0, 512, 512);
  busCtx.fillStyle = '#1d2024';
  busCtx.fillRect(0, 210, 512, 24);
  busCtx.fillRect(0, 246, 512, 10);
  busCtx.fillStyle = '#111111';
  busCtx.font = 'bold 34px sans-serif';
  busCtx.fillText('SCHOOL BUS', 140, 195);
  const busYellowMap = track(configureTexture(busC, true, 1, 1, maxAnisotropy));

  const [hzC, hzCtx] = makeCanvas(256, 256);
  hzCtx.fillStyle = '#f2b705';
  hzCtx.fillRect(0, 0, 256, 256);
  hzCtx.fillStyle = '#181a1d';
  for (let i = -256; i < 512; i += 48) {
    hzCtx.beginPath();
    hzCtx.moveTo(i, 0);
    hzCtx.lineTo(i + 24, 0);
    hzCtx.lineTo(i - 104, 256);
    hzCtx.lineTo(i - 128, 256);
    hzCtx.closePath();
    hzCtx.fill();
  }
  const hazardStripeMap = track(configureTexture(hzC, true, 4, 1, maxAnisotropy));

  // 8. Weapon Skins & Realistic Firearm Surface Textures
  // Carbon Matte Black + Gunmetal Micro-grain
  const [cbnC, cbnCtx] = makeCanvas(512, 512);
  const randCbn = seededRand(701);
  cbnCtx.fillStyle = '#20252d';
  cbnCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 8) {
    for (let x = 0; x < 512; x += 8) {
      cbnCtx.fillStyle = (x + y) % 16 === 0 ? '#282f3a' : '#181c22';
      cbnCtx.fillRect(x, y, 7, 7);
    }
  }
  for (let i = 0; i < 6000; i++) {
    const v = 22 + Math.floor(randCbn() * 30);
    cbnCtx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    cbnCtx.fillRect(randCbn() * 512, randCbn() * 512, 1 + randCbn() * 6, 1);
  }
  const skinCarbonMap = track(configureTexture(cbnC, true, 3, 3, maxAnisotropy));

  // Gunmetal Brushed Steel + Parkerized Finish (Map + Bump + Roughness)
  const [gmC, gmCtx] = makeCanvas(512, 512);
  const [gmBC, gmBCtx] = makeCanvas(512, 512);
  const [gmRC, gmRCtx] = makeCanvas(512, 512);
  const randGm = seededRand(702);
  gmCtx.fillStyle = '#242931';
  gmCtx.fillRect(0, 0, 512, 512);
  gmBCtx.fillStyle = '#808080';
  gmBCtx.fillRect(0, 0, 512, 512);
  gmRCtx.fillStyle = '#585858';
  gmRCtx.fillRect(0, 0, 512, 512);
  // Directional CNC brushed metal striations
  for (let i = 0; i < 4200; i++) {
    const x = randGm() * 512;
    const y = randGm() * 512;
    const len = 10 + randGm() * 44;
    const bright = randGm() > 0.5;
    gmCtx.fillStyle = bright ? 'rgba(130,145,165,0.08)' : 'rgba(10,12,16,0.14)';
    gmCtx.fillRect(x, y, len, 1.4);
    const bv = bright ? 152 : 104;
    gmBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.28)`;
    gmBCtx.fillRect(x, y, len, 1.4);
    const rv = bright ? 68 : 115;
    gmRCtx.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    gmRCtx.fillRect(x, y, len, 1.4);
  }
  // Machined seam lines & wear edge highlights
  gmCtx.strokeStyle = 'rgba(12,14,18,0.6)';
  gmCtx.lineWidth = 2;
  gmBCtx.strokeStyle = '#303030';
  gmBCtx.lineWidth = 2;
  for (const sy of [128, 256, 384]) {
    gmCtx.beginPath();
    gmCtx.moveTo(0, sy);
    gmCtx.lineTo(512, sy);
    gmCtx.stroke();
    gmBCtx.beginPath();
    gmBCtx.moveTo(0, sy);
    gmBCtx.lineTo(512, sy);
    gmBCtx.stroke();
  }
  const gunMetalMap = track(configureTexture(gmC, true, 2, 2, maxAnisotropy));
  const gunMetalBump = track(configureTexture(gmBC, false, 2, 2, maxAnisotropy));
  const gunMetalRoughness = track(configureTexture(gmRC, false, 2, 2, maxAnisotropy));

  // Stippled Tactical Polymer Grip (Map + Bump)
  const [pgC, pgCtx] = makeCanvas(256, 256);
  const [pgBC, pgBCtx] = makeCanvas(256, 256);
  const randPg = seededRand(703);
  pgCtx.fillStyle = '#191c21';
  pgCtx.fillRect(0, 0, 256, 256);
  pgBCtx.fillStyle = '#505050';
  pgBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    for (let x = 0; x < 256; x += 6) {
      const ox = (y / 6) % 2 === 0 ? 0 : 3;
      const v = 26 + Math.floor(randPg() * 14);
      pgCtx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
      pgCtx.fillRect(x + ox, y, 3, 3);
      const bv = 145 + Math.floor(randPg() * 90);
      pgBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      pgBCtx.fillRect(x + ox, y, 3, 3);
    }
  }
  const polymerGripMap = track(configureTexture(pgC, true, 4, 4, maxAnisotropy));
  const polymerBump = track(configureTexture(pgBC, false, 4, 4, maxAnisotropy));

  // Tactical Glove Weave + Leather Palm (Map + Bump)
  const [tgC, tgCtx] = makeCanvas(256, 256);
  const [tgBC, tgBCtx] = makeCanvas(256, 256);
  const randTg = seededRand(704);
  tgCtx.fillStyle = '#1c2026';
  tgCtx.fillRect(0, 0, 256, 256);
  tgBCtx.fillStyle = '#707070';
  tgBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      const shade = alt ? 34 : 23;
      tgCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      tgCtx.fillRect(x, y, 3, 3);
      const b = alt ? 165 : 95;
      tgBCtx.fillStyle = `rgb(${b},${b},${b})`;
      tgBCtx.fillRect(x, y, 3, 3);
    }
  }
  for (let i = 0; i < 600; i++) {
    tgCtx.fillStyle = 'rgba(255,255,255,0.04)';
    tgCtx.fillRect(randTg() * 256, randTg() * 256, 2, 2);
  }
  const tacticalGloveMap = track(configureTexture(tgC, true, 3, 3, maxAnisotropy));
  const tacticalGloveBump = track(configureTexture(tgBC, false, 3, 3, maxAnisotropy));

  // Combat Sleeve Ripstop Fabric
  const [slC, slCtx] = makeCanvas(256, 256);
  const randSl = seededRand(705);
  slCtx.fillStyle = '#2c363e';
  slCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) {
    slCtx.fillStyle = i % 2 === 0 ? 'rgba(20,25,30,0.34)' : 'rgba(62,74,62,0.28)';
    slCtx.beginPath();
    slCtx.ellipse(randSl() * 256, randSl() * 256, 26 + randSl() * 34, 14 + randSl() * 20, randSl() * Math.PI, 0, Math.PI * 2);
    slCtx.fill();
  }
  slCtx.strokeStyle = 'rgba(255,255,255,0.06)';
  slCtx.lineWidth = 1;
  for (let p = 0; p < 256; p += 12) {
    slCtx.beginPath();
    slCtx.moveTo(p, 0);
    slCtx.lineTo(p, 256);
    slCtx.moveTo(0, p);
    slCtx.lineTo(256, p);
    slCtx.stroke();
  }
  const sleeveFabricMap = track(configureTexture(slC, true, 2, 2, maxAnisotropy));

  // Realistic Human Hand Skin (Subsurface warm skin tones + pores + knuckle crease lines)
  const [skC, skCtx] = makeCanvas(256, 256);
  const [skBC, skBCtx] = makeCanvas(256, 256);
  const randSk = seededRand(706);
  const skGrad = skCtx.createLinearGradient(0, 0, 0, 256);
  skGrad.addColorStop(0, '#d8a484');
  skGrad.addColorStop(0.55, '#cb9272');
  skGrad.addColorStop(1, '#ba7e60');
  skCtx.fillStyle = skGrad;
  skCtx.fillRect(0, 0, 256, 256);
  skBCtx.fillStyle = '#808080';
  skBCtx.fillRect(0, 0, 256, 256);

  // Subtle dermal pores, micro freckles & warm capillary tone variation
  for (let i = 0; i < 3600; i++) {
    const x = randSk() * 256;
    const y = randSk() * 256;
    const warm = randSk() > 0.48;
    skCtx.fillStyle = warm ? 'rgba(195,112,86,0.11)' : 'rgba(246,208,184,0.11)';
    skCtx.fillRect(x, y, 2, 2);
    const bv = warm ? 105 : 148;
    skBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    skBCtx.fillRect(x, y, 2, 2);
  }
  // Fine horizontal finger/knuckle skin creases
  skCtx.strokeStyle = 'rgba(135,76,54,0.22)';
  skBCtx.strokeStyle = 'rgba(55,55,55,0.45)';
  skCtx.lineWidth = 1.4;
  skBCtx.lineWidth = 1.6;
  for (const ky of [64, 128, 192]) {
    for (let dy = -4; dy <= 4; dy += 4) {
      skCtx.beginPath();
      skCtx.moveTo(0, ky + dy);
      skCtx.quadraticCurveTo(128, ky + dy + 2, 256, ky + dy);
      skCtx.stroke();
      skBCtx.beginPath();
      skBCtx.moveTo(0, ky + dy);
      skBCtx.quadraticCurveTo(128, ky + dy + 2, 256, ky + dy);
      skBCtx.stroke();
    }
  }
  const skinFleshMap = track(configureTexture(skC, true, 1, 1, maxAnisotropy));
  const skinFleshBump = track(configureTexture(skBC, false, 1, 1, maxAnisotropy));

  // Tactical Wrist Watch Illuminated Face
  const [wtC, wtCtx] = makeCanvas(128, 128);
  wtCtx.fillStyle = '#091018';
  wtCtx.beginPath();
  wtCtx.arc(64, 64, 62, 0, Math.PI * 2);
  wtCtx.fill();
  wtCtx.strokeStyle = '#38bdf8';
  wtCtx.lineWidth = 4;
  wtCtx.beginPath();
  wtCtx.arc(64, 64, 54, 0, Math.PI * 2);
  wtCtx.stroke();
  for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * Math.PI * 2;
    wtCtx.strokeStyle = a % 3 === 0 ? '#f5b82e' : '#7dd3fc';
    wtCtx.lineWidth = a % 3 === 0 ? 3 : 1.5;
    wtCtx.beginPath();
    wtCtx.moveTo(64 + Math.cos(ang) * 42, 64 + Math.sin(ang) * 42);
    wtCtx.lineTo(64 + Math.cos(ang) * 50, 64 + Math.sin(ang) * 50);
    wtCtx.stroke();
  }
  wtCtx.fillStyle = '#38bdf8';
  wtCtx.font = 'bold 18px monospace';
  wtCtx.textAlign = 'center';
  wtCtx.fillText('14:22', 64, 70);
  wtCtx.fillStyle = '#f5b82e';
  wtCtx.font = 'bold 10px monospace';
  wtCtx.fillText('OPS TAC', 64, 46);
  const watchDialMap = track(configureTexture(wtC, true, 1, 1, maxAnisotropy));
  watchDialMap.wrapS = THREE.ClampToEdgeWrapping;
  watchDialMap.wrapT = THREE.ClampToEdgeWrapping;

  // Gold Camo (Damascus engraved gold)
  const [gldC, gldCtx] = makeCanvas(512, 512);
  const gGrad = gldCtx.createLinearGradient(0, 0, 512, 512);
  gGrad.addColorStop(0, '#c89b2b');
  gGrad.addColorStop(0.5, '#ffe378');
  gGrad.addColorStop(1, '#b8861d');
  gldCtx.fillStyle = gGrad;
  gldCtx.fillRect(0, 0, 512, 512);
  gldCtx.strokeStyle = 'rgba(110, 72, 10, 0.35)';
  gldCtx.lineWidth = 4;
  for (let y = -40; y < 560; y += 22) {
    gldCtx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const yy = y + Math.sin(x * 0.04 + y * 0.03) * 14;
      if (x === 0) gldCtx.moveTo(x, yy);
      else gldCtx.lineTo(x, yy);
    }
    gldCtx.stroke();
  }
  const skinGoldMap = track(configureTexture(gldC, true, 2, 2, maxAnisotropy));

  // Red Tiger
  const [rtC, rtCtx] = makeCanvas(512, 512);
  const randRt = seededRand(777);
  rtCtx.fillStyle = '#181417';
  rtCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 36; i++) {
    rtCtx.fillStyle = i % 3 === 0 ? '#d9212e' : '#8c111b';
    rtCtx.beginPath();
    let x = -40;
    let y = randRt() * 512;
    rtCtx.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += 65;
      y += (randRt() - 0.35) * 75;
      rtCtx.lineTo(x, y);
    }
    rtCtx.lineTo(560, y + 32);
    rtCtx.lineTo(-40, y + 40);
    rtCtx.closePath();
    rtCtx.fill();
  }
  const skinRedTigerMap = track(configureTexture(rtC, true, 2, 2, maxAnisotropy));

  // Cyber Neon (Dark Titanium + Glowing Cyan Circuit Traces)
  const [cyC, cyCtx] = makeCanvas(512, 512);
  const [cyEC, cyECtx] = makeCanvas(512, 512);
  cyCtx.fillStyle = '#101824';
  cyCtx.fillRect(0, 0, 512, 512);
  cyECtx.fillStyle = '#000000';
  cyECtx.fillRect(0, 0, 512, 512);
  const drawCircuit = (ctx: CanvasRenderingContext2D, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    for (let i = 0; i < 18; i++) {
      const y0 = 20 + i * 28;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(140 + (i % 4) * 35, y0);
      ctx.lineTo(180 + (i % 4) * 35, y0 + 18);
      ctx.lineTo(512, y0 + 18);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(140 + (i % 4) * 35, y0, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawCircuit(cyCtx, '#00e5ff');
  drawCircuit(cyECtx, '#00e5ff');
  const skinCyberNeonMap = track(configureTexture(cyC, true, 2, 2, maxAnisotropy));
  const skinCyberNeonEmissive = track(configureTexture(cyEC, true, 2, 2, maxAnisotropy));

  // 9. Contact Shadow radial gradient
  const [csC, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.65)');
  csGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = track(configureTexture(csC, true, 1, 1, 1));
  contactShadowMap.wrapS = THREE.ClampToEdgeWrapping;
  contactShadowMap.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Corrugated Oil Drum / Steel Barrel Textures
  const makeBarrelMap = (baseHex: string, stripeHex: string, label: string, seed: number) => {
    const [bC, bCtx] = makeCanvas(256, 256);
    const rnd = seededRand(seed);
    bCtx.fillStyle = baseHex;
    bCtx.fillRect(0, 0, 256, 256);

    // Subtle vertical metallic brushing + rust specks
    for (let i = 0; i < 650; i++) {
      bCtx.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.08)';
      bCtx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 4, 4 + rnd() * 14);
    }

    // Center warning band + rolled rib shading
    bCtx.fillStyle = stripeHex;
    bCtx.fillRect(0, 96, 256, 62);
    bCtx.fillStyle = 'rgba(0,0,0,0.28)';
    bCtx.fillRect(0, 82, 256, 8);
    bCtx.fillRect(0, 166, 256, 8);
    bCtx.fillRect(0, 0, 256, 12);
    bCtx.fillRect(0, 244, 256, 12);

    // Stencil mark
    bCtx.fillStyle = '#14171c';
    bCtx.font = 'bold 26px monospace';
    bCtx.textAlign = 'center';
    bCtx.fillText(label, 128, 136);
    return track(configureTexture(bC, true, 1, 1, maxAnisotropy));
  };

  const barrelRedMap = makeBarrelMap('#8f231e', '#f2b705', 'FLAMMABLE', 801);
  const barrelBlueMap = makeBarrelMap('#1e4a73', '#d9e3ec', 'INDUSTRIAL', 802);
  const barrelHazardMap = makeBarrelMap('#c97a16', '#181a1f', 'HAZARD-4', 803);

  // 11. Pitched House Roof Shingles
  const [rfC, rfCtx] = makeCanvas(512, 512);
  const randRf = seededRand(811);
  rfCtx.fillStyle = '#2d2825';
  rfCtx.fillRect(0, 0, 512, 512);
  const shRows = 16;
  const shCols = 12;
  const shH = 512 / shRows;
  const shW = 512 / shCols;
  for (let r = 0; r < shRows; r++) {
    const off = (r % 2) * (shW * 0.5);
    for (let c = -1; c <= shCols; c++) {
      const v = 38 + Math.floor(randRf() * 28);
      rfCtx.fillStyle = `rgb(${v + 8},${v + 2},${v - 2})`;
      rfCtx.fillRect(c * shW + off + 1, r * shH + 1, shW - 2, shH - 3);
      rfCtx.fillStyle = 'rgba(0,0,0,0.45)';
      rfCtx.fillRect(c * shW + off, (r + 1) * shH - 3, shW, 3);
    }
  }
  const roofShingleMap = track(configureTexture(rfC, true, 4, 3, maxAnisotropy));

  // 12. Window Glass + Mullion Frame Texture
  const [wnC, wnCtx] = makeCanvas(256, 256);
  const wnGrad = wnCtx.createLinearGradient(0, 0, 256, 256);
  wnGrad.addColorStop(0, '#3a5d7c');
  wnGrad.addColorStop(0.45, '#1d3247');
  wnGrad.addColorStop(1, '#101d2b');
  wnCtx.fillStyle = wnGrad;
  wnCtx.fillRect(0, 0, 256, 256);
  // Subtle sky reflection diagonal streak
  wnCtx.fillStyle = 'rgba(210, 235, 255, 0.22)';
  wnCtx.beginPath();
  wnCtx.moveTo(20, 0);
  wnCtx.lineTo(105, 0);
  wnCtx.lineTo(25, 256);
  wnCtx.lineTo(0, 256);
  wnCtx.closePath();
  wnCtx.fill();
  // Window frame & cross mullions
  wnCtx.strokeStyle = '#eae6df';
  wnCtx.lineWidth = 18;
  wnCtx.strokeRect(9, 9, 238, 238);
  wnCtx.lineWidth = 10;
  wnCtx.beginPath();
  wnCtx.moveTo(128, 0);
  wnCtx.lineTo(128, 256);
  wnCtx.moveTo(0, 128);
  wnCtx.lineTo(256, 128);
  wnCtx.stroke();
  const windowFrameMap = track(configureTexture(wnC, true, 1, 1, maxAnisotropy));
  windowFrameMap.wrapS = THREE.ClampToEdgeWrapping;
  windowFrameMap.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Nuketown Welcome Sign Texture
  const [sgC, sgCtx] = makeCanvas(512, 256);
  sgCtx.fillStyle = '#1d3d35';
  sgCtx.fillRect(0, 0, 512, 256);
  sgCtx.strokeStyle = '#f2d06b';
  sgCtx.lineWidth = 10;
  sgCtx.strokeRect(12, 12, 488, 232);
  sgCtx.fillStyle = '#f2d06b';
  sgCtx.font = 'bold 54px sans-serif';
  sgCtx.textAlign = 'center';
  sgCtx.fillText('NUKETOWN', 256, 108);
  sgCtx.fillStyle = '#ffffff';
  sgCtx.font = 'bold 26px monospace';
  sgCtx.fillText('POPULATION: 000', 256, 165);
  sgCtx.fillStyle = '#e05246';
  sgCtx.font = 'bold 20px sans-serif';
  sgCtx.fillText('TEST SITE • SECTOR 4', 256, 206);
  const nuketownSignMap = track(configureTexture(sgC, true, 1, 1, maxAnisotropy));
  nuketownSignMap.wrapS = THREE.ClampToEdgeWrapping;
  nuketownSignMap.wrapT = THREE.ClampToEdgeWrapping;

  // 14. Rich Walnut / Oak Wood Grain (AK-47 furniture & interior hardwood floors)
  const [woC, woCtx] = makeCanvas(512, 512);
  const [woBC, woBCtx] = makeCanvas(512, 512);
  const randWo = seededRand(831);
  woCtx.fillStyle = '#5e3419';
  woCtx.fillRect(0, 0, 512, 512);
  woBCtx.fillStyle = '#808080';
  woBCtx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 8; p++) {
    const py = p * 64;
    const tone = 0.85 + randWo() * 0.3;
    woCtx.fillStyle = `rgb(${Math.floor(102 * tone)},${Math.floor(56 * tone)},${Math.floor(26 * tone)})`;
    woCtx.fillRect(0, py + 1, 512, 62);
    for (let g = 0; g < 45; g++) {
      const gy = py + 3 + randWo() * 58;
      woCtx.fillStyle = randWo() > 0.45 ? 'rgba(42,20,8,0.28)' : 'rgba(165,105,58,0.16)';
      woCtx.fillRect(0, gy, 512, 1 + randWo() * 2.2);
      const bv = randWo() > 0.5 ? 150 : 96;
      woBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
      woBCtx.fillRect(0, gy, 512, 1.5);
    }
    woCtx.fillStyle = 'rgba(20,10,4,0.6)';
    woCtx.fillRect(0, py, 512, 2);
    woBCtx.fillStyle = '#303030';
    woBCtx.fillRect(0, py, 512, 2);
  }
  const woodOakMap = track(configureTexture(woC, true, 2, 2, maxAnisotropy));
  const woodOakBump = track(configureTexture(woBC, false, 2, 2, maxAnisotropy));

  // 15. Interior Ceramic/Stone Floor Tile
  const [itC, itCtx] = makeCanvas(512, 512);
  const randIt = seededRand(841);
  itCtx.fillStyle = '#8d877e';
  itCtx.fillRect(0, 0, 512, 512);
  const tGrid = 4;
  const tSize = 512 / tGrid;
  for (let r = 0; r < tGrid; r++) {
    for (let c = 0; c < tGrid; c++) {
      const alt = (r + c) % 2 === 0;
      const base = alt ? 188 : 162;
      const jitter = Math.floor((randIt() - 0.5) * 14);
      itCtx.fillStyle = `rgb(${base + jitter},${base - 4 + jitter},${base - 12 + jitter})`;
      itCtx.fillRect(c * tSize + 3, r * tSize + 3, tSize - 6, tSize - 6);
      for (let s = 0; s < 55; s++) {
        itCtx.fillStyle = randIt() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)';
        itCtx.fillRect(
          c * tSize + 5 + randIt() * (tSize - 10),
          r * tSize + 5 + randIt() * (tSize - 10),
          3 + randIt() * 5,
          2 + randIt() * 4
        );
      }
    }
  }
  const interiorTileMap = track(configureTexture(itC, true, 4, 4, maxAnisotropy));

  // 16. Interior Plaster / Textured Drywall + Baseboard
  const [plC, plCtx] = makeCanvas(512, 512);
  const randPl = seededRand(851);
  plCtx.fillStyle = '#cbc4b8';
  plCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    plCtx.fillStyle = randPl() > 0.5 ? 'rgba(70,62,52,0.06)' : 'rgba(255,252,245,0.08)';
    plCtx.fillRect(randPl() * 512, randPl() * 512, 3, 2);
  }
  // Baseboard molding + wainscot trim
  plCtx.fillStyle = '#5e554a';
  plCtx.fillRect(0, 456, 512, 56);
  plCtx.fillStyle = '#998e80';
  plCtx.fillRect(0, 448, 512, 8);
  const plasterWallMap = track(configureTexture(plC, true, 2, 1, maxAnisotropy));

  // 17. Desert Sandstone Masonry + Bump (for Bazaar)
  const [ssC, ssCtx] = makeCanvas(512, 512);
  const [ssBC, ssBCtx] = makeCanvas(512, 512);
  const randSs = seededRand(861);
  ssCtx.fillStyle = '#b99b72';
  ssCtx.fillRect(0, 0, 512, 512);
  ssBCtx.fillStyle = '#606060';
  ssBCtx.fillRect(0, 0, 512, 512);
  const ssRows = 8;
  const ssCols = 4;
  const ssH = 512 / ssRows;
  const ssW = 512 / ssCols;
  for (let r = 0; r < ssRows; r++) {
    const off = (r % 2) * (ssW * 0.5);
    for (let c = -1; c <= ssCols; c++) {
      const bx = c * ssW + off;
      const by = r * ssH;
      const shade = 0.88 + randSs() * 0.24;
      ssCtx.fillStyle = `rgb(${Math.floor(204 * shade)},${Math.floor(173 * shade)},${Math.floor(126 * shade)})`;
      ssCtx.fillRect(bx + 3, by + 3, ssW - 6, ssH - 6);
      ssBCtx.fillStyle = `rgb(${185 + Math.floor(randSs() * 45)},${185 + Math.floor(randSs() * 45)},${185 + Math.floor(randSs() * 45)})`;
      ssBCtx.fillRect(bx + 3, by + 3, ssW - 6, ssH - 6);
      for (let k = 0; k < 42; k++) {
        ssCtx.fillStyle = randSs() > 0.5 ? 'rgba(95,70,40,0.12)' : 'rgba(255,240,210,0.1)';
        ssCtx.fillRect(bx + 5 + randSs() * (ssW - 10), by + 5 + randSs() * (ssH - 10), 4, 3);
      }
    }
  }
  const sandstoneMap = track(configureTexture(ssC, true, 3, 2, maxAnisotropy));
  const sandstoneBump = track(configureTexture(ssBC, false, 3, 2, maxAnisotropy));

  // 18. Terracotta & Bazaar Plaster Trim
  const [tcC, tcCtx] = makeCanvas(512, 512);
  const randTc = seededRand(871);
  tcCtx.fillStyle = '#b85b3a';
  tcCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    tcCtx.fillStyle = randTc() > 0.5 ? 'rgba(60,22,12,0.1)' : 'rgba(245,190,150,0.09)';
    tcCtx.fillRect(randTc() * 512, randTc() * 512, 4, 4);
  }
  tcCtx.strokeStyle = 'rgba(40,18,12,0.28)';
  tcCtx.lineWidth = 4;
  for (let y = 0; y < 512; y += 64) {
    tcCtx.beginPath();
    tcCtx.moveTo(0, y);
    tcCtx.lineTo(512, y);
    tcCtx.stroke();
  }
  const terracottaMap = track(configureTexture(tcC, true, 2, 2, maxAnisotropy));

  // 19. Tactical Cast Concrete Panels + Bump (for Killhouse CQB walls & bunkers)
  const [coC, coCtx] = makeCanvas(512, 512);
  const [coBC, coBCtx] = makeCanvas(512, 512);
  const randCo = seededRand(881);
  coCtx.fillStyle = '#5c626b';
  coCtx.fillRect(0, 0, 512, 512);
  coBCtx.fillStyle = '#a0a0a0';
  coBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9500; i++) {
    const v = 76 + Math.floor(randCo() * 34);
    coCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    coCtx.fillRect(randCo() * 512, randCo() * 512, 3, 3);
    const bv = 130 + Math.floor(randCo() * 70);
    coBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    coBCtx.fillRect(randCo() * 512, randCo() * 512, 3, 3);
  }
  // Formwork panel seams & tie-rod holes
  coCtx.strokeStyle = '#333840';
  coCtx.lineWidth = 5;
  coBCtx.strokeStyle = '#383838';
  coBCtx.lineWidth = 5;
  for (const pos of [0, 256]) {
    coCtx.strokeRect(pos + 2, 2, 252, 252);
    coCtx.strokeRect(pos + 2, 258, 252, 252);
    coBCtx.strokeRect(pos + 2, 2, 252, 252);
    coBCtx.strokeRect(pos + 2, 258, 252, 252);
  }
  for (const hx of [48, 208, 304, 464]) {
    for (const hy of [48, 208, 304, 464]) {
      coCtx.fillStyle = '#2a2f36';
      coCtx.beginPath();
      coCtx.arc(hx, hy, 5, 0, Math.PI * 2);
      coCtx.fill();
      coBCtx.fillStyle = '#202020';
      coBCtx.beginPath();
      coBCtx.arc(hx, hy, 5, 0, Math.PI * 2);
      coBCtx.fill();
    }
  }
  const tacticalConcreteMap = track(configureTexture(coC, true, 3, 2, maxAnisotropy));
  const tacticalConcreteBump = track(configureTexture(coBC, false, 3, 2, maxAnisotropy));

  // 20. Steel Diamond Treadplate (catwalks, industrial stairs, cargo ramps)
  const [tpC, tpCtx] = makeCanvas(256, 256);
  tpCtx.fillStyle = '#38414d';
  tpCtx.fillRect(0, 0, 256, 256);
  for (let y = 12; y < 256; y += 24) {
    for (let x = 12; x < 256; x += 24) {
      tpCtx.save();
      tpCtx.translate(x, y);
      tpCtx.rotate(((x + y) / 24) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
      tpCtx.fillStyle = '#627082';
      tpCtx.fillRect(-6, -2, 12, 4);
      tpCtx.restore();
    }
  }
  const treadPlateMap = track(configureTexture(tpC, true, 4, 4, maxAnisotropy));

  // 21. Grooved Vehicle Tire Rubber Tread
  const [trC, trCtx] = makeCanvas(256, 256);
  trCtx.fillStyle = '#181a1e';
  trCtx.fillRect(0, 0, 256, 256);
  trCtx.fillStyle = '#272b33';
  for (let y = 0; y < 256; y += 20) {
    trCtx.fillRect(10, y + 3, 66, 12);
    trCtx.fillRect(94, y + 8, 68, 12);
    trCtx.fillRect(180, y + 3, 66, 12);
  }
  const tireTreadMap = track(configureTexture(trC, true, 4, 2, maxAnisotropy));

  // 22. Automotive Brushed Clearcoat Panel Map (cars, trucks, buses)
  const [cmC, cmCtx] = makeCanvas(256, 256);
  const randCm = seededRand(891);
  cmCtx.fillStyle = '#e8ecf2';
  cmCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const v = 215 + Math.floor(randCm() * 35);
    cmCtx.fillStyle = `rgb(${v},${v},${v})`;
    cmCtx.fillRect(randCm() * 256, randCm() * 256, 2, 2);
  }
  cmCtx.strokeStyle = 'rgba(20,24,30,0.24)';
  cmCtx.lineWidth = 3;
  cmCtx.strokeRect(2, 2, 252, 252);
  const carMetallicMap = track(configureTexture(cmC, true, 2, 1, maxAnisotropy));

  return {
    asphaltMap,
    asphaltRoughness,
    brickMap,
    brickBump,
    stuccoBlueMap,
    stuccoYellowMap,
    woodMap,
    woodBump,
    dockConcreteMap,
    dockConcreteRoughness,
    containerBump,
    containerRedMap,
    containerBlueMap,
    containerYellowMap,
    containerGreenMap,
    busYellowMap,
    hazardStripeMap,
    skinCarbonMap,
    skinGoldMap,
    skinRedTigerMap,
    skinCyberNeonMap,
    skinCyberNeonEmissive,
    gunMetalMap,
    gunMetalBump,
    gunMetalRoughness,
    polymerGripMap,
    polymerBump,
    tacticalGloveMap,
    tacticalGloveBump,
    skinFleshMap,
    skinFleshBump,
    watchDialMap,
    sleeveFabricMap,
    contactShadowMap,
    barrelRedMap,
    barrelBlueMap,
    barrelHazardMap,
    roofShingleMap,
    windowFrameMap,
    nuketownSignMap,
    woodOakMap,
    woodOakBump,
    interiorTileMap,
    plasterWallMap,
    sandstoneMap,
    sandstoneBump,
    terracottaMap,
    tacticalConcreteMap,
    tacticalConcreteBump,
    treadPlateMap,
    tireTreadMap,
    carMetallicMap,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
