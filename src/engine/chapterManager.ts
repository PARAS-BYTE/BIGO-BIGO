import type { BirthdayConfig } from '../config';
import type { CdnLibs } from '../lib/cdnLibs';
import type { AudioManager } from './audioManager';
import { clampChapterIndex } from './chapterLogic';
import { startSpaceTravelTransition } from './spaceTravelTransition';

export interface ChapterInstance {
  /** Mounts the Three.js scene, DOM overlay, and GSAP animations for this chapter */
  init: () => void;
  /** Disposes Three.js geometries/materials/renderer, kills GSAP timelines, and clears DOM */
  destroy: () => void;
}

export interface ChapterContext {
  config: BirthdayConfig;
  libs: CdnLibs;
  audio: AudioManager;
  canvasHost: HTMLElement;
  overlayHost: HTMLElement;
  goToChapter: (index: number) => void;
  nextChapter: () => void;
  setPhase: (phase: string) => void;
}

export interface ChapterDefinition {
  id: string;
  label: string;
  create: (ctx: ChapterContext) => ChapterInstance;
}

export interface ChapterManagerOptions {
  chapters: ChapterDefinition[];
  config: BirthdayConfig;
  libs: CdnLibs;
  audio: AudioManager;
  canvasHost: HTMLElement;
  overlayHost: HTMLElement;
  onChapterChange: (index: number, def: ChapterDefinition) => void;
}

/**
 * Clean Chapter Manager:
 * - Each chapter is a factory returning `{ init(), destroy() }`.
 * - Smooth GSAP cross-fades + interactive hyperspace portal transitions between chapters.
 * - Guarantees previous scene disposal before mounting the next chapter.
 */
export class ChapterManager {
  private chapters: ChapterDefinition[];
  private config: BirthdayConfig;
  private libs: CdnLibs;
  private audio: AudioManager;
  private canvasHost: HTMLElement;
  private overlayHost: HTMLElement;
  private onChapterChange: (index: number, def: ChapterDefinition) => void;

  private activeIndex = -1;
  private activeInstance: ChapterInstance | null = null;
  private transitionLock = false;
  private stopTravelTransition: (() => void) | null = null;
  private destroyed = false;

  constructor(options: ChapterManagerOptions) {
    this.chapters = options.chapters;
    this.config = options.config;
    this.libs = options.libs;
    this.audio = options.audio;
    this.canvasHost = options.canvasHost;
    this.overlayHost = options.overlayHost;
    this.onChapterChange = options.onChapterChange;
  }

  getActiveIndex(): number {
    return this.activeIndex;
  }

  getTotalChapters(): number {
    return this.chapters.length;
  }

  goTo(targetIndex: number, immediate = false): void {
    if (this.destroyed || this.chapters.length === 0) return;
    const clamped = clampChapterIndex(targetIndex, this.chapters.length);
    if (clamped === this.activeIndex && this.activeInstance) return;
    if (this.transitionLock) return;

    const { gsap } = this.libs;

    const mountNext = () => {
      if (this.destroyed) return;

      if (this.activeInstance) {
        try {
          this.activeInstance.destroy();
        } catch {
          // Ensure transition continues cleanly even if cleanup throws
        }
        this.activeInstance = null;
      }

      this.canvasHost.innerHTML = '';
      this.overlayHost.innerHTML = '';

      this.activeIndex = clamped;
      const def = this.chapters[clamped];

      document.body.dataset.chapter = String(clamped);
      document.body.dataset.chapterId = def.id;
      document.body.dataset.chapterPhase = 'active';

      const ctx: ChapterContext = {
        config: this.config,
        libs: this.libs,
        audio: this.audio,
        canvasHost: this.canvasHost,
        overlayHost: this.overlayHost,
        goToChapter: (idx: number) => this.goTo(idx),
        nextChapter: () => this.next(),
        setPhase: (phase: string) => {
          document.body.dataset.chapterPhase = phase;
        },
      };

      try {
        const instance = def.create(ctx);
        this.activeInstance = instance;
        instance.init();
        this.onChapterChange(clamped, def);
      } catch (error) {
        console.error(`Could not open chapter ${def.id}`, error);
        try {
          this.activeInstance?.destroy();
        } catch {
          /* Partial scene cleanup may fail. */
        }
        this.activeInstance = null;
        this.canvasHost.innerHTML = '';
        this.overlayHost.innerHTML = '';
        const recovery = document.createElement('div');
        recovery.className =
          'flex h-full w-full flex-col items-center justify-center gap-5 px-6 text-center text-[#fff2de]';
        const message = document.createElement('p');
        message.textContent = 'The scene needs another moment.';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'gold-cta pointer-events-auto rounded-full px-7 py-3';
        retry.textContent = 'Try again';
        retry.addEventListener('click', () => this.goTo(clamped, true), { once: true });
        recovery.append(message, retry);
        this.overlayHost.appendChild(recovery);
      }

      gsap.fromTo(
        [this.canvasHost, this.overlayHost],
        {
          opacity: 0,
          scale: immediate ? 1 : 0.965,
          y: immediate ? 0 : 12,
          rotationY: immediate ? 0 : -3.5,
          transformPerspective: 1200,
          filter: immediate ? 'blur(0px)' : 'blur(5px)',
        },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          rotationY: 0,
          filter: 'blur(0px)',
          duration: immediate ? 0.28 : 1.12,
          delay: immediate ? 0 : 0.24,
          ease: 'expo.out',
          clearProps: 'transform,filter',
          onComplete: () => {
            this.transitionLock = false;
          },
        }
      );
    };

    if (immediate || !this.activeInstance) {
      this.transitionLock = true;
      mountNext();
      return;
    }

    this.transitionLock = true;
    this.audio.stopVoice();
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) {
      this.stopTravelTransition?.();
      this.stopTravelTransition = startSpaceTravelTransition({
        duration: 2400,
        onBoost: () => {
          this.audio.playSfx('portalBoost');
        },
      });
      this.audio.playSfx('warp');
    }
    gsap.to([this.canvasHost, this.overlayHost], {
      opacity: 0,
      scale: prefersReduced ? 1 : 1.07,
      y: prefersReduced ? 0 : -8,
      rotationY: prefersReduced ? 0 : 4.5,
      transformPerspective: 1200,
      filter: prefersReduced ? 'blur(0px)' : 'blur(8px)',
      duration: prefersReduced ? 0.18 : 0.86,
      ease: prefersReduced ? 'power1.out' : 'expo.in',
      onComplete: mountNext,
    });
  }

  next(): void {
    if (this.activeIndex < this.chapters.length - 1) {
      this.goTo(this.activeIndex + 1);
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.stopTravelTransition?.();
    this.stopTravelTransition = null;
    this.libs.gsap.killTweensOf([this.canvasHost, this.overlayHost]);
    if (this.activeInstance) {
      this.activeInstance.destroy();
      this.activeInstance = null;
    }
    this.canvasHost.innerHTML = '';
    this.overlayHost.innerHTML = '';
  }
}
