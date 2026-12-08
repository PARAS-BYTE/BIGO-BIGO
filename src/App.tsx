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

  const [loadError, setLoadError] = useState<string | null>(null);
  const [ready, setReady] = useState<boolean>(false);
  const [unlocked, setUnlocked] = useState(() => window.sessionStorage.getItem('birthday-unlocked') === 'yes');
  const [dob, setDob] = useState<string>(
    () => window.sessionStorage.getItem('birthday-dob') || CONFIG.birthdayDate
  );
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState(false);

  useEffect(() => {
    if (!unlocked) return;
    let cancelled = false;
    const audio = new AudioManager(CONFIG.musicUrl);

    loadCdnLibraries()
      .then(async (libs) => {
        await Promise.race([
          Promise.all([
            document.fonts.load('100px "The Wildeast"'),
            document.fonts.load('100px "Matcha Style"'),
          ]),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
        ]).catch(() => undefined);
        if (cancelled) return;
        const canvasHost = canvasHostRef.current;
        const overlayHost = overlayHostRef.current;
        if (!canvasHost || !overlayHost) return;

        audio.setGsap(libs.gsap);

        const manager = new ChapterManager({
          chapters: CHAPTERS,
          config: { ...CONFIG, birthdayDate: dob },
          libs,
          audio,
          canvasHost,
          overlayHost,
          onChapterChange: () => undefined,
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
    };
  }, [unlocked, dob]);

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
    const cleaned = password.trim();
    const match = /^0912(\d{4})$/.exec(cleaned);
    const birthYear = match ? Number.parseInt(match[1], 10) : 0;
    const currentYear = new Date().getFullYear();

    if (!match || birthYear < 1940 || birthYear > currentYear) {
      setPasswordError(true);
      setPassword('');
      return;
    }

    const resolvedDob = `${match[1]}-12-09`;
    // The submit gesture is required by browsers before they allow fullscreen.
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      (document.activeElement as HTMLElement | null)?.blur();
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
    window.sessionStorage.setItem('birthday-dob', resolvedDob);
    window.sessionStorage.setItem('birthday-unlocked', 'yes');
    setDob(resolvedDob);
    setUnlocked(true);
  };

  if (!unlocked) {
    const filledCount = Math.min(8, password.trim().length);
    return (
      <main className="password-stage flex min-h-[100dvh] items-center justify-center px-5 py-10">
        <form
          onSubmit={unlock}
          className="glass-card flex w-full max-w-[390px] flex-col items-center gap-4 rounded-3xl px-6 py-8 text-center"
        >
          <span className="rounded-full border border-[#f4c97a]/40 bg-[#f0bd78]/12 px-3 py-1 font-display text-[11px] tracking-[0.2em] uppercase text-[#f8d497]">
            Orbit Vault · Security Check
          </span>
          <h1 className="font-title text-4xl leading-tight text-[#fff2de] sm:text-5xl [text-shadow:0_0_24px_rgba(240,189,120,0.28)]">
            For Tammana
          </h1>
          <p className="font-display text-sm sm:text-base leading-relaxed text-[#e7cbb2]">
            A little interactive universe is waiting for you.
          </p>
          <label className="mt-1 w-full text-center font-display text-sm text-[#fff2de]" htmlFor="birthday-password">
            Enter your birthday key (DDMMYYYY)
          </label>
          <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
            {Array.from({ length: 8 }, (_, idx) => (
              <span
                key={idx}
                className={`h-2.5 w-2.5 rounded-full transition-all duration-200 ${
                  idx < filledCount
                    ? 'scale-110 bg-[#f8d497] shadow-[0_0_10px_rgba(248,212,151,0.9)]'
                    : 'bg-[#fff2de]/20'
                }`}
              />
            ))}
          </div>
          <input
            id="birthday-password"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={8}
            placeholder="0912YYYY"
            value={password}
            onChange={(event) => { setPassword(event.target.value); setPasswordError(false); }}
            className="min-h-[52px] w-full rounded-xl border border-[#f4c97a]/45 bg-[#0a0a0f]/90 px-4 text-center font-display text-2xl tracking-[0.22em] text-[#fff2de] placeholder:text-[#9ca0ad]/55 outline-none focus-visible:border-[#ffe0aa] focus-visible:ring-2 focus-visible:ring-[#f4c97a]/55"
          />
          {passwordError && (
            <p role="alert" className="font-display text-sm text-[#ffe0aa]">
              Hint: Enter 0912 followed by your 4-digit birth year.
            </p>
          )}
          <button
            type="submit"
            className="gold-cta pulse-halo mt-1 min-h-[48px] w-full rounded-full px-7 py-2 font-display text-base font-semibold cursor-pointer transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#fff2de]"
          >
            Unlock Simulation ✦
          </button>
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

    </main>
  );
}
