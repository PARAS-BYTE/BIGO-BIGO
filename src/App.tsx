import { useEffect, useRef, useState } from 'react';
import { CONFIG } from './config';
import { loadCdnLibraries } from './lib/cdnLibs';
import { AudioManager } from './engine/audioManager';
import { ChapterManager, type ChapterDefinition } from './engine/chapterManager';
import { getInitialChapterFromSearch } from './engine/chapterLogic';
import { createChapter0Gate } from './chapters/chapter0Gate';
import { createChapter1Opening } from './chapters/chapter1Opening';
import { createChapter2Universe } from './chapters/chapter2Universe';
import { createChapter4CakeCeremony } from './chapters/chapter4CakeCeremony';
import { createChapter5Distribution } from './chapters/chapter5Distribution';
import { createChapter6Garden } from './chapters/chapter6Garden';
import { createChapter7Memory } from './chapters/chapter7Memory';

/**
 * Ordered Chapter Registry:
 * Adding new chapters later is as simple as appending or replacing entries here.
 */
const CHAPTERS: ChapterDefinition[] = [
  { id: 'gate', label: 'Gate', create: createChapter0Gate },
  { id: 'opening-lines', label: 'Opening Lines', create: createChapter1Opening },
  { id: 'enter-universe', label: 'Enter the Universe', create: createChapter2Universe },
  { id: 'cake-ceremony', label: 'Cake Ceremony', create: createChapter4CakeCeremony },
  { id: 'cake-distribution', label: 'Cake Distribution', create: createChapter5Distribution },
  { id: 'garden-of-happiness', label: 'Garden of Happiness', create: createChapter6Garden },
  { id: 'a-memory-forever', label: 'A Memory Forever', create: createChapter7Memory },
];

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const overlayHostRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<ChapterManager | null>(null);
  const audioRef = useRef<AudioManager | null>(null);

  const [activeChapter, setActiveChapter] = useState<number>(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ready, setReady] = useState<boolean>(false);
  const [unlocked, setUnlocked] = useState(() => window.sessionStorage.getItem('birthday-unlocked') === 'yes');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState(false);

  useEffect(() => {
    if (!unlocked) return;
    let cancelled = false;
    const audio = new AudioManager(CONFIG.musicUrl);
    audioRef.current = audio;

    loadCdnLibraries()
      .then(async (libs) => {
        await Promise.all([
          document.fonts.load('100px "The Wildeast"'),
          document.fonts.load('100px "Matcha Style"'),
        ]).catch(() => undefined);
        if (cancelled) return;
        const canvasHost = canvasHostRef.current;
        const overlayHost = overlayHostRef.current;
        if (!canvasHost || !overlayHost) return;

        audio.setGsap(libs.gsap);

        const manager = new ChapterManager({
          chapters: CHAPTERS,
          config: CONFIG,
          libs,
          audio,
          canvasHost,
          overlayHost,
          onChapterChange: (idx) => {
            if (!cancelled) setActiveChapter(idx);
          },
        });
        managerRef.current = manager;
        setReady(true);

        const initialIdx = getInitialChapterFromSearch(window.location.search, CHAPTERS.length);
        manager.goTo(initialIdx, true);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Could not load 3D & animation libraries. Please refresh.'
          );
        }
      });

    return () => {
      cancelled = true;
      managerRef.current?.destroy();
      managerRef.current = null;
      audio.destroy();
      audioRef.current = null;
    };
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked) return;
    const enterFullscreen = () => {
      if (document.fullscreenEnabled && !document.fullscreenElement) {
        void document.documentElement.requestFullscreen().catch(() => undefined);
      }
    };
    document.addEventListener('pointerdown', enterFullscreen, { once: true });
    return () => document.removeEventListener('pointerdown', enterFullscreen);
  }, [unlocked]);

  const unlock = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password !== '1199') {
      setPasswordError(true);
      setPassword('');
      return;
    }
    // The submit gesture is required by browsers before they allow fullscreen.
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      (document.activeElement as HTMLElement | null)?.blur();
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
    window.sessionStorage.setItem('birthday-unlocked', 'yes');
    setUnlocked(true);
  };

  const handleDotClick = (index: number) => {
    if (index > 0 && audioRef.current && !audioRef.current.getState().started) {
      audioRef.current.start();
    }
    managerRef.current?.goTo(index);
  };

  if (!unlocked) {
    return (
      <main className="password-stage flex min-h-[100dvh] items-center justify-center px-6 py-12">
        <form onSubmit={unlock} className="flex w-full max-w-[360px] flex-col items-center gap-5 text-center">
          <h1 className="font-display text-4xl leading-tight text-[#fff2de] sm:text-5xl">For Tammana</h1>
          <p className="text-base leading-relaxed text-[#e7cbb2]">A little world is waiting for you.</p>
          <label className="w-full text-left font-display text-sm text-[#fff2de]" htmlFor="birthday-password">Enter the password</label>
          <input
            id="birthday-password"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={password}
            onChange={(event) => { setPassword(event.target.value); setPasswordError(false); }}
            className="min-h-[52px] w-full rounded-xl border border-[#eabf89]/55 bg-[#241720]/85 px-4 text-center font-display text-2xl tracking-[0.3em] text-[#fff2de] outline-none focus-visible:border-[#ffe0aa] focus-visible:ring-2 focus-visible:ring-[#f0bd78]/55"
          />
          {passwordError && <p role="alert" className="text-sm text-[#ffe0aa]">That password did not work. Try again.</p>}
          <button type="submit" className="gold-cta min-h-[48px] w-full rounded-full px-7 py-2 font-display text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#fff2de]">Open the story</button>
        </form>
      </main>
    );
  }

  return (
    <main className="space-backdrop relative w-full h-[100dvh] overflow-hidden select-none">
      {/* Isolated WebGL Canvas Host (managed strictly by Chapter init/destroy) */}
      <div
        ref={canvasHostRef}
        data-testid="canvas-host"
        className="absolute inset-0 z-0 pointer-events-none"
      />

      {/* Chapter Semantic DOM Overlay Host */}
      <div
        ref={overlayHostRef}
        data-testid="overlay-host"
        className="absolute inset-0 z-10"
      />

      {/* Subtle Loading / Error Fallback */}
      {!ready && !loadError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <p className="font-display text-sm tracking-wide text-[#dfc4af]">
            Aligning the stars...
          </p>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center px-6">
          <div className="glass-card max-w-sm rounded-3xl p-6 text-center flex flex-col items-center gap-3">
            <h1 className="font-display text-xl font-semibold text-[#fff2de]">
              Starfield paused
            </h1>
            <p className="text-sm text-[#d6d8e0]">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="gold-cta min-h-[44px] px-6 py-2 rounded-full font-display font-semibold text-sm cursor-pointer"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {/* Small Bottom Progress Dots (compact, thumb-reachable, accessible) */}
      <nav
        aria-label="Chapter progress"
        className="fixed bottom-5 sm:bottom-7 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5"
      >
        {CHAPTERS.map((chapter, idx) => {
          const isCurrent = idx === activeChapter;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => handleDotClick(idx)}
              aria-label={`Chapter ${idx}: ${chapter.label}`}
              aria-current={isCurrent ? 'step' : undefined}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#f0bd78]"
            >
              <span
                className={`block rounded-full transition-all duration-300 ${
                  isCurrent
                    ? 'w-6 h-2 bg-[#f0bd78]'
                    : 'w-2 h-2 bg-[#dfc4af]/35 hover:bg-[#dfc4af]/75'
                }`}
              />
            </button>
          );
        })}
      </nav>
    </main>
  );
}
