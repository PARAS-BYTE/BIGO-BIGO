import type { GsapLike } from '../lib/cdnLibs';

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
    this.listeners.clear();
  }
}
