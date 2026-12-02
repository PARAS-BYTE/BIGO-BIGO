import type { GsapLike } from '../lib/cdnLibs';

export type SfxType =
  | 'click'
  | 'warp'
  | 'lights'
  | 'sparkle'
  | 'pop'
  | 'envelope'
  | 'key';

export interface AudioState {
  started: boolean;
  muted: boolean;
  source: 'url' | 'synth' | 'idle';
}

type AudioListener = (state: AudioState) => void;

/**
 * Manages background music cleanly:
 * - If CONFIG.musicUrl is provided, streams and loops that audio file with smooth volume fade.
 * - If CONFIG.musicUrl is empty, plays a gentle procedural Web Audio space-chime ambient pad
 *   so the user still gets warm, muteable cosmic audio on tap.
 */
export class AudioManager {
  private musicUrl: string;
  private audioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private sfxCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private chimeTimer: number | null = null;
  private gsap: GsapLike | null = null;
  private state: AudioState = {
    started: false,
    muted: false,
    source: 'idle',
  };
  private listeners = new Set<AudioListener>();

  constructor(musicUrl: string) {
    this.musicUrl = musicUrl.trim();
  }

  setGsap(gsap: GsapLike): void {
    this.gsap = gsap;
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

  /**
   * Called on user interaction (e.g. Chapter 0 "Tap to begin").
   */
  start(): void {
    if (this.state.started) {
      if (this.audioEl && this.audioEl.paused && !this.state.muted) {
        this.audioEl.play().catch(() => {});
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return;
    }

    if (this.musicUrl) {
      this.startUrlAudio();
    } else {
      this.startAmbientSynth();
    }
  }

  private startUrlAudio(): void {
    try {
      const el = new Audio(this.musicUrl);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      el.muted = this.state.muted;
      this.audioEl = el;
      this.state = { ...this.state, started: true, source: 'url' };
      this.emit();

      el.play()
        .then(() => {
          if (this.gsap && !this.state.muted) {
            this.gsap.to(el, { volume: 0.45, duration: 1.4, ease: 'power2.out' });
          } else {
            el.volume = this.state.muted ? 0 : 0.45;
          }
        })
        .catch(() => {
          // Autoplay or network blocked; fall back gracefully without crashing
        });
    } catch {
      // Ignore audio creation errors on restricted devices
    }
  }

  private startAmbientSynth(): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(this.state.muted ? 0 : 0.06, ctx.currentTime);
      master.connect(ctx.destination);

      this.audioCtx = ctx;
      this.masterGain = master;
      this.state = { ...this.state, started: true, source: 'synth' };
      this.emit();

      // Warm friendly major-pentatonic cosmic chime notes (C4, E4, G4, A4, B4, D5, E5)
      const notes = [261.63, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25];
      let step = 0;

      const triggerChime = () => {
        if (!this.audioCtx || !this.masterGain) return;
        if (this.state.muted || this.audioCtx.state === 'suspended') return;

        const now = this.audioCtx.currentTime;
        const freq = notes[step % notes.length];
        step += 1 + (step % 2);

        const osc = this.audioCtx.createOscillator();
        const env = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.42, now + 0.18);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

        osc.connect(env);
        env.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 2.7);
      };

      if (ctx.state === 'suspended') {
        ctx.resume().then(triggerChime).catch(() => {});
      } else {
        triggerChime();
      }

      this.chimeTimer = window.setInterval(triggerChime, 2100);
    } catch {
      // Silently handle devices where Web Audio is unavailable
    }
  }

  toggleMute(): void {
    const nextMuted = !this.state.muted;
    this.state = { ...this.state, muted: nextMuted };

    if (this.audioEl) {
      this.audioEl.muted = nextMuted;
      if (!nextMuted && this.state.started) {
        this.audioEl.volume = 0.45;
        if (this.audioEl.paused) {
          this.audioEl.play().catch(() => {});
        }
      }
    }

    if (this.audioCtx && this.masterGain) {
      const now = this.audioCtx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(nextMuted ? 0 : 0.06, now, 0.08);
      if (!nextMuted && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    }

    this.emit();
  }

  /**
   * Plays a crisp procedural Web Audio sound effect (never throws on restricted devices).
   */
  playSfx(type: SfxType): void {
    if (this.state.muted) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.sfxCtx) {
        this.sfxCtx = new AudioCtx();
      }
      const ctx = this.sfxCtx;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;

      const playTone = (
        freqStart: number,
        freqEnd: number,
        duration: number,
        gainPeak: number,
        oscType: OscillatorType = 'sine',
        delay = 0
      ) => {
        const t0 = now + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = oscType;
        osc.frequency.setValueAtTime(freqStart, t0);
        if (freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
        }
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.02, duration * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + duration + 0.02);
      };

      const playFilteredNoise = (
        duration: number,
        freqStart: number,
        freqMid: number,
        freqEnd: number,
        gainPeak: number
      ) => {
        const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
        const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < sampleCount; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.6, now);
        filter.frequency.setValueAtTime(freqStart, now);
        filter.frequency.exponentialRampToValueAtTime(freqMid, now + duration * 0.45);
        filter.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainPeak, now + duration * 0.35);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + duration + 0.02);
      };

      switch (type) {
        case 'click':
          playTone(760, 1180, 0.085, 0.09, 'sine', 0);
          playTone(1520, 1760, 0.06, 0.035, 'triangle', 0.012);
          break;

        case 'key':
          playTone(980, 740, 0.025, 0.025, 'triangle', 0);
          break;

        case 'warp':
          playFilteredNoise(1.05, 180, 1450, 260, 0.085);
          playTone(220, 440, 0.55, 0.055, 'sine', 0.05);
          playTone(523.25, 659.25, 0.75, 0.045, 'triangle', 0.22);
          playTone(783.99, 1046.5, 0.65, 0.04, 'sine', 0.36);
          break;

        case 'lights':
          playTone(329.63, 329.63, 0.25, 0.075, 'triangle', 0);
          playTone(415.3, 415.3, 0.25, 0.075, 'triangle', 0.06);
          playTone(493.88, 493.88, 0.3, 0.08, 'sine', 0.12);
          playTone(659.25, 659.25, 0.48, 0.095, 'sine', 0.18);
          break;

        case 'sparkle':
          playTone(1046.5, 1046.5, 0.32, 0.06, 'sine', 0);
          playTone(1318.5, 1318.5, 0.34, 0.055, 'sine', 0.065);
          playTone(1567.98, 1567.98, 0.38, 0.055, 'sine', 0.13);
          playTone(1975.53, 1975.53, 0.45, 0.05, 'triangle', 0.19);
          break;

        case 'pop':
          playTone(190, 62, 0.12, 0.14, 'sine', 0);
          playFilteredNoise(0.14, 900, 2200, 700, 0.09);
          playTone(587.33, 880, 0.28, 0.06, 'triangle', 0.05);
          playTone(1174.66, 1567.98, 0.34, 0.05, 'sine', 0.11);
          break;

        case 'envelope':
          playFilteredNoise(0.24, 500, 1300, 420, 0.06);
          playTone(523.25, 659.25, 0.32, 0.065, 'sine', 0.06);
          playTone(783.99, 1046.5, 0.42, 0.055, 'triangle', 0.14);
          break;
      }
    } catch {
      // Ignore SFX errors on restricted devices
    }
  }

  destroy(): void {
    if (this.chimeTimer !== null) {
      window.clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
      this.masterGain = null;
    }
    if (this.sfxCtx) {
      this.sfxCtx.close().catch(() => {});
      this.sfxCtx = null;
    }
    this.listeners.clear();
  }
}
