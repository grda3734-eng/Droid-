import * as THREE from 'three';
import { MAPS } from '../constants';
import { GraphicsQuality, MapId } from '../types';

const MAX_CLUSTERS = 44;
const PUFFS_PER_CLUSTER = 7;
const MAX_PUFFS = MAX_CLUSTERS * PUFFS_PER_CLUSTER;
const SKY_WRAP_RADIUS = 175;

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class CloudSystem {
  public group = new THREE.Group();

  private skyDome: THREE.Mesh;
  private skyGeo: THREE.SphereGeometry;
  private skyMat: THREE.ShaderMaterial;

  private cumulusMesh: THREE.InstancedMesh;
  private cumulusGeo: THREE.PlaneGeometry;
  private cumulusMat: THREE.ShaderMaterial;

  private elapsedTime = 0;

  constructor() {
    // 1. Physically-Inspired Atmospheric Sky Dome + GPU Volumetric Cumulus/Cirrus Shell
    this.skyGeo = new THREE.SphereGeometry(224, 48, 28);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(-0.78, 0.34, 0.52).normalize() },
        uZenithColor: { value: new THREE.Color(0x1f62bd) },
        uHorizonColor: { value: new THREE.Color(0xbce0f7) },
        uHazeGlowColor: { value: new THREE.Color(0xffe6b8) },
        uSunDiscColor: { value: new THREE.Color(0xfff8e6) },
        uCloudBright: { value: new THREE.Color(0xffffff) },
        uCloudShadow: { value: new THREE.Color(0x6e8cb0) },
        uFogColor: { value: new THREE.Color(0xcbe0ee) },
        uQuality: { value: 2.0 }, // 0=low, 1=medium, 2=high, 3=ultra
        uCloudCover: { value: 0.52 },
        uWindSpeed: { value: 0.011 },
      },
      vertexShader: `
        varying vec3 vRayDir;
        void main() {
          vRayDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uHazeGlowColor;
        uniform vec3 uSunDiscColor;
        uniform vec3 uCloudBright;
        uniform vec3 uCloudShadow;
        uniform vec3 uFogColor;
        uniform float uQuality;
        uniform float uCloudCover;
        uniform float uWindSpeed;

        varying vec3 vRayDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        // Billowy domain-warped FBM scaled by graphics quality
        float fbmCloud(vec2 p, int octaves) {
          float sum = 0.0;
          float amp = 0.52;
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 6; i++) {
            if (i >= octaves) break;
            float n = noise(p);
            // Ridge-softened billowy lobe shaping
            sum += amp * n;
            p = rot * p * 2.06 + vec2(17.13, 9.41);
            amp *= 0.5;
          }
          return sum;
        }

        void main() {
          vec3 dir = normalize(vRayDir);
          float y = max(dir.y, 0.0);

          // Rayleigh vertical atmospheric gradient
          float zenithFactor = pow(y, 0.48);
          vec3 skyCol = mix(uHorizonColor, uZenithColor, zenithFactor);

          // Atmospheric Mie scattering halo & warm horizon band toward sun
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float mieHalo = pow(sunDot, 6.0) * (0.42 - 0.22 * zenithFactor);
          float mieTight = pow(sunDot, 38.0) * 0.45;
          skyCol += uHazeGlowColor * (mieHalo + mieTight);

          // Crisp glowing solar disc + atmospheric corona
          float sunDisc = smoothstep(0.9985, 0.9996, sunDot);
          float sunCorona = pow(sunDot, 220.0) * 1.15;
          skyCol += uSunDiscColor * (sunDisc * 2.4 + sunCorona);

          // Below horizon fade smoothly into ground fog
          if (dir.y <= 0.005) {
            float below = smoothstep(0.005, -0.14, dir.y);
            vec3 finalLow = mix(skyCol, uFogColor, clamp(below * 0.9 + 0.15, 0.0, 1.0));
            gl_FragColor = vec4(finalLow, 1.0);
            return;
          }

          int octaves = uQuality < 0.5 ? 3 : (uQuality < 1.5 ? 4 : (uQuality < 2.5 ? 5 : 6));

          // Earth-curved projection onto cumulus deck (prevents infinite stretching at horizon)
          vec2 wind = vec2(uTime * uWindSpeed, uTime * uWindSpeed * 0.28);
          vec2 uvCumulus = (dir.xz / (y + 0.16)) * 0.78 + wind;

          // Domain warp for realistic wind-sheared cumulus tops
          vec2 warp = vec2(
            fbmCloud(uvCumulus * 0.55 + vec2(3.1, 1.7), 3),
            fbmCloud(uvCumulus * 0.55 + vec2(8.4, 5.2), 3)
          );
          float rawDensity = fbmCloud(uvCumulus + (warp - 0.5) * 0.65, octaves);
          float detailNoise = uQuality >= 1.5 ? fbmCloud(uvCumulus * 2.6 - wind * 1.4, 3) : 0.5;
          float shaped = rawDensity * 0.84 + detailNoise * 0.20;

          float coverage = smoothstep(uCloudCover, uCloudCover + 0.26, shaped);

          if (coverage > 0.005) {
            // Directional sun self-shadowing tap toward sun XZ azimuth
            vec2 sunStep = normalize(uSunDir.xz + vec2(0.0001)) * 0.14;
            float shadowDensity = fbmCloud(uvCumulus + sunStep + (warp - 0.5) * 0.55, min(octaves, 4));
            float opticalShadow = smoothstep(uCloudCover - 0.06, uCloudCover + 0.28, shadowDensity);

            // Second deeper shadow tap on Ultra
            if (uQuality >= 2.5) {
              float deepTap = fbmCloud(uvCumulus + sunStep * 2.3 + (warp - 0.5) * 0.5, 3);
              opticalShadow = opticalShadow * 0.68 + smoothstep(uCloudCover - 0.04, uCloudCover + 0.30, deepTap) * 0.32;
            }

            // Beer-Lambert light transmission + silver lining forward scatter
            float lightTrans = exp(-opticalShadow * 1.85);
            float rimScatter = pow(sunDot, 10.0) * (1.0 - coverage * 0.55) * 0.72;
            float baseLit = clamp(0.18 + lightTrans * 0.88 + rimScatter, 0.0, 1.25);

            vec3 cloudCol = mix(uCloudShadow, uCloudBright, clamp(baseLit, 0.0, 1.0));
            cloudCol += uHazeGlowColor * rimScatter * 0.55;

            // Aerial perspective into horizon haze
            float horizonFade = smoothstep(0.015, 0.22, y);
            cloudCol = mix(uHorizonColor * 0.95 + uHazeGlowColor * 0.12, cloudCol, horizonFade);
            skyCol = mix(skyCol, cloudCol, coverage * horizonFade * 0.92);
          }

          // High-altitude wispy Cirrus streaks on High / Ultra
          if (uQuality >= 1.5 && y > 0.08) {
            vec2 uvCirrus = (dir.xz / (y + 0.22)) * vec2(1.45, 3.2) + wind * 0.55;
            float c1 = fbmCloud(uvCirrus, 4);
            float c2 = fbmCloud(uvCirrus * 2.1 + vec2(4.2, -2.1), 3);
            float cirrus = smoothstep(0.56, 0.83, c1 * 0.7 + c2 * 0.35);
            float cFade = smoothstep(0.08, 0.36, y) * (uQuality >= 2.5 ? 0.38 : 0.24);
            vec3 cirrusCol = mix(uCloudBright, uHazeGlowColor, pow(sunDot, 4.0) * 0.45);
            skyCol = mix(skyCol, cirrusCol, cirrus * cFade);
          }

          // Blend lowest horizon edge seamlessly into map exponential fog color
          float horizonFog = smoothstep(0.11, 0.0, y);
          skyCol = mix(skyCol, uFogColor, horizonFog * 0.65);

          gl_FragColor = vec4(skyCol, 1.0);
        }
      `,
    });

    this.skyDome = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyDome.renderOrder = -3;
    this.skyDome.frustumCulled = false;
    this.group.add(this.skyDome);

    // 2. Sculpted 3D Parallax Cumulus Cloud Banks (GLSL FBM cauliflower erosion + sun lighting)
    this.cumulusGeo = new THREE.PlaneGeometry(1, 1);

    const centers = new Float32Array(MAX_PUFFS * 3);
    const params = new Float32Array(MAX_PUFFS * 4); // w, h, roll, seedOffset
    const shadeAttr = new Float32Array(MAX_PUFFS * 2); // heightBias, densityScale

    const rand = seededRand(2026);
    const dummyMatrix = new THREE.Matrix4();

    for (let c = 0; c < MAX_CLUSTERS; c++) {
      const goldenAngle = c * 2.39996323 + rand() * 0.28;
      const ringRadius = 56 + ((c * 31) % 104) + rand() * 14;
      const clusterX = Math.cos(goldenAngle) * ringRadius;
      const clusterZ = Math.sin(goldenAngle) * ringRadius;
      const clusterY = 29 + rand() * 20 + (ringRadius - 56) * 0.11;
      const clusterScale = 0.85 + rand() * 0.9;

      for (let p = 0; p < PUFFS_PER_CLUSTER; p++) {
        const idx = c * PUFFS_PER_CLUSTER + p;
        const isBase = p < 3;

        const spreadAngle = (p / PUFFS_PER_CLUSTER) * Math.PI * 2 + rand() * 0.8;
        const spreadDist = (isBase ? 5.2 + rand() * 7.5 : rand() * 5.8) * clusterScale;
        const px = clusterX + Math.cos(spreadAngle) * spreadDist;
        const pz = clusterZ + Math.sin(spreadAngle) * spreadDist * 0.85;
        const py =
          clusterY +
          (isBase ? -1.4 - rand() * 1.4 : 1.5 + rand() * 3.6) * clusterScale;

        centers[idx * 3] = px;
        centers[idx * 3 + 1] = py;
        centers[idx * 3 + 2] = pz;

        const width = (isBase ? 20 + rand() * 12 : 15 + rand() * 10) * clusterScale;
        const height = width * (isBase ? 0.44 + rand() * 0.12 : 0.56 + rand() * 0.16);
        const roll = (rand() - 0.5) * 0.25;
        const seedOffset = rand() * 50.0;

        params[idx * 4] = width;
        params[idx * 4 + 1] = height;
        params[idx * 4 + 2] = roll;
        params[idx * 4 + 3] = seedOffset;

        shadeAttr[idx * 2] = isBase ? 0.18 + rand() * 0.22 : 0.68 + rand() * 0.32;
        shadeAttr[idx * 2 + 1] = isBase ? 0.72 : 0.88;
      }
    }

    this.cumulusGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(centers, 3));
    this.cumulusGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(params, 4));
    this.cumulusGeo.setAttribute('aShade', new THREE.InstancedBufferAttribute(shadeAttr, 2));

    this.cumulusMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uWindSpeed: { value: 1.0 },
        uWrapRadius: { value: SKY_WRAP_RADIUS },
        uSunDir: { value: new THREE.Vector3(-0.78, 0.34, 0.52).normalize() },
        uSunColor: { value: new THREE.Color(0xfffbf2) },
        uShadowColor: { value: new THREE.Color(0x7592b5) },
        uHazeColor: { value: new THREE.Color(0xffe6ba) },
        uFogColor: { value: new THREE.Color(0xcbe0ee) },
        uFogDensity: { value: 0.0042 },
        uOpacity: { value: 0.86 },
      },
      vertexShader: `
        attribute vec3 aCenter;
        attribute vec4 aParams;
        attribute vec2 aShade;

        uniform float uTime;
        uniform float uWindSpeed;
        uniform float uWrapRadius;
        uniform float uFogDensity;
        uniform vec3 uSunDir;

        varying vec2 vUv;
        varying float vShade;
        varying float vAlpha;
        varying float vSeed;
        varying float vFogFactor;
        varying float vSunAlign;

        void main() {
          vec3 center = aCenter;
          float span = uWrapRadius * 2.0;
          center.x = mod(center.x + uTime * uWindSpeed + uWrapRadius, span) - uWrapRadius;

          float edgeFade = smoothstep(uWrapRadius, uWrapRadius * 0.68, abs(center.x));

          float c = cos(aParams.z);
          float s = sin(aParams.z);
          vec2 rotated = vec2(
            position.x * c - position.y * s,
            position.x * s + position.y * c
          ) * aParams.xy;

          vec4 mvCenter = viewMatrix * vec4(center, 1.0);
          mvCenter.xy += rotated;
          gl_Position = projectionMatrix * mvCenter;

          vUv = uv;
          vShade = aShade.x;
          vAlpha = aShade.y * edgeFade;
          vSeed = aParams.w;

          vec3 toCloud = normalize(center);
          vSunAlign = max(dot(toCloud, normalize(uSunDir)), 0.0);

          float dist = length(mvCenter.xyz);
          vFogFactor = clamp(1.0 - exp(-pow(dist * uFogDensity, 2.0)), 0.0, 0.72);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunColor;
        uniform vec3 uShadowColor;
        uniform vec3 uHazeColor;
        uniform vec3 uFogColor;
        uniform float uOpacity;

        varying vec2 vUv;
        varying float vShade;
        varying float vAlpha;
        varying float vSeed;
        varying float vFogFactor;
        varying float vSunAlign;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm3(vec2 p) {
          float v = 0.0;
          float a = 0.55;
          for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p = p * 2.12 + vec2(9.2, 5.7);
            a *= 0.48;
          }
          return v;
        }

        void main() {
          // Flat-bottomed, billowy-topped cumulus silhouette mask
          vec2 p = vUv * 2.0 - 1.0;
          // Slightly flatten lower edge of cumulus puff
          float ySquash = p.y < 0.0 ? p.y * 1.48 : p.y * 0.96;
          float radial = length(vec2(p.x * 0.92, ySquash));

          // Procedural FBM edge erosion so clouds never look circular
          float fbmEdge = fbm3(vUv * 3.8 + vec2(vSeed, vSeed * 0.37));
          float density = smoothstep(0.95, 0.25, radial + (fbmEdge - 0.5) * 0.62);
          float alpha = density * vAlpha * uOpacity;
          if (alpha < 0.015) discard;

          // Sculpted cumulus lighting: sunlit upper billow + cool underbelly + sun silver-lining
          float topLit = clamp(vShade * 0.55 + (vUv.y * 0.58) + (fbmEdge - 0.42) * 0.38, 0.0, 1.0);
          float rimGlow = pow(vSunAlign, 6.0) * (1.0 - density * 0.5) * 0.55;

          vec3 col = mix(uShadowColor, uSunColor, topLit);
          col += uHazeColor * rimGlow;
          col = mix(col, uFogColor, vFogFactor);

          gl_FragColor = vec4(col, alpha * 0.78);
        }
      `,
    });

    this.cumulusMesh = new THREE.InstancedMesh(this.cumulusGeo, this.cumulusMat, MAX_PUFFS);
    for (let i = 0; i < MAX_PUFFS; i++) {
      this.cumulusMesh.setMatrixAt(i, dummyMatrix);
    }
    this.cumulusMesh.frustumCulled = false;
    this.cumulusMesh.renderOrder = -1;
    this.group.add(this.cumulusMesh);
  }

  public configureForMap(mapId: MapId): void {
    const cfg = MAPS[mapId];
    const sunDir = new THREE.Vector3(...cfg.sunPosition).normalize();

    this.skyMat.uniforms['uSunDir'].value.copy(sunDir);
    this.skyMat.uniforms['uFogColor'].value.setHex(cfg.fogColor);
    this.cumulusMat.uniforms['uSunDir'].value.copy(sunDir);
    this.cumulusMat.uniforms['uFogColor'].value.setHex(cfg.fogColor);

    if (mapId === 'nuketown') {
      this.skyMat.uniforms['uZenithColor'].value.setHex(0x1f62bd);
      this.skyMat.uniforms['uHorizonColor'].value.setHex(0xbfe2f7);
      this.skyMat.uniforms['uHazeGlowColor'].value.setHex(0xffe6b8);
      this.skyMat.uniforms['uSunDiscColor'].value.setHex(0xfff9e8);
      this.skyMat.uniforms['uCloudBright'].value.setHex(0xfffdf8);
      this.skyMat.uniforms['uCloudShadow'].value.setHex(0x6e8cb0);
      this.skyMat.uniforms['uCloudCover'].value = 0.51;
      this.skyMat.uniforms['uWindSpeed'].value = 0.01;

      this.cumulusMat.uniforms['uSunColor'].value.setHex(0xfffdf8);
      this.cumulusMat.uniforms['uShadowColor'].value.setHex(0x7592b5);
      this.cumulusMat.uniforms['uHazeColor'].value.setHex(0xffe7bd);
      this.cumulusMat.uniforms['uFogDensity'].value = 0.004;
      this.cumulusMat.uniforms['uWindSpeed'].value = 0.95;
    } else if (mapId === 'killhouse') {
      this.skyMat.uniforms['uZenithColor'].value.setHex(0x285482);
      this.skyMat.uniforms['uHorizonColor'].value.setHex(0xb3cadb);
      this.skyMat.uniforms['uHazeGlowColor'].value.setHex(0xffe5c2);
      this.skyMat.uniforms['uSunDiscColor'].value.setHex(0xfff5e0);
      this.skyMat.uniforms['uCloudBright'].value.setHex(0xf6f8fc);
      this.skyMat.uniforms['uCloudShadow'].value.setHex(0x5d728a);
      this.skyMat.uniforms['uCloudCover'].value = 0.49;
      this.skyMat.uniforms['uWindSpeed'].value = 0.012;

      this.cumulusMat.uniforms['uSunColor'].value.setHex(0xf7f9fc);
      this.cumulusMat.uniforms['uShadowColor'].value.setHex(0x637890);
      this.cumulusMat.uniforms['uHazeColor'].value.setHex(0xffe2bd);
      this.cumulusMat.uniforms['uFogDensity'].value = 0.0045;
      this.cumulusMat.uniforms['uWindSpeed'].value = 1.15;
    } else if (mapId === 'bazaar') {
      this.skyMat.uniforms['uZenithColor'].value.setHex(0x1b66c2);
      this.skyMat.uniforms['uHorizonColor'].value.setHex(0xecd4ad);
      this.skyMat.uniforms['uHazeGlowColor'].value.setHex(0xffd28a);
      this.skyMat.uniforms['uSunDiscColor'].value.setHex(0xfff4d6);
      this.skyMat.uniforms['uCloudBright'].value.setHex(0xfff4e0);
      this.skyMat.uniforms['uCloudShadow'].value.setHex(0x8a8378);
      this.skyMat.uniforms['uCloudCover'].value = 0.56;
      this.skyMat.uniforms['uWindSpeed'].value = 0.008;

      this.cumulusMat.uniforms['uSunColor'].value.setHex(0xfff5e3);
      this.cumulusMat.uniforms['uShadowColor'].value.setHex(0x8c8478);
      this.cumulusMat.uniforms['uHazeColor'].value.setHex(0xffd38f);
      this.cumulusMat.uniforms['uFogDensity'].value = 0.0042;
      this.cumulusMat.uniforms['uWindSpeed'].value = 0.85;
    } else {
      // Cargo dramatic golden-hour maritime harbor sky & clouds
      this.skyMat.uniforms['uZenithColor'].value.setHex(0x162947);
      this.skyMat.uniforms['uHorizonColor'].value.setHex(0x728aa3);
      this.skyMat.uniforms['uHazeGlowColor'].value.setHex(0xffb56b);
      this.skyMat.uniforms['uSunDiscColor'].value.setHex(0xffe1aa);
      this.skyMat.uniforms['uCloudBright'].value.setHex(0xffd7a6);
      this.skyMat.uniforms['uCloudShadow'].value.setHex(0x31435c);
      this.skyMat.uniforms['uCloudCover'].value = 0.48;
      this.skyMat.uniforms['uWindSpeed'].value = 0.016;

      this.cumulusMat.uniforms['uSunColor'].value.setHex(0xffd5a1);
      this.cumulusMat.uniforms['uShadowColor'].value.setHex(0x34465e);
      this.cumulusMat.uniforms['uHazeColor'].value.setHex(0xffb46b);
      this.cumulusMat.uniforms['uFogDensity'].value = 0.0052;
      this.cumulusMat.uniforms['uWindSpeed'].value = 1.55;
    }
  }

  public setQuality(quality: GraphicsQuality): void {
    if (quality === 'low') {
      this.skyMat.uniforms['uQuality'].value = 0.0;
      this.cumulusMesh.count = 8 * PUFFS_PER_CLUSTER;
      this.cumulusMat.uniforms['uOpacity'].value = 0.65;
    } else if (quality === 'medium') {
      this.skyMat.uniforms['uQuality'].value = 1.0;
      this.cumulusMesh.count = 16 * PUFFS_PER_CLUSTER;
      this.cumulusMat.uniforms['uOpacity'].value = 0.78;
    } else if (quality === 'high') {
      this.skyMat.uniforms['uQuality'].value = 2.0;
      this.cumulusMesh.count = 28 * PUFFS_PER_CLUSTER;
      this.cumulusMat.uniforms['uOpacity'].value = 0.88;
    } else {
      // Ultra
      this.skyMat.uniforms['uQuality'].value = 3.0;
      this.cumulusMesh.count = MAX_PUFFS;
      this.cumulusMat.uniforms['uOpacity'].value = 0.96;
    }
  }

  public update(dt: number, cameraPos?: THREE.Vector3): void {
    this.elapsedTime += dt;
    this.skyMat.uniforms['uTime'].value = this.elapsedTime;
    this.cumulusMat.uniforms['uTime'].value = this.elapsedTime;
    if (cameraPos) {
      this.skyDome.position.set(cameraPos.x, 0, cameraPos.z);
    }
  }

  public dispose(): void {
    this.skyGeo.dispose();
    this.skyMat.dispose();
    this.cumulusGeo.dispose();
    this.cumulusMat.dispose();
  }
}
