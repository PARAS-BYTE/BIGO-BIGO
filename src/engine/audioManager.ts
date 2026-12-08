import { zzfx, ZZFX } from 'zzfx';
import type { GsapLike } from '../lib/cdnLibs';
import { VoiceEngine } from './voiceEngine';

export type SfxType =
  | 'click'
  | 'key'
  | 'send'
  | 'sweep'
  | 'finish'
  | 'warp'
  | 'portalBoost'
  | 'lights'
  | 'cakeDrop'
  | 'candleOut'
  | 'knifeSlice'
  | 'sliceDrop'
  | 'plateLand'
  | 'dustbinDrop'
  | 'dustbinSlip'
  | 'sliceEscape'
  | 'pop'
  | 'sparkle'
  | 'bloom'
  | 'lantern'
  | 'polaroid'
  | 'finale'
  | 'envelope'
  | 'quest'
  | 'xp'
  | 'diaryFlip'
  | 'diarySeal';

export interface AudioState {
  started: boolean;
  muted: boolean;
  source: 'zzfx' | 'idle';
}

type AudioListener = (state: AudioState) => void;

const BLOOM_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5];
const PLATE_FREQS = [440, 493.88, 523.25, 587.33, 659.25, 783.99, 880];

/**
 * Event-driven layered WebAudio + ZzFX sound engine.
 * Synthesizes crisp tactile chimes, paper flips, portal boosts, quest fanfares,
 * and harmonic shimmers with zero external asset loading.
 */
export class AudioManager {
  private voice = new VoiceEngine();
  private lastKeyAt = 0;
  private webCtx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private state: AudioState = {
    started: false,
    muted: false,
    source: 'idle',
  };
  private listeners = new Set<AudioListener>();

  constructor(_musicUrl?: string) {
    try {
      ZZFX.volume = 0.52;
    } catch {
      // Ignore in non-browser test runners
    }
  }

  setGsap(_gsap: GsapLike): void {
    // Kept for API compatibility.
  }

  getState(): AudioState {
    return { ...this.state };
  }

  subscribe(listener: AudioListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  private getWebContext(): AudioContext | null {
    try {
      if (ZZFX.audioContext) {
        this.webCtx = ZZFX.audioContext;
      } else if (!this.webCtx && typeof window !== 'undefined') {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctor) this.webCtx = new Ctor();
      }
      if (this.webCtx && this.webCtx.state === 'suspended') {
        void this.webCtx.resume().catch(() => {});
      }
      return this.webCtx;
    } catch {
      return null;
    }
  }

  private resumeAudioContext(): void {
    void this.getWebContext();
  }

