import { SoundEvent } from '../types';
import { platformStorage } from '../../platform/storage';

/**
 * Procedural Web Audio military SFX synthesizer.
 * Zero external audio assets needed; unlocks cleanly on first click/tap for Web & Mobile WebViews.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = platformStorage.getMuted();
  private lastPlayed: Partial<Record<SoundEvent, number>> = {};

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.7);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    platformStorage.setMuted(muted);
  }

  public play(event: SoundEvent): void {
    if (this.muted) return;

    const nowMs = performance.now();
    const minIntervalMs =
      event === 'mg_fire' || event === 'ciws_fire' || event === 'laser_fire'
        ? 55
        : event === 'explosion' || event === 'enemy_fire'
          ? 75
          : event === 'hit_armor'
            ? 90
            : 25;

    const prev = this.lastPlayed[event] ?? 0;
    if (nowMs - prev < minIntervalMs) return;
    this.lastPlayed[event] = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;

    switch (event) {
      case 'mg_fire':
        this.playNoiseBurst(ctx, t, 0.045, 1100, 'bandpass', 0.08);
        this.playTone(ctx, t, 170, 75, 0.04, 'sawtooth', 0.045);
        break;
      case 'ciws_fire':
        this.playTone(ctx, t, 420, 140, 0.035, 'sawtooth', 0.055);
        this.playNoiseBurst(ctx, t, 0.035, 2200, 'highpass', 0.055);
        break;
      case 'laser_fire':
        this.playTone(ctx, t, 1280, 640, 0.09, 'sine', 0.085);
        this.playTone(ctx, t, 1920, 960, 0.07, 'triangle', 0.045);
        break;
      case 'missile_launch':
        this.playNoiseBurst(ctx, t, 0.22, 950, 'bandpass', 0.13);
        this.playTone(ctx, t, 310, 620, 0.18, 'triangle', 0.05);
        break;
      case 'artillery_fire':
        this.playTone(ctx, t, 125, 38, 0.24, 'sine', 0.2);
        this.playNoiseBurst(ctx, t, 0.2, 420, 'lowpass', 0.16);
        break;
      case 'enemy_fire':
        this.playTone(ctx, t, 260, 110, 0.06, 'sawtooth', 0.04);
        break;
      case 'explosion':
        this.playTone(ctx, t, 95, 26, 0.3, 'sine', 0.19);
        this.playNoiseBurst(ctx, t, 0.28, 520, 'lowpass', 0.17);
        break;
      case 'hit_armor':
        this.playTone(ctx, t, 920, 620, 0.05, 'triangle', 0.035);
        break;
      case 'build':
        this.playTone(ctx, t, 280, 420, 0.07, 'square', 0.07);
        this.playTone(ctx, t + 0.06, 420, 560, 0.08, 'triangle', 0.07);
        break;
      case 'upgrade':
        this.playTone(ctx, t, 440, 660, 0.08, 'triangle', 0.09);
        this.playTone(ctx, t + 0.08, 660, 880, 0.12, 'triangle', 0.09);
        break;
      case 'sell':
        this.playTone(ctx, t, 680, 420, 0.09, 'triangle', 0.08);
        break;
      case 'tower_down':
        this.playTone(ctx, t, 240, 55, 0.32, 'sawtooth', 0.14);
        this.playNoiseBurst(ctx, t, 0.24, 650, 'lowpass', 0.16);
        break;
      case 'tower_repaired':
        this.playTone(ctx, t, 520, 780, 0.09, 'triangle', 0.09);
        this.playTone(ctx, t + 0.09, 780, 1040, 0.11, 'triangle', 0.09);
        break;
      case 'hq_hit':
        this.playTone(ctx, t, 180, 120, 0.18, 'sawtooth', 0.16);
        this.playTone(ctx, t + 0.14, 150, 90, 0.22, 'sawtooth', 0.14);
        break;
      case 'wave_start':
        this.playTone(ctx, t, 330, 440, 0.12, 'triangle', 0.1);
        this.playTone(ctx, t + 0.13, 440, 587, 0.16, 'triangle', 0.1);
        break;
      case 'wave_clear':
        this.playTone(ctx, t, 523, 659, 0.1, 'triangle', 0.09);
        this.playTone(ctx, t + 0.11, 659, 784, 0.16, 'triangle', 0.09);
        break;
      case 'victory':
        this.playTone(ctx, t, 523, 523, 0.12, 'triangle', 0.12);
        this.playTone(ctx, t + 0.13, 659, 659, 0.12, 'triangle', 0.12);
        this.playTone(ctx, t + 0.26, 784, 1046, 0.3, 'triangle', 0.14);
        break;
      case 'defeat':
        this.playTone(ctx, t, 320, 240, 0.22, 'sawtooth', 0.11);
        this.playTone(ctx, t + 0.23, 240, 150, 0.35, 'sawtooth', 0.12);
        break;
      case 'thunder':
        this.playNoiseBurst(ctx, t, 0.55, 190, 'lowpass', 0.16);
        this.playTone(ctx, t, 78, 32, 0.5, 'sine', 0.14);
        break;
      case 'tomahawk_launch':
        this.playNoiseBurst(ctx, t, 0.55, 720, 'bandpass', 0.22);
        this.playTone(ctx, t, 140, 540, 0.42, 'sawtooth', 0.08);
        this.playTone(ctx, t, 95, 48, 0.35, 'sine', 0.18);
        break;
      case 'tomahawk_boom':
        this.playTone(ctx, t, 115, 22, 0.65, 'sine', 0.28);
        this.playNoiseBurst(ctx, t, 0.58, 380, 'lowpass', 0.26);
        this.playNoiseBurst(ctx, t + 0.04, 0.32, 1300, 'bandpass', 0.14);
        break;
      case 'a10_brrrt':
        // Iconic A-10 GAU-8 30mm low-frequency buzzing BRRRT!
        this.playTone(ctx, t, 78, 66, 0.45, 'sawtooth', 0.22);
        this.playTone(ctx, t, 156, 132, 0.45, 'square', 0.11);
        this.playNoiseBurst(ctx, t, 0.46, 820, 'bandpass', 0.18);
        break;
      case 'orbital_beam':
        // Deep sci-fi satellite laser discharge roar
        this.playTone(ctx, t, 880, 140, 0.6, 'sawtooth', 0.16);
        this.playTone(ctx, t, 1320, 440, 0.55, 'sine', 0.14);
        this.playNoiseBurst(ctx, t, 0.55, 1500, 'bandpass', 0.18);
        break;
      case 'nuke_boom':
        // Earth-shattering thermonuclear shockwave & rolling rumble
        this.playTone(ctx, t, 90, 18, 1.35, 'sine', 0.34);
        this.playTone(ctx, t + 0.08, 140, 24, 1.1, 'sawtooth', 0.16);
        this.playNoiseBurst(ctx, t, 0.7, 260, 'lowpass', 0.32);
        this.playNoiseBurst(ctx, t + 0.15, 0.7, 620, 'bandpass', 0.18);
        break;
    }
  }

  private playTone(
    ctx: AudioContext,
    startTime: number,
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    frequency: number,
    filterType: BiquadFilterType,
    volume: number
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }
}

export const soundEngine = new SoundEngine();
