import type { BirthdayConfig } from '../config';
import type { CdnLibs } from '../lib/cdnLibs';
import type { AudioManager } from './audioManager';
import { clampChapterIndex } from './chapterLogic';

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
 * - Smooth GSAP cross-fades between chapters.
 * - Guarantees previous scene disposal before mounting the next chapter.
 * - Adding new chapters later only requires appending to the `chapters` array.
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

      const instance = def.create(ctx);
      this.activeInstance = instance;
      this.onChapterChange(clamped, def);
      instance.init();

      gsap.fromTo(
        [this.canvasHost, this.overlayHost],
        { opacity: 0 },
        {
          opacity: 1,
          duration: immediate ? 0.3 : 0.55,
          ease: 'power2.out',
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
    gsap.to([this.canvasHost, this.overlayHost], {
      opacity: 0,
      duration: 0.35,
      ease: 'power2.in',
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
    this.libs.gsap.killTweensOf([this.canvasHost, this.overlayHost]);
    if (this.activeInstance) {
      this.activeInstance.destroy();
      this.activeInstance = null;
    }
    this.canvasHost.innerHTML = '';
    this.overlayHost.innerHTML = '';
  }
}
