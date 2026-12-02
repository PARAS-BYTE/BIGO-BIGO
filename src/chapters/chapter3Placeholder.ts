import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';
import { getParticleBudget, getYearsOfFriendship } from '../engine/chapterLogic';
import { getBirthdayWish } from '../engine/cakeLogic';
import {
  createDeepSpaceStars,
  createLoopController,
  createManagedRenderer,
  createStarSpriteTexture,
  disposeThreeScene,
  type LoopController,
  type ManagedRenderer,
} from '../engine/threeUtils';
import type * as ThreeTypes from 'three';

/**
 * Chapter 3 — PLACEHOLDER "NEXT CHAPTER" SCREEN
 * Clean stopping point after Chapters 0–2, showing the ready-to-plug CONFIG content
 * (photos, friendsMessages, reasons, finalLetter) and controls to replay.
 */
export function createChapter3Placeholder(ctx: ChapterContext): ChapterInstance {
  let managed: ManagedRenderer | null = null;
  let scene: ThreeTypes.Scene | null = null;
  let loop: LoopController | null = null;
  let spriteTexture: ThreeTypes.CanvasTexture | null = null;
  let introTl: ReturnType<typeof ctx.libs.gsap.timeline> | null = null;

  let replayBtn: HTMLButtonElement | null = null;
  let rewatchBtn: HTMLButtonElement | null = null;
  let onReplay: (() => void) | null = null;
  let onRewatch: (() => void) | null = null;

  const init = () => {
    const { THREE, gsap } = ctx.libs;
    const { friendName, myName, friendsSince, photos, friendsMessages, reasons } = ctx.config;
    const yearsTogether = getYearsOfFriendship(friendsSince);

    // 1. Calm ambient deep-space starfield
    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050816, 0.016);

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 120);
    camera.position.set(0, 0, 15);
    managed.resize(camera);

    const budget = getParticleBudget(width);
    spriteTexture = createStarSpriteTexture(THREE);
    const stars = createDeepSpaceStars(
      THREE,
      budget.gateStars,
      { x: 36, y: 28, z: 26 },
      spriteTexture,
      0.25
    );
    scene.add(stars);

    loop = createLoopController(
      managed.renderer,
      (delta) => {
        if (!scene || !managed) return;
        stars.rotation.y -= delta * 0.02;
        stars.rotation.x += delta * 0.008;
        managed.renderer.render(scene, camera);
      },
      managed.isSoftwareGl
    );
    loop.start();

    // 2. Clean Glassmorphism Next-Chapter Placeholder Card
    const wrapper = document.createElement('section');
    wrapper.className =
      'w-full h-full flex items-center justify-center px-5 pb-20 pt-16 pointer-events-none';
    wrapper.setAttribute('aria-label', 'Next Chapter Placeholder');

    const card = document.createElement('div');
    card.className =
      'glass-card pointer-events-auto w-full max-w-[356px] sm:max-w-[490px] rounded-3xl px-6 py-8 sm:px-9 sm:py-10 text-center flex flex-col items-center gap-4';

    const kicker = document.createElement('p');
    kicker.className = 'text-xs sm:text-sm font-semibold tracking-wide text-[#f4c97a]';
    kicker.textContent = 'Next Chapter · Coming Soon';

    const heading = document.createElement('h1');
    heading.className =
      'font-display text-2xl sm:text-3xl font-semibold leading-tight text-[#f8f6f0] [text-wrap:balance]';
    heading.textContent = `More birthday memories for ${friendName} up next`;

    const savedWish = getBirthdayWish();
    const body = document.createElement('p');
    body.className = 'text-sm sm:text-base leading-relaxed text-[#d4d8ee] max-w-[38ch]';
    body.textContent = savedWish
      ? `Every slice has been shared and your wish is safely in orbit! Next up in the Chapter Manager: the Memory Gallery, 7 Reasons, and the final letter from ${myName}.`
      : `Every slice has been shared around the table! Plug in the Memory Gallery, 7 Reasons, and the final letter from ${myName} directly into the Chapter Manager next.`;

    const metaLine = document.createElement('p');
    metaLine.className = 'text-xs sm:text-sm text-[#c4b5fd]/90 pt-1';
    metaLine.textContent = `${photos.length} photos · ${friendsMessages.length} friend notes · ${reasons.length} reasons · ${yearsTogether}+ years of friendship`;

    const actions = document.createElement('div');
    actions.className = 'mt-3 flex flex-col sm:flex-row items-center justify-center gap-3 w-full';

    replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className =
      'gold-cta w-full sm:w-auto min-h-[48px] px-7 py-2.5 rounded-full font-display font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f4c97a]';
    replayBtn.textContent = 'Replay from start';

    rewatchBtn = document.createElement('button');
    rewatchBtn.type = 'button';
    rewatchBtn.className =
      'glass-button-secondary w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-full font-display font-medium text-sm sm:text-base text-[#f8f6f0] hover:border-[#f4c97a]/50 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#c4b5fd]';
    rewatchBtn.textContent = 'Back to Plates';

    actions.append(replayBtn, rewatchBtn);
    card.append(kicker, heading, body, metaLine, actions);
    wrapper.appendChild(card);
    ctx.overlayHost.appendChild(wrapper);

    introTl = gsap.timeline();
    introTl.fromTo(
      card,
      { opacity: 0, y: 20, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' }
    );

    onReplay = () => ctx.goToChapter(0);
    onRewatch = () => ctx.goToChapter(4);
    replayBtn.addEventListener('click', onReplay);
    rewatchBtn.addEventListener('click', onRewatch);

    ctx.setPhase('placeholder');
  };

  const destroy = () => {
    if (replayBtn && onReplay) replayBtn.removeEventListener('click', onReplay);
    if (rewatchBtn && onRewatch) rewatchBtn.removeEventListener('click', onRewatch);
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
      disposeThreeScene(scene, managed.renderer, spriteTexture ? [spriteTexture] : []);
    }
    spriteTexture = null;
    scene = null;
    managed = null;
    replayBtn = null;
    rewatchBtn = null;
    onReplay = null;
    onRewatch = null;
  };

  return { init, destroy };
}
