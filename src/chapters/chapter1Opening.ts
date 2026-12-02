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

const FLOATING_BURSTS: Array<Array<{ emoji: string; left: string; size: string }>> = [
  [
    { emoji: '🎈', left: '7%', size: '2rem' },
    { emoji: '✨', left: '84%', size: '1.6rem' },
  ],
  [
    { emoji: '🎉', left: '82%', size: '1.9rem' },
    { emoji: '🎈', left: '10%', size: '2.05rem' },
  ],
  [
    { emoji: '🎂', left: '9%', size: '1.85rem' },
    { emoji: '🥳', left: '81%', size: '1.9rem' },
  ],
  [
    { emoji: '🎈', left: '12%', size: '2rem' },
    { emoji: '✨', left: '83%', size: '1.75rem' },
    { emoji: '🎉', left: '48%', size: '1.85rem' },
  ],
];

/**
 * Chapter 1 — OPENING LINES
 * Starry Three.js background with occasional shooting star + GSAP typewriter & fade-in
 * of CONFIG.openingLines one by one, with floating celebratory balloons/emojis between lines.
 */
export function createChapter1Opening(ctx: ChapterContext): ChapterInstance {
  let managed: ManagedRenderer | null = null;
  let scene: ThreeTypes.Scene | null = null;
  let loop: LoopController | null = null;
  let spriteTexture: ThreeTypes.CanvasTexture | null = null;
  let mainTl: ReturnType<typeof ctx.libs.gsap.timeline> | null = null;
  let floatingTweens: Array<{ kill: () => void }> = [];

  let continueBtn: HTMLButtonElement | null = null;
  let skipBtn: HTMLButtonElement | null = null;
  let onContinue: (() => void) | null = null;
  let onSkip: (() => void) | null = null;

  const init = () => {
    const { THREE, gsap } = ctx.libs;
    const lines = ctx.config.openingLines;

    // 1. Three.js starry background with gentle parallax and periodic shooting star
    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050816, 0.015);

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 140);
    camera.position.set(0, 0, 16);
    managed.resize(camera);

    const budget = getParticleBudget(width);
    spriteTexture = createStarSpriteTexture(THREE);
    const farStars = createDeepSpaceStars(
      THREE,
      budget.openingStars,
      { x: 42, y: 34, z: 32 },
      spriteTexture,
      0.24
    );
    scene.add(farStars);

    // Occasional warm gold shooting star streak
    const streakGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-2.4, 0.9, 0),
    ]);
    const streakMat = new THREE.LineBasicMaterial({
      color: 0xf4c97a,
      transparent: true,
      opacity: 0,
    });
    const shootingStar = new THREE.Line(streakGeo, streakMat);
    shootingStar.position.set(-12, 8, -6);
    scene.add(shootingStar);

    let meteorClock = 1.6;
    let meteorActive = false;
    let meteorProgress = 0;

    loop = createLoopController(
      managed.renderer,
      (delta, elapsed) => {
        if (!scene || !managed) return;
        farStars.rotation.y += delta * 0.022;
        farStars.position.y = Math.sin(elapsed * 0.25) * 0.45;

        meteorClock -= delta;
        if (meteorClock <= 0 && !meteorActive) {
          meteorActive = true;
          meteorProgress = 0;
          shootingStar.position.set(-11 + Math.random() * 6, 6 + Math.random() * 4, -5);
        }

        if (meteorActive) {
          meteorProgress += delta * 1.45;
          shootingStar.position.x += delta * 18;
          shootingStar.position.y -= delta * 6.8;
          streakMat.opacity = Math.sin(Math.min(meteorProgress, 1) * Math.PI) * 0.85;
          if (meteorProgress >= 1) {
            meteorActive = false;
            streakMat.opacity = 0;
            meteorClock = 3.2 + Math.random() * 2.4;
          }
        }

        managed.renderer.render(scene, camera);
      },
      managed.isSoftwareGl
    );
    loop.start();

    // 2. DOM Overlay: floating emoji/balloon layer + readable glassmorphism card
    const wrapper = document.createElement('section');
    wrapper.className =
      'relative w-full h-full flex flex-col items-center justify-center px-4 sm:px-6 pb-20 pt-16 pointer-events-none';
    wrapper.setAttribute('aria-label', 'Opening Lines');

    const floatLayer = document.createElement('div');
    floatLayer.className = 'absolute inset-0 overflow-hidden pointer-events-none z-20';
    floatLayer.setAttribute('aria-hidden', 'true');
    wrapper.appendChild(floatLayer);

    const card = document.createElement('div');
    card.className =
      'glass-card relative z-10 pointer-events-auto w-full max-w-[362px] sm:max-w-[560px] rounded-3xl px-5 py-6 sm:px-9 sm:py-8 flex flex-col gap-4';

    const headerRow = document.createElement('div');
    headerRow.className = 'flex items-center justify-between gap-3';

    const kicker = document.createElement('p');
    kicker.className = 'text-xs sm:text-sm font-semibold tracking-wide text-[#f4c97a]';
    kicker.textContent = `Chapter 1 · For ${ctx.config.friendName}`;

    skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className =
      'text-xs font-semibold text-[#c4b5fd] hover:text-[#f8f6f0] min-h-[36px] px-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4c97a]';
    skipBtn.textContent = 'Reveal all';

    headerRow.append(kicker, skipBtn);

    const linesList = document.createElement('div');
    linesList.className = 'flex flex-col gap-3.5 min-h-[210px] sm:min-h-[225px] justify-center';
    linesList.setAttribute('aria-live', 'polite');

    const lineEls: Array<{ row: HTMLParagraphElement; textSpan: HTMLSpanElement; cursor: HTMLSpanElement }> =
      [];

    lines.forEach(() => {
      const row = document.createElement('p');
      row.className =
        'text-[15px] sm:text-[17px] leading-relaxed font-medium text-[#f8f6f0] opacity-0';
      const textSpan = document.createElement('span');
      const cursor = document.createElement('span');
      cursor.className = 'typing-cursor hidden';
      cursor.setAttribute('aria-hidden', 'true');
      row.append(textSpan, cursor);
      linesList.appendChild(row);
      lineEls.push({ row, textSpan, cursor });
    });

    const footerRow = document.createElement('div');
    footerRow.className = 'pt-2 flex items-center justify-center min-h-[52px]';

    continueBtn = document.createElement('button');
    continueBtn.type = 'button';
    continueBtn.className =
      'gold-cta min-h-[48px] px-8 py-2.5 rounded-full font-display font-semibold text-base whitespace-nowrap shrink-0 cursor-pointer opacity-0 pointer-events-none transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f4c97a]';
    continueBtn.textContent = 'Enter the Universe';

    footerRow.appendChild(continueBtn);
    card.append(headerRow, linesList, footerRow);
    wrapper.appendChild(card);
    ctx.overlayHost.appendChild(wrapper);

    // Helper: spawn celebratory floating balloons/emojis between lines
    const launchFloatingBurst = (burstIndex: number) => {
      const items = FLOATING_BURSTS[burstIndex % FLOATING_BURSTS.length];
      items.forEach((item, idx) => {
        const el = document.createElement('span');
        el.textContent = item.emoji;
        el.style.position = 'absolute';
        el.style.left = item.left;
        el.style.bottom = '-48px';
        el.style.fontSize = item.size;
        el.style.userSelect = 'none';
        el.style.filter = 'drop-shadow(0 6px 14px rgba(109, 74, 255, 0.35))';
        floatLayer.appendChild(el);

        const sway = (idx % 2 === 0 ? 1 : -1) * (20 + Math.random() * 24);
        const tween = gsap.fromTo(
          el,
          { y: 0, x: 0, opacity: 0, scale: 0.7, rotation: -8 },
          {
            y: -(window.innerHeight * 0.92),
            x: sway,
            opacity: 0.92,
            scale: 1.08,
            rotation: idx % 2 === 0 ? 10 : -10,
            duration: 4.4 + idx * 0.55,
            delay: idx * 0.18,
            ease: 'sine.out',
            onComplete: () => {
              el.remove();
            },
          }
        );
        floatingTweens.push(tween);
      });
    };

    const showContinue = () => {
      ctx.setPhase('complete');
      if (skipBtn) {
        skipBtn.style.visibility = 'hidden';
      }
      if (continueBtn) {
        continueBtn.classList.remove('pointer-events-none');
        gsap.to(continueBtn, {
          opacity: 1,
          y: 0,
          duration: 0.55,
          ease: 'power2.out',
        });
      }
    };

    // 3. GSAP Master Timeline: type & fade in each openingLine sequentially
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    mainTl = gsap.timeline();

    mainTl.fromTo(
      card,
      { opacity: 0, y: 20, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.65, ease: 'power3.out' }
    );

    ctx.setPhase('typing');

    lines.forEach((fullText, idx) => {
      const { row, textSpan, cursor } = lineEls[idx];
      const proxy = { count: 0 };
      const typeDuration = prefersReduced
        ? 0.25
        : Math.min(Math.max(fullText.length * 0.024, 1.05), 2.1);

      // Softly dim earlier lines once a new line starts so focus stays crystal clear
      if (idx > 0) {
        mainTl!.to(
          lineEls[idx - 1].row,
          { opacity: 0.72, duration: 0.35, ease: 'power1.out' },
          '+=0.25'
        );
      }

      mainTl!.call(() => {
        // Ensure only the currently typing line shows a cursor
        lineEls.forEach((item, i) => {
          item.cursor.classList.toggle('hidden', i !== idx);
        });
        if (idx > 0) {
          launchFloatingBurst(idx - 1);
        }
      });

      mainTl!.fromTo(
        row,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }
      );

      mainTl!.to(
        proxy,
        {
          count: fullText.length,
          duration: typeDuration,
          ease: 'none',
          onUpdate: () => {
            textSpan.textContent = fullText.slice(0, Math.round(proxy.count));
          },
          onComplete: () => {
            textSpan.textContent = fullText;
            cursor.classList.add('hidden');
          },
        },
        '<'
      );
    });

    mainTl.call(() => {
      // Restore full crisp readability on all 4 lines & launch finale balloon burst
      lineEls.forEach(({ row }) => {
        gsap.to(row, { opacity: 0.95, duration: 0.4 });
      });
      launchFloatingBurst(3);
      showContinue();
    });

    onSkip = () => {
      if (mainTl) {
        mainTl.kill();
        mainTl = null;
      }
      lines.forEach((fullText, idx) => {
        lineEls[idx].textSpan.textContent = fullText;
        lineEls[idx].cursor.classList.add('hidden');
        gsap.set(lineEls[idx].row, { opacity: 0.95, y: 0 });
      });
      launchFloatingBurst(3);
      showContinue();
    };

    onContinue = () => {
      if (continueBtn) continueBtn.disabled = true;
      ctx.nextChapter();
    };

    skipBtn.addEventListener('click', onSkip);
    continueBtn.addEventListener('click', onContinue);
  };

  const destroy = () => {
    if (continueBtn && onContinue) {
      continueBtn.removeEventListener('click', onContinue);
    }
    if (skipBtn && onSkip) {
      skipBtn.removeEventListener('click', onSkip);
    }
    if (mainTl) {
      mainTl.kill();
      mainTl = null;
    }
    floatingTweens.forEach((t) => t.kill());
    floatingTweens = [];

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
    continueBtn = null;
    skipBtn = null;
    onContinue = null;
    onSkip = null;
  };

  return { init, destroy };
}
