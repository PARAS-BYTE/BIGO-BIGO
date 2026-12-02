import * as Tone from 'tone';
import type { GsapLike } from '../lib/cdnLibs';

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
  source: 'tone' | 'idle';
}

type AudioListener = (state: AudioState) => void;

/**
 * Manages expressive, event-driven sound effects powered by Tone.js.
 * Intentionally plays NO continuous looping background tune — only crisp,
 * layered acoustic and cosmic sound effects triggered by animations and clicks.
 */
export class AudioManager {
  private toneReady = false;
  private busReady = false;
  private reverb: Tone.Reverb | null = null;
  private delay: Tone.FeedbackDelay | null = null;
  private bellSynth: Tone.PolySynth | null = null;
  private chimeSynth: Tone.Synth | null = null;
  private membraneSynth: Tone.MembraneSynth | null = null;
  private metalSynth: Tone.MetalSynth | null = null;
  private noiseSynth: Tone.NoiseSynth | null = null;
  private lastKeyAt = 0;

  private state: AudioState = {
    started: false,
    muted: false,
    source: 'idle',
  };
  private listeners = new Set<AudioListener>();

  constructor(_musicUrl?: string) {
    // Keep constructor signature compatible with existing callers; no continuous music loop.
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

  private ensureToneBus(): void {
    if (this.busReady) return;
    this.busReady = true;

    const compressor = new Tone.Compressor({
      threshold: -16,
      ratio: 3.5,
      attack: 0.01,
      release: 0.15,
    }).toDestination();

    this.reverb = new Tone.Reverb({ decay: 2.2, wet: 0.34 }).connect(compressor);
    this.delay = new Tone.FeedbackDelay({ delayTime: '8n', feedback: 0.18, wet: 0.16 }).connect(
      this.reverb
    );

    this.bellSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.012, decay: 0.38, sustain: 0.08, release: 0.9 },
      volume: -10,
    }).connect(this.delay);

    this.chimeSynth = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.008, decay: 0.25, sustain: 0.04, release: 0.45 },
      volume: -9,
    }).connect(this.reverb);

    this.membraneSynth = new Tone.MembraneSynth({
      pitchDecay: 0.045,
      octaves: 4,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.003, decay: 0.28, sustain: 0.01, release: 0.25 },
      volume: -6,
    }).connect(compressor);

    this.metalSynth = new Tone.MetalSynth({
      envelope: { attack: 0.002, decay: 0.18, release: 0.12 },
      harmonicity: 5.1,
      modulationIndex: 28,
      resonance: 3400,
      octaves: 1.2,
      volume: -20,
    }).connect(this.reverb);

    this.noiseSynth = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: { attack: 0.006, decay: 0.22, sustain: 0 },
      volume: -14,
    }).connect(this.reverb);
  }

  /**
   * Unlocks the Tone.js AudioContext on first user gesture (no continuous tune).
   */
  start(): void {
    try {
      this.ensureToneBus();
      if (!this.toneReady) {
        this.toneReady = true;
        void Tone.start().catch(() => {});
      } else if (Tone.getContext().state === 'suspended') {
        void Tone.getContext().resume().catch(() => {});
      }
      if (!this.state.started) {
        this.state = { ...this.state, started: true, source: 'tone' };
        this.emit();
      }
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  toggleMute(): void {
    const nextMuted = !this.state.muted;
    this.state = { ...this.state, muted: nextMuted };
    try {
      Tone.getDestination().mute = nextMuted;
    } catch {
      // Ignore if destination is unavailable
    }
    this.emit();
  }

  /**
   * Plays an expressive, layered Tone.js sound effect.
   * `index` optionally modulates pitch for sequential items (flowers, plates, candles).
   */
  playSfx(type: SfxType, index = 0): void {
    if (this.state.muted) return;
    try {
      this.ensureToneBus();
      if (Tone.getContext().state === 'suspended') {
        void Tone.getContext().resume().catch(() => {});
      }
      const now = Tone.now();

      switch (type) {
        case 'click': {
          this.chimeSynth?.triggerAttackRelease('E6', 0.06, now, 0.45);
          this.membraneSynth?.triggerAttackRelease('C3', 0.04, now, 0.2);
          break;
        }

        case 'key': {
          if (now - this.lastKeyAt < 0.055) return;
          this.lastKeyAt = now;
          this.chimeSynth?.triggerAttackRelease('C6', 0.025, now, 0.14);
          break;
        }

        case 'send': {
          this.chimeSynth?.triggerAttackRelease('G5', 0.07, now, 0.45);
          this.chimeSynth?.triggerAttackRelease('C6', 0.12, now + 0.055, 0.5);
          break;
        }

        case 'sweep': {
          this.noiseSynth?.triggerAttackRelease(0.32, now, 0.25);
          this.bellSynth?.triggerAttackRelease(['E5', 'B5'], 0.35, now + 0.04, 0.22);
          break;
        }

        case 'finish': {
          this.bellSynth?.triggerAttackRelease(['C5', 'E5', 'G5', 'D6'], 0.65, now, 0.45);
          break;
        }

        case 'warp': {
          // Space-travel dissolve whoosh + sub bass swell + starlight chord
          this.membraneSynth?.triggerAttackRelease('C2', 0.55, now, 0.55);
          this.noiseSynth?.triggerAttackRelease(0.9, now + 0.04, 0.42);
          this.bellSynth?.triggerAttackRelease(['G4', 'D5', 'A5'], 0.9, now + 0.18, 0.35);
          this.bellSynth?.triggerAttackRelease(['E5', 'B5'], 0.75, now + 0.42, 0.28);
          break;
        }

        case 'lights': {
          // Warm chandelier click + rising golden chord
          this.metalSynth?.triggerAttackRelease('C6', 0.04, now, 0.28);
          this.bellSynth?.triggerAttackRelease(['E4', 'G#4', 'B4', 'E5'], 0.65, now + 0.03, 0.52);
          break;
        }

        case 'cakeDrop': {
          // Deep 3D cake landing on stand: cushioned bass thud + frosting puff + porcelain ring
          this.membraneSynth?.triggerAttackRelease('G1', 0.32, now, 0.92);
          this.membraneSynth?.triggerAttackRelease('C2', 0.18, now + 0.04, 0.45);
          this.noiseSynth?.triggerAttackRelease(0.12, now + 0.01, 0.35);
          this.metalSynth?.triggerAttackRelease('A5', 0.09, now + 0.02, 0.22);
          break;
        }

        case 'candleOut': {
          // Delicate puff of air + tiny ember sizzle
          this.noiseSynth?.triggerAttackRelease(0.11, now, 0.32);
          this.chimeSynth?.triggerAttackRelease('A5', 0.06, now + 0.03, 0.14);
          break;
        }

        case 'knifeSlice': {
          // Metallic blade glide + textured cake crumb shear + plate tap
          this.metalSynth?.triggerAttackRelease('E6', 0.14, now, 0.35);
          this.noiseSynth?.triggerAttackRelease(0.24, now + 0.02, 0.48);
          this.membraneSynth?.triggerAttackRelease('D2', 0.12, now + 0.16, 0.38);
          break;
        }

        case 'sliceDrop': {
          // Soft slice wedge landing onto ceramic dessert plate
          this.membraneSynth?.triggerAttackRelease('D2', 0.14, now, 0.5);
          this.metalSynth?.triggerAttackRelease('C6', 0.08, now + 0.015, 0.26);
          this.chimeSynth?.triggerAttackRelease('G5', 0.15, now + 0.02, 0.28);
          break;
        }

        case 'plateLand': {
          // Plate + slice settling onto table
          const notes = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6'];
          const note = notes[index % notes.length];
          this.membraneSynth?.triggerAttackRelease('E2', 0.09, now, 0.32);
          this.metalSynth?.triggerAttackRelease('G5', 0.05, now + 0.01, 0.18);
          this.chimeSynth?.triggerAttackRelease(note, 0.14, now + 0.01, 0.24);
          break;
        }

        case 'dustbinSlip': {
          // Playful downward slip whistle as Ajay's slice slides off the table
          const slipSynth = new Tone.Synth({
            oscillator: { type: 'sine' },
            envelope: { attack: 0.02, decay: 0.45, sustain: 0.1, release: 0.15 },
            volume: -10,
          }).connect(this.reverb!);
          slipSynth.triggerAttack('G5', now);
          slipSynth.frequency.exponentialRampToValueAtTime(140, now + 0.48);
          slipSynth.triggerRelease(now + 0.48);
          window.setTimeout(() => slipSynth.dispose(), 800);
          break;
        }

        case 'dustbinDrop': {
          // Deep hollow bin thud + metallic bin rattle when the cake drops into the dustbin
          this.membraneSynth?.triggerAttackRelease('F1', 0.34, now, 0.95);
          this.membraneSynth?.triggerAttackRelease('C2', 0.16, now + 0.09, 0.55);
          this.metalSynth?.triggerAttackRelease('D4', 0.22, now, 0.55);
          this.metalSynth?.triggerAttackRelease('F4', 0.14, now + 0.08, 0.32);
          this.noiseSynth?.triggerAttackRelease(0.18, now + 0.01, 0.42);
          break;
        }

        case 'sliceEscape': {
          // Springy upward boing when a friend's slice leaps off its plate
          const boing = new Tone.Synth({
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.01, decay: 0.35, sustain: 0.05, release: 0.18 },
            volume: -12,
          }).connect(this.reverb!);
          boing.triggerAttack('C4', now);
          boing.frequency.exponentialRampToValueAtTime(980, now + 0.36);
          boing.triggerRelease(now + 0.36);
          window.setTimeout(() => boing.dispose(), 750);
          break;
        }

        case 'pop': {
          // Punchy party popper + celebratory chord
          this.membraneSynth?.triggerAttackRelease('G1', 0.16, now, 0.85);
          this.noiseSynth?.triggerAttackRelease(0.14, now, 0.65);
          this.bellSynth?.triggerAttackRelease(['C5', 'E5', 'G5', 'C6'], 0.55, now + 0.05, 0.55);
          break;
        }

        case 'sparkle': {
          const notes = ['C6', 'E6', 'G6', 'B6'];
          notes.forEach((n, i) => {
            this.chimeSynth?.triggerAttackRelease(n, 0.32, now + i * 0.06, 0.36);
          });
          break;
        }

        case 'bloom': {
          const scale = ['C5', 'D5', 'E5', 'G5', 'A5', 'B5', 'C6'];
          const root = scale[index % scale.length];
          const fifth = scale[(index + 2) % scale.length];
          this.bellSynth?.triggerAttackRelease([root, fifth], 0.55, now, 0.42);
          break;
        }

        case 'lantern': {
          this.noiseSynth?.triggerAttackRelease(0.38, now, 0.3);
          this.bellSynth?.triggerAttackRelease(['G4', 'D5', 'G5', 'B5'], 0.9, now + 0.08, 0.45);
          break;
        }

        case 'polaroid': {
          // Crisp camera shutter click + subtle warm chime
          this.noiseSynth?.triggerAttackRelease(0.04, now, 0.45);
          this.metalSynth?.triggerAttackRelease('G6', 0.03, now + 0.01, 0.25);
          this.chimeSynth?.triggerAttackRelease('E5', 0.18, now + 0.04, 0.25);
          break;
        }

        case 'envelope': {
          this.noiseSynth?.triggerAttackRelease(0.22, now, 0.35);
          this.bellSynth?.triggerAttackRelease(['D5', 'F#5', 'A5'], 0.5, now + 0.06, 0.4);
          break;
        }

        case 'finale': {
          // Grand multi-step celebratory fanfare
          this.membraneSynth?.triggerAttackRelease('C2', 0.25, now, 0.7);
          this.noiseSynth?.triggerAttackRelease(0.16, now, 0.5);
          this.bellSynth?.triggerAttackRelease(['C5', 'E5', 'G5'], 0.5, now + 0.04, 0.5);
          this.bellSynth?.triggerAttackRelease(['F5', 'A5', 'C6'], 0.55, now + 0.18, 0.5);
          this.bellSynth?.triggerAttackRelease(['G5', 'B5', 'D6', 'G6'], 1.1, now + 0.34, 0.58);
          break;
        }
      }
    } catch {
      // Ignore SFX errors on restricted devices
    }
  }

  destroy(): void {
    this.bellSynth?.dispose();
    this.chimeSynth?.dispose();
    this.membraneSynth?.dispose();
    this.metalSynth?.dispose();
    this.noiseSynth?.dispose();
    this.delay?.dispose();
    this.reverb?.dispose();
    this.bellSynth = null;
    this.chimeSynth = null;
    this.membraneSynth = null;
    this.metalSynth = null;
    this.noiseSynth = null;
    this.delay = null;
    this.reverb = null;
    this.busReady = false;
    this.listeners.clear();
  }
}