  /**
   * Plays a soft warm harmonic note (fundamental + octave shimmer).
   */
  private playHarmonicTone(
    freq: number,
    options: {
      delay?: number;
      duration?: number;
      peak?: number;
      type?: OscillatorType;
      slideTo?: number;
      pan?: number;
    } = {}
  ): void {
    const ac = this.getWebContext();
    if (!ac || this.state.muted) return;
    const {
      delay = 0,
      duration = 0.38,
      peak = 0.08,
      type = 'sine',
      slideTo,
      pan = 0,
    } = options;
    const startAt = ac.currentTime + delay;

    const osc = ac.createOscillator();
    const overtone = ac.createOscillator();
    const gain = ac.createGain();
    const overtoneGain = ac.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), startAt + duration * 0.85);
    }

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, startAt);
    overtoneGain.gain.setValueAtTime(0.24, startAt);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    let outputNode: AudioNode = gain;
    if (typeof ac.createStereoPanner === 'function' && pan !== 0) {
      const panner = ac.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), startAt);
      gain.connect(panner);
      outputNode = panner;
    }

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    outputNode.connect(ac.destination);

    osc.start(startAt);
    overtone.start(startAt);
    osc.stop(startAt + duration + 0.03);
    overtone.stop(startAt + duration + 0.03);
  }

  /**
   * Plays a filtered white-noise burst for paper page turns, whooshes, or flame puffs.
   */
  private playFilteredNoise(
    fromFreq: number,
    toFreq: number,
    duration = 0.28,
    peak = 0.06,
    q = 1.2
  ): void {
    const ac = this.getWebContext();
    if (!ac || this.state.muted) return;
    if (!this.noiseBuf) {
      const len = Math.floor(ac.sampleRate * 0.9);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuf;

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(fromFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, toFreq), now + duration);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + duration * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  /**
   * Unlocks audio context on first gesture.
   */
  start(): void {
    this.resumeAudioContext();
    this.voice.init();
    if (!this.state.started) {
      this.state = { ...this.state, started: true, source: 'zzfx' };
      this.emit();
    }
  }

  toggleMute(): void {
    const nextMuted = !this.state.muted;
    this.state = { ...this.state, muted: nextMuted };
    try {
      ZZFX.volume = nextMuted ? 0 : 0.52;
    } catch {
      // Ignore
    }
    this.voice.setMuted(nextMuted);
    this.emit();
  }

  speak(text: string, interrupt = true): void {
    if (this.state.muted) return;
    this.voice.speak(text, interrupt);
  }

  stopVoice(): void {
    this.voice.stop();
  }

  /**
   * Plays layered ZzFX + WebAudio studio sound effects tailored to each action.
   */
  playSfx(type: SfxType, index = 0): void {
    if (this.state.muted) return;
    try {
      this.resumeAudioContext();

      switch (type) {
        case 'click':
          this.playHarmonicTone(880, { duration: 0.11, peak: 0.06, slideTo: 1120 });
          zzfx(0.45, 0.02, 740, 0, 0.015, 0.045, 0, 1.3, 9);
          break;

        case 'key': {
          const now = performance.now();
          if (now - this.lastKeyAt < 50) return;
          this.lastKeyAt = now;
          this.playHarmonicTone(980 + (index % 5) * 45, { duration: 0.055, peak: 0.032, type: 'triangle' });
          break;
        }

        case 'send':
          this.playHarmonicTone(523.25, { duration: 0.14, peak: 0.07 });
          this.playHarmonicTone(783.99, { delay: 0.055, duration: 0.22, peak: 0.075 });
          break;

        case 'sweep':
          this.playFilteredNoise(280, 1450, 0.34, 0.055, 0.9);
          this.playHarmonicTone(330, { duration: 0.28, peak: 0.05, slideTo: 523.25 });
          break;

        case 'finish':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            this.playHarmonicTone(f, { delay: i * 0.06, duration: 0.45, peak: 0.075 });
          });
          break;

        case 'warp':
          this.playFilteredNoise(180, 2200, 0.65, 0.065, 0.85);
          this.playHarmonicTone(220, { duration: 0.55, peak: 0.06, slideTo: 660, pan: -0.35 });
          this.playHarmonicTone(330, { delay: 0.1, duration: 0.58, peak: 0.055, slideTo: 987.77, pan: 0.35 });
          zzfx(0.85, 0.02, 118, 0.1, 0.36, 0.48, 2, 1.3, 6);
          break;

        case 'portalBoost':
          this.playFilteredNoise(540, 3800, 0.36, 0.075, 1.3);
          [587.33, 880, 1174.66, 1567.98].forEach((f, i) => {
            this.playHarmonicTone(f, {
              delay: i * 0.038,
              duration: 0.42,
              peak: 0.075,
              pan: (i - 1.5) * 0.35,
            });
          });
          break;

        case 'xp':
          this.playHarmonicTone(783.99, { duration: 0.15, peak: 0.065, pan: -0.2 });
          this.playHarmonicTone(1174.66, { delay: 0.055, duration: 0.28, peak: 0.07, pan: 0.2 });
          break;

        case 'quest':
          [523.25, 659.25, 783.99, 987.77, 1318.51].forEach((f, i) => {
            this.playHarmonicTone(f, {
              delay: i * 0.065,
              duration: 0.44,
              peak: 0.072,
              pan: (i - 2) * 0.22,
            });
          });
          break;

        case 'diaryFlip':
          this.playFilteredNoise(1200, 3200, 0.22, 0.065, 1.4);
          this.playHarmonicTone(523.25 + (index % 5) * 65, {
            delay: 0.04,
            duration: 0.24,
            peak: 0.052,
            type: 'triangle',
          });
          break;

        case 'diarySeal':
          zzfx(0.95, 0.02, 86, 0.005, 0.07, 0.22, 0, 1.5, -10);
          [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
            this.playHarmonicTone(f, {
              delay: 0.05 + i * 0.07,
              duration: 0.72,
              peak: 0.075,
              pan: (i - 2) * 0.25,
            });
          });
          break;

        case 'lights':
          zzfx(0.7, 0, 1420, 0, 0.01, 0.035, 1, 1.4, -18);
          [440, 554.37, 659.25, 880].forEach((f, i) => {
            this.playHarmonicTone(f, { delay: 0.03 + i * 0.045, duration: 0.48, peak: 0.068 });
          });
          break;

        case 'cakeDrop':
          zzfx(1.25, 0.02, 92, 0.005, 0.09, 0.24, 0, 1.7, -14, 0, 0, 0, 0, 0.2);
          this.playHarmonicTone(587.33, { delay: 0.04, duration: 0.26, peak: 0.05 });
          break;

        case 'candleOut':
          this.playFilteredNoise(900, 280, 0.18, 0.055, 1.1);
          this.playHarmonicTone(659.25 + index * 55, { delay: 0.03, duration: 0.22, peak: 0.042 });
          break;

        case 'knifeSlice':
          this.playFilteredNoise(1800, 620, 0.22, 0.065, 1.6);
          zzfx(0.75, 0.04, 680, 0.02, 0.1, 0.16, 3, 1.4, -18);
          break;

        case 'sliceDrop':
          zzfx(0.85, 0.02, 175, 0.005, 0.04, 0.14, 0, 1.3, -9);
          this.playHarmonicTone(1174.66, { delay: 0.02, duration: 0.22, peak: 0.055 });
          break;

        case 'plateLand': {
          const freq = PLATE_FREQS[index % PLATE_FREQS.length];
          zzfx(0.6, 0.02, 165, 0, 0.025, 0.08, 0, 1.3, -8);
          this.playHarmonicTone(freq, { duration: 0.24, peak: 0.055, pan: ((index % 5) - 2) * 0.2 });
          break;
        }

        case 'dustbinSlip':
          this.playHarmonicTone(760, { duration: 0.26, peak: 0.065, slideTo: 240 });
          break;

        case 'dustbinDrop':
          zzfx(1.35, 0.02, 84, 0.005, 0.11, 0.26, 0, 1.9, -12, 0, 0, 0, 0, 0.3);
          this.playHarmonicTone(240, { delay: 0.04, duration: 0.18, peak: 0.06, slideTo: 120 });
          break;

        case 'sliceEscape':
          this.playHarmonicTone(320, { duration: 0.24, peak: 0.065, slideTo: 880 });
          break;

        case 'pop':
          zzfx(1.15, 0.05, 165, 0, 0.04, 0.16, 4, 1.7, -16, 0, 0, 0, 0, 1.1);
          [587.33, 880, 1174.66].forEach((f, i) => {
            this.playHarmonicTone(f, { delay: i * 0.04, duration: 0.36, peak: 0.065 });
          });
          break;

        case 'sparkle':
          [880, 1046.5, 1318.51, 1567.98, 2093].forEach((freq, i) => {
            this.playHarmonicTone(freq, {
              delay: i * 0.05,
              duration: 0.32,
              peak: 0.052,
              pan: (i - 2) * 0.28,
            });
          });
          break;

        case 'bloom': {
          const f = BLOOM_FREQS[index % BLOOM_FREQS.length];
          this.playHarmonicTone(f, { duration: 0.48, peak: 0.065, pan: ((index % 5) - 2) * 0.2 });
          this.playHarmonicTone(f * 1.5, { delay: 0.04, duration: 0.38, peak: 0.038 });
          break;
        }

        case 'lantern':
          this.playFilteredNoise(280, 1100, 0.45, 0.048, 0.9);
          this.playHarmonicTone(440, { duration: 0.52, peak: 0.055, slideTo: 659.25 });
          this.playHarmonicTone(880, { delay: 0.08, duration: 0.48, peak: 0.045 });
          break;

        case 'polaroid':
          this.playFilteredNoise(2400, 900, 0.06, 0.07, 1.2);
          this.playHarmonicTone(659.25, { delay: 0.035, duration: 0.24, peak: 0.055 });
          this.playHarmonicTone(987.77, { delay: 0.07, duration: 0.24, peak: 0.04 });
          break;

        case 'envelope':
          this.playFilteredNoise(900, 2100, 0.22, 0.05, 1.1);
          this.playHarmonicTone(587.33, { delay: 0.04, duration: 0.36, peak: 0.06 });
          break;

        case 'finale':
          zzfx(1.05, 0.04, 150, 0, 0.045, 0.18, 4, 1.6, -14, 0, 0, 0, 0, 0.9);
          [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
            this.playHarmonicTone(freq, {
              delay: i * 0.075,
              duration: 0.65,
              peak: 0.072,
              pan: (i - 2) * 0.25,
            });
          });
          break;
      }
    } catch {
      // Ignore SFX errors on restricted devices
    }
  }

  destroy(): void {
    this.voice.destroy();
    this.listeners.clear();
  }
}
