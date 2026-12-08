import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';
import { createNightSky } from '../engine/nightSky';
import {
  createLoopController,
  createManagedRenderer,
  disposeThreeScene,
  type LoopController,
  type ManagedRenderer,
} from '../engine/threeUtils';
import type * as ThreeTypes from 'three';

/**
 * Chapter 0 — GATE
 * A quiet title screen with a subtle starfield and one action.
 */
export function createChapter0Gate(ctx: ChapterContext): ChapterInstance {
  let managed: ManagedRenderer | null = null;
  let scene: ThreeTypes.Scene | null = null;
  let loop: LoopController | null = null;
  let skyTextures: ThreeTypes.Texture[] = [];
  let introTl: ReturnType<typeof ctx.libs.gsap.timeline> | null = null;
  let startBtn: HTMLButtonElement | null = null;
  let onBeginClick: (() => void) | null = null;

  const init = () => {
    const { THREE, gsap } = ctx.libs;
    const { friendName } = ctx.config;

    // 1. Begin beneath the same warm starfield used in the universe.
    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 120);
    camera.position.set(0, 0, 14);
    managed.resize(camera);

    const nightSky = createNightSky(THREE, width / height);
    skyTextures = nightSky.textures;
    scene.add(nightSky.group);

    loop = createLoopController(
      managed.renderer,
      (_delta, elapsed) => {
        if (!scene || !managed) return;
        nightSky.update(prefersReduced ? 0 : elapsed, width, height);
        managed.renderer.render(scene, camera);
      },
      managed.isSoftwareGl
    );
    loop.start();

    // 2. An open, typographic invitation over the stars.
    const wrapper = document.createElement('section');
    wrapper.className =
      'gate-stage w-full h-full flex items-center justify-center px-6 pb-20 pt-16 pointer-events-none';
    wrapper.setAttribute('aria-label', 'A personal invitation');

    const content = document.createElement('div');
    content.className = 'gate-content pointer-events-auto flex w-full max-w-[720px] flex-col items-center gap-3 text-center -translate-y-12 sm:-translate-y-6';

    const missionChip = document.createElement('span');
    missionChip.className =
      'rounded-full border border-[#f4c97a]/45 bg-[#201319]/85 px-4 py-1 font-display text-[11px] sm:text-xs tracking-[0.2em] uppercase text-[#f8d497] shadow-[0_0_20px_rgba(240,189,120,0.2)]';
    missionChip.textContent = `Mission · ${friendName} Orbit`;

    const heading = document.createElement('h1');
    heading.className = 'gate-heading';
    heading.textContent = `${friendName}, this one's for you.`;

    startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'glass-button-secondary gate-guide-button cake-photo-guide fixed right-3 sm:right-8 z-20 pointer-events-auto flex items-center gap-3 rounded-2xl border border-[#f4c97a]/55 p-3 text-left shadow-[0_12px_35px_rgba(0,0,0,0.78)] backdrop-blur-md cursor-pointer hover:border-[#ffe0aa] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4c97a]';
    startBtn.setAttribute('aria-label', 'Begin the birthday journey');
    const guidePhoto = document.createElement('img');
    guidePhoto.src = '/people/tammana.PNG';
    guidePhoto.alt = '';
    guidePhoto.className = 'h-12 w-12 shrink-0 rounded-xl border border-[#f0bd78]/70 object-cover';
    const guideText = document.createElement('span');
    guideText.className = 'gate-guide-copy text-[#fff2de]';
    guideText.textContent = prefersReduced
      ? 'Tap me to begin'
      : "I'm your mate today. I'll guide you through your birthday story.";
    startBtn.append(guidePhoto, guideText);
    let introReady = !!prefersReduced;

    content.append(missionChip, heading);
    wrapper.appendChild(content);
    wrapper.appendChild(startBtn);
    ctx.overlayHost.appendChild(wrapper);

    if (!prefersReduced) {
      gsap.fromTo(content, { opacity: 0, y: 20, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 1.05, ease: 'power3.out' });
      const guideBounds = startBtn.getBoundingClientRect();
      const centerOffsetX = window.innerWidth / 2 - (guideBounds.left + guideBounds.width / 2);
      // Keep the mate cleanly in the lower area so it never overlaps the center heading on mobile
      const liftY = -Math.min(54, window.innerHeight * 0.08);
      gsap.set(startBtn, { x: centerOffsetX, y: liftY, scale: 1, opacity: 0 });
      introTl = gsap.timeline();
      introTl
        .to(startBtn, { opacity: 1, duration: 0.65, ease: 'power2.out' })
        .to({}, { duration: 1.55 })
        .call(() => { guideText.textContent = "I'm moving to my corner now."; })
        .to(startBtn, { x: 0, y: 0, scale: 1, duration: 1.0, ease: 'power3.inOut' }, '+=0.25')
        .call(() => {
          guideText.textContent = 'Tap me to launch ✦';
          startBtn?.classList.add('gate-guide-ready', 'pulse-halo');
          introReady = true;
          ctx.setPhase('ready');
        });
      ctx.setPhase('guide');
    } else {
      ctx.setPhase('ready');
    }

    onBeginClick = () => {
      if (!startBtn) return;
      if (!introReady) {
        guideText.textContent = "One moment — then tap me to begin.";
        return;
      }
      startBtn.disabled = true;
      ctx.audio.start();
      ctx.audio.playSfx('click');
      ctx.unlockQuest('orbit-launch', 'Orbit Launched', 30);
      gsap.to(camera.position, {
        z: 7.5,
        duration: prefersReduced ? 0 : 0.5,
        ease: 'power2.in',
      });
      gsap.to(content, {
        opacity: 0,
        scale: 1.06,
        duration: prefersReduced ? 0 : 0.45,
        ease: 'power2.inOut',
        onComplete: () => {
          ctx.nextChapter();
        },
      });
    };

    startBtn.addEventListener('click', onBeginClick);
  };

  const destroy = () => {
    if (startBtn && onBeginClick) {
      startBtn.removeEventListener('click', onBeginClick);
    }
    if (introTl) {
      introTl.kill();
      introTl = null;
    }
    if (loop) {
      loop.stop();
      loop = null;
    }
    if (managed && scene) {
      managed.cleanupResize();
      disposeThreeScene(scene, managed.renderer, skyTextures);
    }
    skyTextures = [];
    scene = null;
    managed = null;
    startBtn = null;
    onBeginClick = null;
  };

  return { init, destroy };
}
