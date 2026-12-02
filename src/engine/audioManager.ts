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
  | 'envelope';

export interface AudioState {
  started: boolean;
  muted: boolean;
  source: 'zzfx' | 'idle';
}

type AudioListener = (state: AudioState) => void;

const BLOOM_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5];
const PLATE_FREQS = [440, 493.88, 523.25, 587.33, 659.25, 783.99, 880];

/**
 * Event-driven audio & voice engine powered by `zzfx` (sound effects) and `speak-tts`
 * (young-boy male narrator voice). Zero continuous background tune or loop.
 */
export class AudioManager {
  private voice = new VoiceEngine();
  private lastKeyAt = 0;
  private state: AudioState = {
    started: false,
    muted: false,
    source: 'idle',
  };
  private listeners = new Set<AudioListener>();

  constructor(_musicUrl?: string) {
    // Boost ZzFX master level so SFX are crisp, punchy, and clearly audible.
    try {
      ZZFX.volume = 0.55;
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

  private resumeAudioContext(): void {
    try {
      if (ZZFX.audioContext && ZZFX.audioContext.state === 'suspended') {
        void ZZFX.audioContext.resume().catch(() => {});
      }
    } catch {
      // Ignore in restricted environments
    }
  }

  /**
   * Unlocks ZzFX AudioContext and initializes the boy voice engine on first gesture.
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
      ZZFX.volume = nextMuted ? 0 : 0.55;
    } catch {
      // Ignore
    }
    this.voice.setMuted(nextMuted);
    this.emit();
  }

  /**
   * Speaks a story line or prompt aloud using the boy-male voice engine.
   */
  speak(text: string, interrupt = true): void {
    if (this.state.muted) return;
    this.voice.speak(text, interrupt);
  }

  stopVoice(): void {
    this.voice.stop();
  }

  /**
   * Plays a punchy, layered ZzFX sound effect tailored to each interaction or physics drop.
   */
  playSfx(type: SfxType, index = 0): void {
    if (this.state.muted) return;
    try {
      this.resumeAudioContext();

      switch (type) {
        case 'click':
          zzfx(0.95, 0.02, 760, 0, 0.02, 0.06, 0, 1.4, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0.65);
          break;

        case 'key': {
          const now = performance.now();
          if (now - this.lastKeyAt < 55) return;
          this.lastKeyAt = now;
          zzfx(0.32, 0.06, 1080, 0, 0.01, 0.025, 0, 1.2, -6);
          break;
        }

        case 'send':
          zzfx(0.9, 0.02, 460, 0, 0.03, 0.11, 0, 1.4, 14, 0, 240, 0.04);
          break;

        case 'sweep':
          zzfx(0.75, 0.02, 240, 0.06, 0.16, 0.24, 2, 0.9, 8, 0, 0, 0, 0, 0.4);
          break;

        case 'finish':
          zzfx(0.95, 0, 523.25, 0.01, 0.14, 0.42, 0, 1.2, 0, 0, 130, 0.08, 0.08, 0, 0, 0, 0.08, 0.6);
          break;

        case 'warp':
          // Deep hyperspace whoosh + rising starlight shimmer
          zzfx(1.15, 0.02, 115, 0.12, 0.42, 0.55, 2, 1.4, 6, -0.3, 0, 0, 0, 0.75, 4, 0, 0.1, 0.5);
          window.setTimeout(() => {
            if (!this.state.muted) {
              zzfx(0.75, 0, 660, 0.05, 0.18, 0.45, 0, 1.2, 4, 0, 220, 0.09, 0, 0, 0, 0, 0.12, 0.55);
            }
          }, 140);
          break;

        case 'lights':
          // Switch snap + warm golden illumination chord
          zzfx(0.8, 0, 1400, 0, 0.01, 0.04, 1, 1.5, -20);
          zzfx(0.95, 0, 440, 0.01, 0.09, 0.38, 0, 1.2, 0, 0, 220, 0.05, 0.05, 0, 0, 0, 0.08, 0.65);
          break;

        case 'cakeDrop':
          // Deep 3D cake thud landing on stand + frosting squish + porcelain platter ring
          zzfx(1.35, 0.02, 92, 0.005, 0.09, 0.26, 0, 1.8, -14, 0, 0, 0, 0, 0.22);
          window.setTimeout(() => {
            if (!this.state.muted) {
              zzfx(0.65, 0, 1280, 0, 0.01, 0.14, 0, 1.4, 0, 0, 0, 0, 0, 0, 0, 0, 0.05, 0.45);
            }
          }, 30);
          break;

        case 'candleOut':
          // Soft air blow puff + tiny ember hiss
          zzfx(0.7, 0.08, 440 + index * 25, 0.01, 0.03, 0.14, 4, 1.2, -8, 0, 0, 0, 0, 1.4);
          break;

        case 'knifeSlice':
          // Crisp metallic blade glide + textured sponge shear + board tap
          zzfx(0.95, 0.05, 720, 0.02, 0.12, 0.18, 3, 1.5, -18, 0, 0, 0, 0, 0.95);
          window.setTimeout(() => {
            if (!this.state.muted) {
              zzfx(0.75, 0, 145, 0, 0.04, 0.11, 0, 1.3, -10);
            }
          }, 170);
          break;

        case 'sliceDrop':
          // Wedge slice landing softly onto ceramic plate + porcelain clink
          zzfx(0.95, 0.02, 175, 0.005, 0.04, 0.15, 0, 1.4, -9);
          zzfx(0.65, 0, 1520, 0, 0.01, 0.12, 0, 1.3);
          break;

        case 'plateLand': {
          const freq = PLATE_FREQS[index % PLATE_FREQS.length];
          zzfx(0.75, 0.02, 165, 0, 0.03, 0.09, 0, 1.3, -8);
          zzfx(0.6, 0, freq, 0, 0.02, 0.14, 0, 1.2, 0, 0, 0, 0, 0, 0, 0, 0, 0.04, 0.5);
          break;
        }

        case 'dustbinSlip':
          // Comic downward slip whistle as Ajay's slice slides off the table
          zzfx(0.95, 0, 740, 0.02, 0.22, 0.24, 0, 1.1, -18, -0.5);
          break;

        case 'dustbinDrop':
          // Heavy hollow bin thud + metallic rattle when the cake drops into the dustbin
          zzfx(1.45, 0.02, 84, 0.005, 0.12, 0.28, 0, 2.0, -12, 0, 0, 0, 0, 0.35);
          zzfx(0.85, 0.04, 310, 0.01, 0.05, 0.18, 3, 1.8, -4, 0, 90, 0.04, 0, 0.65);
          break;

        case 'sliceEscape':
          // Springy upward boing when a friend's slice leaps off its plate
          zzfx(0.9, 0, 260, 0.01, 0.15, 0.22, 0, 1.3, 18, 0.6);
          break;

        case 'pop':
          // Punchy party popper burst + celebratory chime
          zzfx(1.3, 0.05, 165, 0, 0.04, 0.18, 4, 1.8, -16, 0, 0, 0, 0, 1.2);
          zzfx(0.9, 0, 587.33, 0.01, 0.12, 0.35, 0, 1.2, 0, 0, 293.66, 0.06, 0.06, 0, 0, 0, 0.08, 0.6);
          break;

        case 'sparkle':
          [880, 1108.73, 1318.51, 1760].forEach((freq, i) => {
            window.setTimeout(() => {
              if (!this.state.muted) {
                zzfx(0.65, 0, freq, 0.005, 0.06, 0.24, 0, 1.2, 0, 0, 0, 0, 0, 0, 0, 0, 0.06, 0.55);
              }
            }, i * 55);
          });
          break;

        case 'bloom': {
          const f = BLOOM_FREQS[index % BLOOM_FREQS.length];
          zzfx(0.8, 0, f, 0.01, 0.1, 0.38, 0, 1.2, 0, 0, f * 0.5, 0.06, 0, 0, 0, 0, 0.08, 0.6);
          break;
        }

        case 'lantern':
          zzfx(0.75, 0.02, 220, 0.06, 0.2, 0.42, 2, 1.1, 4, 0, 0, 0, 0, 0.45);
          zzfx(0.7, 0, 587.33, 0.02, 0.15, 0.48, 0, 1.2, 0, 0, 293.66, 0.08, 0, 0, 0, 0, 0.1, 0.6);
          break;

        case 'polaroid':
          // Crisp camera shutter click + soft chime
          zzfx(0.95, 0.04, 960, 0, 0.01, 0.05, 4, 1.6, -24, 0, 0, 0, 0, 1.1);
          window.setTimeout(() => {
            if (!this.state.muted) {
              zzfx(0.55, 0, 659.25, 0, 0.04, 0.16, 0, 1.2);
            }
          }, 40);
          break;

        case 'envelope':
          zzfx(0.8, 0.03, 380, 0.02, 0.12, 0.2, 2, 1.1, 6, 0, 0, 0, 0, 0.6);
          zzfx(0.75, 0, 587.33, 0.02, 0.12, 0.34, 0, 1.2, 0, 0, 146.83, 0.07);
          break;

        case 'finale':
          // Multi-step celebratory chord fanfare
          zzfx(1.2, 0.04, 150, 0, 0.05, 0.2, 4, 1.7, -14, 0, 0, 0, 0, 1.0);
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
            window.setTimeout(() => {
              if (!this.state.muted) {
                zzfx(0.85, 0, freq, 0.01, 0.16, 0.5, 0, 1.2, 0, 0, 0, 0, 0, 0, 0, 0, 0.1, 0.65);
              }
            }, i * 85);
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
