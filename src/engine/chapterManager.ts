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
  awardXp: (amount: number, reason?: string) => void;
  unlockQuest: (questId: string, title: string, xp?: number) => void;
  getXp: () => number;
  getUnlockedQuests: () => string[];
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

function getRankTitle(xp: number): string {
  if (xp >= 450) return 'Cosmic Legend';
  if (xp >= 280) return 'Orbit Ace';
  if (xp >= 150) return 'Wish Keeper';
  if (xp >= 60) return 'Star Voyager';
  return 'Spark Seeker';
}

/**
 * Clean Chapter Manager + Gamified Simulation HUD:
 * - Tracks Stardust XP, Quest Achievements, and Sector Constellation progress.
 * - Orchestrates interactive Hyper-Warp Portal transitions between chapters.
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

  // Gamified Simulation state
  private xp = 50; // Starting bonus for unlocking DOB vault
  private displayedXp = 50;
  private visitedChapters = new Set<number>();
  private unlockedQuests = new Set<string>();
  private hudRoot: HTMLDivElement | null = null;
  private hudPips: HTMLSpanElement[] = [];
  private hudSectorEl: HTMLSpanElement | null = null;
  private hudXpEl: HTMLSpanElement | null = null;
  private hudRankEl: HTMLSpanElement | null = null;
  private hudMuteBtn: HTMLButtonElement | null = null;
  private toastEl: HTMLDivElement | null = null;
  private toastTimer: number | null = null;
  private unsubscribeAudio: (() => void) | null = null;
  private onMuteClick: (() => void) | null = null;

  constructor(options: ChapterManagerOptions) {
    this.chapters = options.chapters;
    this.config = options.config;
    this.libs = options.libs;
    this.audio = options.audio;
    this.canvasHost = options.canvasHost;
    this.overlayHost = options.overlayHost;
    this.onChapterChange = options.onChapterChange;

    this.mountHud();
  }

  private mountHud(): void {
    const root = document.createElement('div');
    root.className = 'sim-hud-layer fixed inset-0 z-[35] pointer-events-none select-none';
    root.setAttribute('aria-label', 'Simulation progress');

    // Bottom-left compact gamified HUD pill (never overlaps corner guide mate or top titles)
    const pill = document.createElement('div');
    pill.className =
      'sim-hud-pill pointer-events-auto fixed bottom-3 left-3 sm:bottom-5 sm:left-6 flex items-center gap-2 rounded-2xl border border-[#f4c97a]/35 bg-[#0e0b12]/86 px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-[0_10px_30px_rgba(0,0,0,0.75)] backdrop-blur-md max-w-[calc(100vw-206px)] sm:max-w-none';

    const pipsWrap = document.createElement('div');
    pipsWrap.className = 'flex items-center gap-1';
    this.hudPips = this.chapters.map((_, idx) => {
      const pip = document.createElement('span');
      pip.className =
        'h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-[#fff2de]/20 transition-all duration-300';
      pip.title = this.chapters[idx]?.label || `Sector ${idx + 1}`;
      pipsWrap.appendChild(pip);
      return pip;
    });

    const divider1 = document.createElement('span');
    divider1.className = 'hidden sm:inline-block h-3.5 w-[1px] bg-[#f4c97a]/25';

    const sectorEl = document.createElement('span');
    sectorEl.className = 'hidden md:inline-block text-[11px] font-display tracking-wide text-[#dfc4af] truncate max-w-[130px]';
    sectorEl.textContent = this.chapters[0]?.label ?? 'Gate';
    this.hudSectorEl = sectorEl;

    const divider2 = document.createElement('span');
    divider2.className = 'h-3 w-[1px] bg-[#f4c97a]/25';

    const xpWrap = document.createElement('div');
    xpWrap.className = 'relative flex items-center gap-1.5';

    const xpEl = document.createElement('span');
    xpEl.className = 'text-[11px] sm:text-xs font-bold tabular-nums text-[#f8d497] whitespace-nowrap';
    xpEl.textContent = `✦ ${this.xp} XP`;
    this.hudXpEl = xpEl;

    const rankEl = document.createElement('span');
    rankEl.className =
      'hidden sm:inline-block rounded-full border border-[#f4c97a]/30 bg-[#f0bd78]/12 px-2 py-0.5 text-[10px] font-display text-[#ffe4b5] whitespace-nowrap';
    rankEl.textContent = getRankTitle(this.xp);
    this.hudRankEl = rankEl;

    xpWrap.append(xpEl, rankEl);

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className =
      'ml-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#f4c97a]/30 bg-[#1a131f]/80 text-xs text-[#fff2de] cursor-pointer hover:border-[#f4c97a]/70 transition-colors focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
    muteBtn.setAttribute('aria-label', 'Toggle sound effects');
    muteBtn.textContent = '🔊';
    this.hudMuteBtn = muteBtn;

    this.onMuteClick = () => {
      this.audio.start();
      this.audio.toggleMute();
      if (!this.audio.getState().muted) {
        this.audio.playSfx('click');
      }
    };
    muteBtn.addEventListener('click', this.onMuteClick);

    this.unsubscribeAudio = this.audio.subscribe((state) => {
      if (this.hudMuteBtn) {
        this.hudMuteBtn.textContent = state.muted ? '🔇' : '🔊';
        this.hudMuteBtn.title = state.muted ? 'Sound muted (tap to unmute)' : 'Sound on (tap to mute)';
      }
    });

    pill.append(pipsWrap, divider1, sectorEl, divider2, xpWrap, muteBtn);
    root.appendChild(pill);

    // Top-right Quest Achievement Toast container
    const toast = document.createElement('div');
    toast.className =
      'pointer-events-none fixed top-3 right-3 sm:top-5 sm:right-6 z-40 flex items-center gap-2 rounded-2xl border border-[#f4c97a]/55 bg-[#120e17]/92 px-3.5 py-2 shadow-[0_12px_32px_rgba(0,0,0,0.8)] backdrop-blur-md opacity-0 -translate-y-3';
    toast.style.display = 'none';
    this.toastEl = toast;
    root.appendChild(toast);

    document.body.appendChild(root);
    this.hudRoot = root;
  }

  private syncHudSector(): void {
    const def = this.chapters[this.activeIndex];
    if (this.hudSectorEl && def) {
      this.hudSectorEl.textContent = `${this.activeIndex + 1}/${this.chapters.length} · ${def.label}`;
    }
    this.hudPips.forEach((pip, idx) => {
      if (idx === this.activeIndex) {
        pip.className =
          'h-2 w-4 sm:w-5 rounded-full bg-[#f8d497] shadow-[0_0_10px_rgba(248,212,151,0.85)] transition-all duration-300';
      } else if (this.visitedChapters.has(idx) || idx < this.activeIndex) {
        pip.className = 'h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-[#f0bd78]/80 transition-all duration-300';
      } else {
        pip.className = 'h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-[#fff2de]/20 transition-all duration-300';
      }
    });
  }

  private showToast(label: string, sub?: string): void {
    if (!this.toastEl || this.destroyed) return;
    if (this.toastTimer) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    const { gsap } = this.libs;
    this.toastEl.innerHTML = `
      <span class="text-sm text-[#f8d497]">★</span>
      <div class="flex flex-col text-left leading-tight">
        <span class="text-[11px] sm:text-xs font-display font-semibold text-[#fff2de]">${label}</span>
        ${sub ? `<span class="text-[10px] text-[#f0bd78]">${sub}</span>` : ''}
      </div>
    `;
    this.toastEl.style.display = 'flex';
    gsap.killTweensOf(this.toastEl);
    gsap.fromTo(
      this.toastEl,
      { opacity: 0, y: -12, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: 'back.out(1.4)' }
    );
    this.toastTimer = window.setTimeout(() => {
      if (!this.toastEl || this.destroyed) return;
      gsap.to(this.toastEl, {
        opacity: 0,
        y: -10,
        duration: 0.3,
        ease: 'power2.in',
        onComplete: () => {
          if (this.toastEl) this.toastEl.style.display = 'none';
        },
      });
    }, 2600);
  }

  awardXp(amount: number, reason?: string): void {
    if (this.destroyed || amount <= 0) return;
    const prevRank = getRankTitle(this.xp);
    this.xp += amount;
    const nextRank = getRankTitle(this.xp);

    const { gsap } = this.libs;
    const proxy = { v: this.displayedXp };
    gsap.to(proxy, {
      v: this.xp,
      duration: 0.55,
      ease: 'power2.out',
      onUpdate: () => {
        this.displayedXp = Math.round(proxy.v);
        if (this.hudXpEl) {
          this.hudXpEl.textContent = `✦ ${this.displayedXp} XP`;
        }
      },
    });

    if (this.hudXpEl) {
      gsap.fromTo(
        this.hudXpEl,
        { scale: 1.24, color: '#ffffff' },
        { scale: 1, color: '#f8d497', duration: 0.42, ease: 'power2.out' }
      );
    }

    if (this.hudRankEl) {
      this.hudRankEl.textContent = nextRank;
    }

    if (nextRank !== prevRank) {
      this.audio.playSfx('quest');
      this.showToast(`Rank Up: ${nextRank}!`, `+${amount} XP${reason ? ` · ${reason}` : ''}`);
    } else if (reason) {
      this.audio.playSfx('xp');
    }
  }

  unlockQuest(questId: string, title: string, xp = 35): void {
    if (this.destroyed || this.unlockedQuests.has(questId)) return;
    this.unlockedQuests.add(questId);
    this.audio.playSfx('quest');
    this.awardXp(xp);
    this.showToast(`Quest Complete: ${title}`, `+${xp} XP Stardust`);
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
    const nextDef = this.chapters[clamped];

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

      const firstVisit = !this.visitedChapters.has(clamped);
      this.visitedChapters.add(clamped);
      this.syncHudSector();
      if (firstVisit && clamped > 0) {
        this.awardXp(20, def.label);
      }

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
        awardXp: (amount: number, reason?: string) => this.awardXp(amount, reason),
        unlockQuest: (questId: string, title: string, xp?: number) =>
          this.unlockQuest(questId, title, xp),
        getXp: () => this.xp,
        getUnlockedQuests: () => Array.from(this.unlockedQuests),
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
        { opacity: 0, scale: immediate ? 1 : 0.94, filter: immediate ? 'blur(0px)' : 'blur(6px)' },
        {
          opacity: 1,
          scale: 1,
          filter: 'blur(0px)',
          duration: immediate ? 0.3 : 0.65,
          ease: 'power3.out',
          clearProps: 'transform,filter',
          onComplete: () => {
            this.stopTravelTransition?.();
            this.stopTravelTransition = null;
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
        duration: 1450,
        destinationLabel: nextDef.label,
        sectorIndex: clamped,
        totalSectors: this.chapters.length,
        onBoost: () => {
          this.audio.playSfx('portalBoost');
          this.awardXp(15, 'Hyper-Boost');
        },
      });
      this.audio.playSfx('warp');
    }
    gsap.to([this.canvasHost, this.overlayHost], {
      opacity: 0,
      scale: prefersReduced ? 1 : 1.07,
      filter: prefersReduced ? 'blur(0px)' : 'blur(8px)',
      duration: prefersReduced ? 0.2 : 0.52,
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
    if (this.toastTimer) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.unsubscribeAudio?.();
    this.unsubscribeAudio = null;
    if (this.hudMuteBtn && this.onMuteClick) {
      this.hudMuteBtn.removeEventListener('click', this.onMuteClick);
    }
    this.hudRoot?.remove();
    this.hudRoot = null;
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
