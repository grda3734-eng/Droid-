import { MeleeId, WeaponId } from '../types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private stepParity = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!muted) {
      this.ensureContext();
    }
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, now, 0.008);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.5);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public playShot(weapon: WeaponId, volumeScale = 1.0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const vol = Math.min(1, Math.max(0.03, volumeScale));

    if (weapon === 'm4a1') {
      // Punchy 5.56mm rifle body
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.085);
      oscGain.gain.setValueAtTime(0.55 * vol, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(oscGain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.12);

      // Supersonic crack + gas burst
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1650, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.14);
      filter.Q.value = 0.85;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.65 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      noise.connect(filter).connect(nGain).connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.17);

      // Crisp metallic bolt transient
      const snap = ctx.createOscillator();
      const snapGain = ctx.createGain();
      snap.type = 'square';
      snap.frequency.setValueAtTime(920, now + 0.015);
      snap.frequency.exponentialRampToValueAtTime(240, now + 0.04);
      snapGain.gain.setValueAtTime(0.12 * vol, now + 0.015);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      snap.connect(snapGain).connect(this.masterGain);
      snap.start(now + 0.015);
      snap.stop(now + 0.05);
    } else if (weapon === 'ak47') {
      // Heavy 7.62x39mm deep bassy Kalashnikov bark
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(155, now);
      sub.frequency.exponentialRampToValueAtTime(38, now + 0.12);
      const subLp = ctx.createBiquadFilter();
      subLp.type = 'lowpass';
      subLp.frequency.value = 440;
      subGain.gain.setValueAtTime(0.68 * vol, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      sub.connect(subLp).connect(subGain).connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.15);

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1280, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.16);
      filter.Q.value = 0.72;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.75 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      noise.connect(filter).connect(nGain).connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.2);

      this.scheduleMetallicClick(ctx, now + 0.022, 680, 0.14 * vol);
    } else if (weapon === 'ak47_mythic') {
      // Mythic AK-47 Radiance: heavy 7.62 sub punch + plasma frequency sweep + crystalline harmonic shimmer
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(165, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.14);
      const subLp = ctx.createBiquadFilter();
      subLp.type = 'lowpass';
      subLp.frequency.value = 520;
      subGain.gain.setValueAtTime(0.72 * vol, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      sub.connect(subLp).connect(subGain).connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.17);

      // Resonant violet-plasma energy sweep
      const plasma = ctx.createOscillator();
      const plasmaGain = ctx.createGain();
      plasma.type = 'triangle';
      plasma.frequency.setValueAtTime(1850, now);
      plasma.frequency.exponentialRampToValueAtTime(480, now + 0.11);
      plasmaGain.gain.setValueAtTime(0.28 * vol, now);
      plasmaGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      plasma.connect(plasmaGain).connect(this.masterGain);
      plasma.start(now);
      plasma.stop(now + 0.14);

      // Crystalline harmonic shimmer tail
      const shimmer = ctx.createOscillator();
      const shimmerGain = ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(2640, now + 0.01);
      shimmer.frequency.exponentialRampToValueAtTime(1480, now + 0.17);
      shimmerGain.gain.setValueAtTime(0.14 * vol, now + 0.01);
      shimmerGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      shimmer.connect(shimmerGain).connect(this.masterGain);
      shimmer.start(now + 0.01);
      shimmer.stop(now + 0.19);

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1680, now);
      filter.frequency.exponentialRampToValueAtTime(360, now + 0.17);
      filter.Q.value = 0.88;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.74 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      noise.connect(filter).connect(nGain).connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.21);

      this.scheduleMetallicClick(ctx, now + 0.02, 1080, 0.16 * vol);
    } else if (weapon === 'shotgun') {
      // 12-Gauge M870 heavy boom + wide blast + pump rack clack
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(125, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 0.26);
      subGain.gain.setValueAtTime(0.95 * vol, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
      sub.connect(subGain).connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.3);

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.36);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.95 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      noise.connect(filter).connect(nGain).connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.4);

      if (vol > 0.5) {
        this.scheduleMetallicClick(ctx, now + 0.32, 620, 0.19);
        this.scheduleMetallicClick(ctx, now + 0.43, 880, 0.22);
      }
    } else if (weapon === 'deagle') {
      // .50 AE Hand Cannon crisp supersonic crack
      const punch = ctx.createOscillator();
      const punchGain = ctx.createGain();
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(245, now);
      punch.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      punchGain.gain.setValueAtTime(0.78 * vol, now);
      punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      punch.connect(punchGain).connect(this.masterGain);
      punch.start(now);
      punch.stop(now + 0.18);

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(480, now + 0.22);
      filter.Q.value = 0.65;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.86 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      noise.connect(filter).connect(nGain).connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.25);

      this.scheduleMetallicClick(ctx, now + 0.025, 1450, 0.18 * vol);
    } else if (weapon === 'awp') {
      // Heavy .338 Lapua Magnum cannon boom
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(135, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.28);
      subGain.gain.setValueAtTime(0.95 * vol, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      sub.connect(subGain).connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.36);

      // High-pressure muzzle blast + echoing tail
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3800, now);
      filter.frequency.exponentialRampToValueAtTime(260, now + 0.55);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.9 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      noise.connect(filter).connect(nGain).connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.6);

      // Bolt-action cycle clack if local player shot
      if (vol > 0.5) {
        this.scheduleMetallicClick(ctx, now + 0.34, 1100, 0.14);
        this.scheduleMetallicClick(ctx, now + 0.46, 820, 0.16);
      }
    } else if (weapon === 'p90') {
      // P90 high-velocity 5.7x28mm crisp PDW zip
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(88, now + 0.045);
      oscGain.gain.setValueAtTime(0.38 * vol, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(oscGain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.06);

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2950, now);
      filter.frequency.exponentialRampToValueAtTime(920, now + 0.065);
      filter.Q.value = 1.35;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.42 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      noise.connect(filter).connect(nGain).connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.08);
    } else {
      // MP5 rapid 9mm tactical snap
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(230, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.055);
      oscGain.gain.setValueAtTime(0.42 * vol, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(oscGain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.075);

      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(700, now + 0.075);
      filter.Q.value = 1.2;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.45 * vol, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      noise.connect(filter).connect(nGain).connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.09);
    }
  }

  public playBotShot(weapon: WeaponId, distance: number): void {
    const atten = Math.max(0.04, 1 - distance / 58);
    if (atten <= 0.04) return;
    this.playShot(weapon, atten * 0.48);
  }

  public playReload(durationSec: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Mag release click
    this.scheduleMetallicClick(ctx, now + 0.14, 760, 0.22);
    // Mag pull-out slide
    this.scheduleMetallicClick(ctx, now + durationSec * 0.34, 480, 0.16);
    // Mag insert thud
    this.scheduleMetallicClick(ctx, now + durationSec * 0.64, 340, 0.32);
    // Charging handle rack back + forward snap
    this.scheduleMetallicClick(ctx, now + durationSec * 0.77, 1120, 0.2);
    this.scheduleMetallicClick(ctx, now + durationSec * 0.85, 1380, 0.26);
  }

  public playWeaponEquip(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Tactical fabric/sling draw brush
    const brush = ctx.createBufferSource();
    brush.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    filter.Q.value = 1.1;
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.01, now);
    bGain.gain.linearRampToValueAtTime(0.18, now + 0.04);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    brush.connect(filter).connect(bGain).connect(this.masterGain);
    brush.start(now);
    brush.stop(now + 0.22);

    // Charging handle pull back & bolt snap forward
    this.scheduleMetallicClick(ctx, now + 0.18, 960, 0.19);
    this.scheduleMetallicClick(ctx, now + 0.29, 1320, 0.24);
  }

  public playEmptyClick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleMetallicClick(ctx, ctx.currentTime, 1500, 0.16);
  }

  public playHitmarker(headshot: boolean, killed: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(headshot ? 2100 : 1450, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 1100 : 720, now + 0.045);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);

    if (headshot) {
      const ding = ctx.createOscillator();
      const dGain = ctx.createGain();
      ding.type = 'triangle';
      ding.frequency.setValueAtTime(2900, now);
      dGain.gain.setValueAtTime(0.24, now);
      dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      ding.connect(dGain).connect(this.masterGain);
      ding.start(now);
      ding.stop(now + 0.15);
    }

    if (killed) {
      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(160, now + 0.02);
      thump.frequency.exponentialRampToValueAtTime(55, now + 0.18);
      tGain.gain.setValueAtTime(0.38, now + 0.02);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      thump.connect(tGain).connect(this.masterGain);
      thump.start(now + 0.02);
      thump.stop(now + 0.22);
    }
  }

  /**
   * Realistic visceral sound of a bullet slamming into an enemy's body/kevlar (distinct from gunshot & UI beep).
   */
  public playBulletBodyImpact(headshot: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Heavy low chest/flesh kinetic punch
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(headshot ? 195 : 148, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.075);
    thumpGain.gain.setValueAtTime(0.62, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    thump.connect(thumpGain).connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.1);

    // 2. Wet flesh & ballistic kevlar fiber slap
    const meatNoise = ctx.createBufferSource();
    meatNoise.buffer = this.noiseBuffer;
    const meatFilter = ctx.createBiquadFilter();
    meatFilter.type = 'bandpass';
    meatFilter.frequency.setValueAtTime(headshot ? 1350 : 880, now);
    meatFilter.frequency.exponentialRampToValueAtTime(240, now + 0.09);
    meatFilter.Q.value = 1.45;
    const meatGain = ctx.createGain();
    meatGain.gain.setValueAtTime(0.75, now);
    meatGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    meatNoise.connect(meatFilter).connect(meatGain).connect(this.masterGain);
    meatNoise.start(now);
    meatNoise.stop(now + 0.11);

    // 3. Headshot tactical helmet crunch + high snap
    if (headshot) {
      const crackNoise = ctx.createBufferSource();
      crackNoise.buffer = this.noiseBuffer;
      const crackFilter = ctx.createBiquadFilter();
      crackFilter.type = 'bandpass';
      crackFilter.frequency.setValueAtTime(2750, now);
      crackFilter.Q.value = 1.8;
      const crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(0.68, now);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      crackNoise.connect(crackFilter).connect(crackGain).connect(this.masterGain);
      crackNoise.start(now);
      crackNoise.stop(now + 0.095);
    }
  }

  public playMeleeSwing(meleeId: MeleeId, heavy: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';

    if (meleeId === 'wrench') {
      filter.frequency.setValueAtTime(heavy ? 520 : 680, now);
      filter.frequency.exponentialRampToValueAtTime(170, now + (heavy ? 0.22 : 0.15));
      filter.Q.value = 0.9;
    } else if (meleeId === 'katana') {
      filter.frequency.setValueAtTime(heavy ? 1850 : 2300, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + (heavy ? 0.24 : 0.17));
      filter.Q.value = 1.65;
    } else {
      filter.frequency.setValueAtTime(heavy ? 1600 : 2100, now);
      filter.frequency.exponentialRampToValueAtTime(640, now + (heavy ? 0.16 : 0.11));
      filter.Q.value = 1.4;
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(heavy ? 0.5 : 0.38, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.25 : 0.18));
    whoosh.connect(filter).connect(gain).connect(this.masterGain);
    whoosh.start(now);
    whoosh.stop(now + 0.27);
  }

  public playMeleeHit(meleeId: MeleeId, hitType: 'flesh' | 'head' | 'wall'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    if (hitType === 'wall') {
      const freq = meleeId === 'wrench' ? 460 : meleeId === 'katana' ? 1780 : 1420;
      this.scheduleMetallicClick(ctx, now, freq, 0.34);
      this.scheduleMetallicClick(ctx, now + 0.015, freq * 1.45, 0.2);
      return;
    }

    // Impact thud (strongest on heavy wrench, crisp slash on blades)
    const punch = ctx.createOscillator();
    const pGain = ctx.createGain();
    punch.type = meleeId === 'wrench' ? 'triangle' : 'sine';
    punch.frequency.setValueAtTime(meleeId === 'wrench' ? 140 : 185, now);
    punch.frequency.exponentialRampToValueAtTime(34, now + (meleeId === 'wrench' ? 0.16 : 0.09));
    pGain.gain.setValueAtTime(meleeId === 'wrench' ? 0.85 : 0.62, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + (meleeId === 'wrench' ? 0.18 : 0.11));
    punch.connect(pGain).connect(this.masterGain);
    punch.start(now);
    punch.stop(now + 0.2);

    const slice = ctx.createBufferSource();
    slice.buffer = this.noiseBuffer;
    const sFilter = ctx.createBiquadFilter();
    sFilter.type = 'bandpass';
    sFilter.frequency.setValueAtTime(meleeId === 'wrench' ? 680 : 2100, now);
    sFilter.frequency.exponentialRampToValueAtTime(meleeId === 'wrench' ? 190 : 580, now + 0.12);
    sFilter.Q.value = meleeId === 'wrench' ? 1.1 : 1.7;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.76, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    slice.connect(sFilter).connect(sGain).connect(this.masterGain);
    slice.start(now);
    slice.stop(now + 0.14);

    if (hitType === 'head' || meleeId === 'wrench') {
      this.scheduleMetallicClick(ctx, now, hitType === 'head' ? 1950 : 620, 0.26);
    }
  }

  public playHurt(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(filter).connect(gain).connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.13);
  }

  public playFootstep(sprinting: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    this.stepParity = 1 - this.stepParity;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.stepParity === 0 ? 360 : 300;

    const gain = ctx.createGain();
    const amp = sprinting ? 0.2 : 0.12;
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    noise.connect(filter).connect(gain).connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.095);
  }

  public playLandImpact(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    sGain.gain.setValueAtTime(0.26, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    sub.connect(sGain).connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.17);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(filter).connect(nGain).connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.14);
  }

  public playDeathGroan(distance = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;

    const vol = distance <= 0 ? 1.0 : Math.max(0.06, (1 - distance / 42) * 0.72);
    if (vol <= 0.06) return;

    const now = ctx.currentTime;
    const basePitch = 132 + Math.random() * 28;

    // 1. Vocal glottal source ("Ahh... / آه...") swept through 2 parallel vowel formants
    const voiceOsc = ctx.createOscillator();
    voiceOsc.type = 'sawtooth';
    voiceOsc.frequency.setValueAtTime(basePitch, now);
    voiceOsc.frequency.exponentialRampToValueAtTime(basePitch * 0.56, now + 0.52);

    const vibrato = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vibrato.frequency.value = 6.5;
    vibGain.gain.value = 3.5;
    vibrato.connect(vibGain).connect(voiceOsc.frequency);

    const formant1 = ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.frequency.setValueAtTime(740, now);
    formant1.frequency.exponentialRampToValueAtTime(450, now + 0.5);
    formant1.Q.value = 5.2;

    const formant2 = ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.frequency.setValueAtTime(1180, now);
    formant2.frequency.exponentialRampToValueAtTime(840, now + 0.5);
    formant2.Q.value = 6.2;

    const vGain1 = ctx.createGain();
    vGain1.gain.setValueAtTime(0.01, now);
    vGain1.gain.linearRampToValueAtTime(0.55 * vol, now + 0.045);
    vGain1.gain.exponentialRampToValueAtTime(0.001, now + 0.56);

    const vGain2 = ctx.createGain();
    vGain2.gain.setValueAtTime(0.01, now);
    vGain2.gain.linearRampToValueAtTime(0.32 * vol, now + 0.05);
    vGain2.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

    voiceOsc.connect(formant1).connect(vGain1).connect(this.masterGain);
    voiceOsc.connect(formant2).connect(vGain2).connect(this.masterGain);
    voiceOsc.start(now);
    vibrato.start(now);
    voiceOsc.stop(now + 0.58);
    vibrato.stop(now + 0.58);

    // 2. Breathy exhale rush ("Hhh...")
    const breath = ctx.createBufferSource();
    breath.buffer = this.noiseBuffer;
    const bFilter = ctx.createBiquadFilter();
    bFilter.type = 'bandpass';
    bFilter.frequency.setValueAtTime(920, now);
    bFilter.frequency.exponentialRampToValueAtTime(420, now + 0.55);
    bFilter.Q.value = 1.4;
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.01, now);
    bGain.gain.linearRampToValueAtTime(0.22 * vol, now + 0.06);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    breath.connect(bFilter).connect(bGain).connect(this.masterGain);
    breath.start(now);
    breath.stop(now + 0.62);

    // 3. Heavy body collapse thud onto the ground (~0.34s after hit)
    const thudAt = now + 0.34;
    const bodySub = ctx.createOscillator();
    const bodySubGain = ctx.createGain();
    bodySub.type = 'sine';
    bodySub.frequency.setValueAtTime(88, thudAt);
    bodySub.frequency.exponentialRampToValueAtTime(30, thudAt + 0.18);
    bodySubGain.gain.setValueAtTime(0.001, thudAt);
    bodySubGain.gain.linearRampToValueAtTime(0.55 * vol, thudAt + 0.015);
    bodySubGain.gain.exponentialRampToValueAtTime(0.001, thudAt + 0.22);
    bodySub.connect(bodySubGain).connect(this.masterGain);
    bodySub.start(thudAt);
    bodySub.stop(thudAt + 0.24);

    const bodyNoise = ctx.createBufferSource();
    bodyNoise.buffer = this.noiseBuffer;
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.value = 250;
    const bodyNoiseGain = ctx.createGain();
    bodyNoiseGain.gain.setValueAtTime(0.32 * vol, thudAt);
    bodyNoiseGain.gain.exponentialRampToValueAtTime(0.001, thudAt + 0.16);
    bodyNoise.connect(bodyFilter).connect(bodyNoiseGain).connect(this.masterGain);
    bodyNoise.start(thudAt);
    bodyNoise.stop(thudAt + 0.18);
  }

  public playSlide(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.45);
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    noise.connect(filter).connect(gain).connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.5);
  }

  public playJumpTakeoff(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Boot push-off thud
    const push = ctx.createOscillator();
    const pGain = ctx.createGain();
    push.type = 'sine';
    push.frequency.setValueAtTime(115, now);
    push.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    pGain.gain.setValueAtTime(0.18, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    push.connect(pGain).connect(this.masterGain);
    push.start(now);
    push.stop(now + 0.11);

    // Light gear/cloth upward burst
    const cloth = ctx.createBufferSource();
    cloth.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(1150, now + 0.12);
    filter.Q.value = 1.1;
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.12, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    cloth.connect(filter).connect(cGain).connect(this.masterGain);
    cloth.start(now);
    cloth.stop(now + 0.14);
  }

  public playCrystalShatter(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Sub crystal fracture burst
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(185, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    tGain.gain.setValueAtTime(0.45, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    thump.connect(tGain).connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.25);

    // 2. Sparkling multi-tone diamond fracture chimes
    const chimes = [2217.46, 2793.83, 3322.44, 3951.07, 4434.92];
    chimes.forEach((freq, idx) => {
      const startAt = now + idx * 0.028;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startAt);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, startAt + 0.26);
      gain.gain.setValueAtTime(0.22, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.28);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(startAt);
      osc.stop(startAt + 0.3);
    });

    // 3. High crystalline dust scatter noise
    const scatter = ctx.createBufferSource();
    scatter.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2800, now);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.28, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    scatter.connect(filter).connect(sGain).connect(this.masterGain);
    scatter.start(now);
    scatter.stop(now + 0.4);
  }

  public playUiClick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.035);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playDeploy(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [220, 330, 440].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.18, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.25);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.26);
    });
  }

  public playMatchEnd(victory: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = victory ? [392, 493.88, 587.33, 783.99] : [330, 293.66, 246.94, 196];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1600;
      osc.frequency.setValueAtTime(freq, now + idx * 0.13);
      gain.gain.setValueAtTime(0.16, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.13 + 0.45);
      osc.connect(filter).connect(gain).connect(this.masterGain!);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.46);
    });
  }

  public playParachuteDropCue(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Tactical supply drop incoming radio 2-tone ping
    [660, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.14, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.18);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.2);
    });
  }

  public playCrateOpen(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Two heavy latch snaps
    this.scheduleMetallicClick(ctx, now, 780, 0.28);
    this.scheduleMetallicClick(ctx, now + 0.08, 1020, 0.26);

    // Hydraulic lid lift + loot spill rattle
    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(550, now + 0.06);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.35);
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now + 0.06);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    air.connect(filter).connect(gain).connect(this.masterGain);
    air.start(now + 0.06);
    air.stop(now + 0.45);
  }

  public playLootPickup(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.scheduleMetallicClick(ctx, now, 1180, 0.2);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.11);
    gain.gain.setValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now + 0.02);
    osc.stop(now + 0.14);
  }

  public playMedkitHeal(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Bandage wrap / stim hiss
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.01, now);
    hGain.gain.linearRampToValueAtTime(0.16, now + 0.08);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    hiss.connect(filter).connect(hGain).connect(this.masterGain);
    hiss.start(now);
    hiss.stop(now + 0.58);

    // Restorative ascending triad
    [440, 554.37, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.25 + idx * 0.12);
      gain.gain.setValueAtTime(0.16, now + 0.25 + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25 + idx * 0.12 + 0.35);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(now + 0.25 + idx * 0.12);
      osc.stop(now + 0.25 + idx * 0.12 + 0.37);
    });
  }

  private scheduleMetallicClick(
    ctx: AudioContext,
    when: number,
    freq: number,
    volume: number
  ): void {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, when + 0.035);
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.045);
    osc.connect(gain).connect(this.masterGain);
    osc.start(when);
    osc.stop(when + 0.05);
  }
}
