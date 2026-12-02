import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';
import { getParticleBudget } from '../engine/chapterLogic';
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
 * Chapter 0 — GATE
 * Dark deep-space welcome screen with subtle twinkling starfield, orbital rings,
 * and a "Tap to begin" button that starts music and advances to Chapter 1.
 */
export function createChapter0Gate(ctx: ChapterContext): ChapterInstance {
  let managed: ManagedRenderer | null = null;
  let scene: ThreeTypes.Scene | null = null;
  let loop: LoopController | null = null;
  let spriteTexture: ThreeTypes.CanvasTexture | null = null;
  let introTl: ReturnType<typeof ctx.libs.gsap.timeline> | null = null;
  let startBtn: HTMLButtonElement | null = null;
  let onBeginClick: (() => void) | null = null;

  const init = () => {
    const { THREE, gsap } = ctx.libs;
    const { friendName, myName } = ctx.config;

    // 1. Three.js ambient deep-space starfield + soft golden orbital halo
    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050816, 0.018);

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 120);
    camera.position.set(0, 0, 14);
    managed.resize(camera);

    const budget = getParticleBudget(width);
    spriteTexture = createStarSpriteTexture(THREE);
    const stars = createDeepSpaceStars(
      THREE,
      budget.gateStars,
      { x: 34, y: 28, z: 26 },
      spriteTexture,
      0.26
    );
    scene.add(stars);

    // Subtle luminous orbital ring behind the gate card
    const ringGroup = new THREE.Group();
    const outerRingGeo = new THREE.TorusGeometry(4.8, 0.018, 12, 84);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0xf4c97a,
      transparent: true,
      opacity: 0.24,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.x = Math.PI * 0.36;
    outerRing.rotation.y = Math.PI * 0.14;
    ringGroup.add(outerRing);

    const innerRingGeo = new THREE.TorusGeometry(3.5, 0.014, 12, 72);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x9b82ff,
      transparent: true,
      opacity: 0.28,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = -Math.PI * 0.32;
    innerRing.rotation.y = -Math.PI * 0.22;
    ringGroup.add(innerRing);

    scene.add(ringGroup);

    loop = createLoopController(
      managed.renderer,
      (delta, elapsed) => {
        if (!scene || !managed) return;
        stars.rotation.y += delta * 0.028;
        stars.rotation.x = Math.sin(elapsed * 0.18) * 0.06;
        ringGroup.rotation.z += delta * 0.06;
        ringGroup.rotation.y = Math.sin(elapsed * 0.25) * 0.18;
        managed.renderer.render(scene, camera);
      },
      managed.isSoftwareGl
    );
    loop.start();

    // 2. Semantic DOM Overlay (centered, thumb-friendly mobile-first glass card)
    const wrapper = document.createElement('section');
    wrapper.className =
      'w-full h-full flex items-center justify-center px-5 pb-16 pt-16 pointer-events-none';
    wrapper.setAttribute('aria-label', 'Welcome Gate');

    const card = document.createElement('div');
    card.className =
      'glass-card pointer-events-auto w-full max-w-[350px] sm:max-w-[440px] rounded-3xl px-6 py-8 sm:px-9 sm:py-10 text-center flex flex-col items-center gap-5';

    const kicker = document.createElement('p');
    kicker.className = 'text-xs sm:text-sm font-semibold tracking-wide text-[#c4b5fd]/90';
    kicker.textContent = `For ${friendName} · From ${myName}`;

    const heading = document.createElement('h1');
    heading.className =
      'font-display text-3xl sm:text-4xl font-semibold leading-tight text-[#f8f6f0] [text-wrap:balance]';
    heading.textContent = `Happy Birthday, ${friendName}`;

    const lead = document.createElement('p');
    lead.className = 'text-sm sm:text-base leading-relaxed text-[#d4d8ee] max-w-[30ch]';
    lead.textContent =
      'We put together a small trip through deep space to celebrate another orbit of your friendship.';

    startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className =
      'gold-cta mt-2 min-h-[50px] px-8 py-3 rounded-full font-display font-semibold text-base tracking-wide whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f4c97a]';
    startBtn.textContent = 'Tap to begin';

    const soundHint = document.createElement('p');
    soundHint.className = 'text-xs text-[#9fa7c9]';
    soundHint.textContent = 'Sound starts on tap · Best enjoyed with volume up';

    card.append(kicker, heading, lead, startBtn, soundHint);
    wrapper.appendChild(card);
    ctx.overlayHost.appendChild(wrapper);

    // 3. GSAP smooth entrance
    introTl = gsap.timeline();
    introTl
      .fromTo(
        card,
        { opacity: 0, y: 22, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.75, ease: 'power3.out' }
      )
      .fromTo(
        [kicker, heading, lead, startBtn, soundHint],
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.55, stagger: 0.08, ease: 'power2.out' },
        '-=0.45'
      );

    onBeginClick = () => {
      if (!startBtn) return;
      startBtn.disabled = true;
      ctx.audio.start();
      gsap.to(card, {
        scale: 1.03,
        opacity: 0,
        duration: 0.35,
        ease: 'power2.in',
        onComplete: () => {
          ctx.nextChapter();
        },
      });
    };

    startBtn.addEventListener('click', onBeginClick);
    ctx.setPhase('ready');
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
      disposeThreeScene(scene, managed.renderer, spriteTexture ? [spriteTexture] : []);
    }
    spriteTexture = null;
    scene = null;
    managed = null;
    startBtn = null;
    onBeginClick = null;
  };

  return { init, destroy };
}
