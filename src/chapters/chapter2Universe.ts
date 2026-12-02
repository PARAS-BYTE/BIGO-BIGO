import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';
import { formatBirthdaySubtitle, getParticleBudget } from '../engine/chapterLogic';
import {
  createLoopController,
  createManagedRenderer,
  createStarSpriteTexture,
  disposeThreeScene,
  sampleNameTo3DPoints,
  type LoopController,
  type ManagedRenderer,
} from '../engine/threeUtils';
import type * as ThreeTypes from 'three';

/**
 * Chapter 2 — ENTER THE UNIVERSE
 * Act 1: Warp-speed star tunnel (camera flying through a radial starfield + warp streaks).
 * Act 2: Stars decelerate and seamlessly morph into `CONFIG.friendName` as luminous 3D text.
 * Reveals subtitle "A star was born on {birthdayDate}" and a "Continue" button.
 */
export function createChapter2Universe(ctx: ChapterContext): ChapterInstance {
  let managed: ManagedRenderer | null = null;
  let scene: ThreeTypes.Scene | null = null;
  let loop: LoopController | null = null;
  let spriteTexture: ThreeTypes.CanvasTexture | null = null;
  let sequenceTl: ReturnType<typeof ctx.libs.gsap.timeline> | null = null;
  let continueBtn: HTMLButtonElement | null = null;
  let onContinueClick: (() => void) | null = null;

  const init = () => {
    const { THREE, gsap } = ctx.libs;
    const { friendName, birthdayDate } = ctx.config;

    // 1. Setup renderer, scene, and perspective camera
    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050816, 0.011);

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);

    const camera = new THREE.PerspectiveCamera(62, aspect, 0.1, 220);
    camera.position.set(0, 0, 16);
    managed.resize(camera);

    const budget = getParticleBudget(width);
    spriteTexture = createStarSpriteTexture(THREE);

    // 2. Warp-speed background tunnel stars (cylindrical shell around flight axis)
    const tunnelCount = budget.universeTunnelStars;
    const tunnelPositions = new Float32Array(tunnelCount * 3);
    const tunnelColors = new Float32Array(tunnelCount * 3);

    const tunnelPalette = [
      new THREE.Color('#fff9ec'),
      new THREE.Color('#c4b5fd'),
      new THREE.Color('#7c5cff'),
      new THREE.Color('#f4c97a'),
    ];

    for (let i = 0; i < tunnelCount; i++) {
      const i3 = i * 3;
      const angle = Math.random() * Math.PI * 2;
      const radius = 2.6 + Math.pow(Math.random(), 0.7) * 20;
      tunnelPositions[i3] = Math.cos(angle) * radius;
      tunnelPositions[i3 + 1] = Math.sin(angle) * radius;
      tunnelPositions[i3 + 2] = -120 + Math.random() * 140;

      const c = tunnelPalette[i % tunnelPalette.length];
      tunnelColors[i3] = c.r;
      tunnelColors[i3 + 1] = c.g;
      tunnelColors[i3 + 2] = c.b;
    }

    const tunnelGeo = new THREE.BufferGeometry();
    tunnelGeo.setAttribute('position', new THREE.BufferAttribute(tunnelPositions, 3));
    tunnelGeo.setAttribute('color', new THREE.BufferAttribute(tunnelColors, 3));

    const tunnelMat = new THREE.PointsMaterial({
      size: 0.34,
      map: spriteTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const tunnelPoints = new THREE.Points(tunnelGeo, tunnelMat);
    scene.add(tunnelPoints);

    // 3. Radial warp streaks (single draw-call LineSegments stretched during hyperdrive)
    const streakCount = width < 640 ? 90 : 140;
    const streakPositions = new Float32Array(streakCount * 6);
    const streakSeeds = new Float32Array(streakCount * 3); // x, y, z

    for (let i = 0; i < streakCount; i++) {
      const angle = (i / streakCount) * Math.PI * 2 + Math.random() * 0.25;
      const r = 3.0 + Math.random() * 14;
      const z = -110 + Math.random() * 125;
      streakSeeds[i * 3] = Math.cos(angle) * r;
      streakSeeds[i * 3 + 1] = Math.sin(angle) * r;
      streakSeeds[i * 3 + 2] = z;
    }

    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3));
    const streakMat = new THREE.LineBasicMaterial({
      color: 0xd8ccff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const warpStreaks = new THREE.LineSegments(streakGeo, streakMat);
    scene.add(warpStreaks);

    // 4. Constellation stars that morph from deep-space swirl into `friendName`
    const settledFov = 56;
    const visibleHeightAtOrigin =
      2 * Math.tan(THREE.MathUtils.degToRad(settledFov * 0.5)) * camera.position.z;
    const visibleWidthAtOrigin = visibleHeightAtOrigin * aspect;

    // Fit cleanly on narrow phones (390px) AND balanced on wide desktops (1440px)
    const maxWorldWidth =
      aspect < 0.85
        ? Math.min(visibleWidthAtOrigin * 0.82, 8.2)
        : Math.min(visibleWidthAtOrigin * 0.58, 13.4);
    const maxWorldHeight = aspect < 0.85 ? 3.2 : 4.5;
    const nameYOffset = aspect < 0.85 ? 1.55 : 1.35;

    const textTargets = sampleNameTo3DPoints(
      friendName,
      budget.universeTextStars,
      maxWorldWidth,
      maxWorldHeight
    );
    const nameCount = textTargets.length;

    const startPositions = new Float32Array(nameCount * 3);
    const targetPositions = new Float32Array(nameCount * 3);
    const livePositions = new Float32Array(nameCount * 3);
    const nameColors = new Float32Array(nameCount * 3);
    const twinklePhases = new Float32Array(nameCount);

    const goldCore = new THREE.Color('#fff4d2');
    const softGold = new THREE.Color('#f4c97a');
    const warmLavender = new THREE.Color('#e2d7ff');

    for (let i = 0; i < nameCount; i++) {
      const i3 = i * 3;
      // Start scattered in a swirling galaxy spiral deep in the tunnel
      const angle = (i / Math.max(nameCount, 1)) * Math.PI * 16 + Math.random() * 0.6;
      const radius = 5.5 + Math.random() * 19;
      const sx = Math.cos(angle) * radius;
      const sy = Math.sin(angle) * radius;
      const sz = -45 - Math.random() * 55;

      startPositions[i3] = sx;
      startPositions[i3 + 1] = sy;
      startPositions[i3 + 2] = sz;

      livePositions[i3] = sx;
      livePositions[i3 + 1] = sy;
      livePositions[i3 + 2] = sz;

      const t = textTargets[i];
      targetPositions[i3] = t.x;
      targetPositions[i3 + 1] = t.y + nameYOffset;
      targetPositions[i3 + 2] = t.z;

      const colorChoice = i % 5 === 0 ? warmLavender : i % 2 === 0 ? goldCore : softGold;
      nameColors[i3] = colorChoice.r;
      nameColors[i3 + 1] = colorChoice.g;
      nameColors[i3 + 2] = colorChoice.b;

      twinklePhases[i] = Math.random() * Math.PI * 2;
    }

    const nameGeo = new THREE.BufferGeometry();
    const namePosAttr = new THREE.BufferAttribute(livePositions, 3);
    nameGeo.setAttribute('position', namePosAttr);
    nameGeo.setAttribute('color', new THREE.BufferAttribute(nameColors, 3));

    const nameMat = new THREE.PointsMaterial({
      size: aspect < 0.85 ? 0.25 : 0.31,
      map: spriteTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const namePoints = new THREE.Points(nameGeo, nameMat);
    scene.add(namePoints);

    // 5. Semantic DOM Overlay: positioned cleanly at the bottom so the 3D star name owns center stage
    const wrapper = document.createElement('section');
    wrapper.className =
      'w-full h-full flex flex-col items-center justify-end px-5 pb-20 sm:pb-24 pt-16 pointer-events-none';
    wrapper.setAttribute('aria-label', 'Enter the Universe');

    // Screen-reader / DOM accessible representation of the 3D star-text
    const srHeading = document.createElement('h1');
    srHeading.className = 'sr-only';
    srHeading.textContent = friendName;
    wrapper.appendChild(srHeading);

    // Brief warp caption tucked cleanly above bottom progress dots (leaves tunnel vortex unobstructed)
    const warpCaption = document.createElement('p');
    warpCaption.className =
      'font-display text-sm sm:text-base tracking-wide text-[#e2d9ff]/90 mb-3 text-center';
    warpCaption.textContent = 'Entering your universe...';
    wrapper.appendChild(warpCaption);

    // Subtitle & Continue reveal panel (hidden until stars settle into friendName)
    const revealCard = document.createElement('div');
    revealCard.className =
      'glass-card pointer-events-auto w-full max-w-[350px] sm:max-w-[440px] rounded-3xl px-6 py-5 sm:px-8 sm:py-6 text-center flex flex-col items-center gap-3.5 opacity-0 translate-y-6 pointer-events-none';

    const subtitle = document.createElement('p');
    subtitle.className =
      'font-display text-lg sm:text-xl font-medium text-[#f8f6f0] leading-snug [text-wrap:balance]';
    subtitle.textContent = formatBirthdaySubtitle(birthdayDate);

    const microNote = document.createElement('p');
    microNote.className = 'text-xs sm:text-sm text-[#c4b5fd]/90';
    microNote.textContent = `Every star in this cluster is cheering for ${friendName}.`;

    continueBtn = document.createElement('button');
    continueBtn.type = 'button';
    continueBtn.className =
      'gold-cta mt-1 min-h-[48px] px-8 py-2.5 rounded-full font-display font-semibold text-base whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f4c97a]';
    continueBtn.textContent = 'Continue';

    revealCard.append(subtitle, microNote, continueBtn);
    wrapper.appendChild(revealCard);
    ctx.overlayHost.appendChild(wrapper);

    // 6. GSAP Timeline orchestrating Warp Speed -> Star Settling -> Subtitle Reveal
    const animState = {
      warpSpeed: 58,
      streakOpacity: 0.62,
      morph: 0,
      fov: 62,
    };

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    ctx.setPhase('warp');

    sequenceTl = gsap.timeline();

    if (prefersReduced) {
      animState.warpSpeed = 1.6;
      animState.streakOpacity = 0;
      animState.morph = 1;
      animState.fov = settledFov;
      warpCaption.style.display = 'none';
      revealCard.classList.remove('pointer-events-none');
      gsap.set(revealCard, { opacity: 1, y: 0 });
      ctx.setPhase('settled');
    } else {
      sequenceTl
        // Peak hyperdrive acceleration
        .to(animState, {
          warpSpeed: 92,
          fov: 84,
          duration: 1.25,
          ease: 'power2.in',
        })
        // Decelerate tunnel & pull camera FOV back to calm wide shot
        .to(
          animState,
          {
            warpSpeed: 1.8,
            streakOpacity: 0,
            fov: settledFov,
            duration: 2.0,
            ease: 'power3.out',
          },
          '+=0.35'
        )
        // Fade out "Entering your universe..." caption as stars converge
        .to(
          warpCaption,
          {
            opacity: 0,
            y: -10,
            duration: 0.45,
            ease: 'power2.in',
            onComplete: () => {
              warpCaption.style.display = 'none';
            },
          },
          '-=1.65'
        )
        // Smoothly morph constellation stars into `friendName`
        .to(
          animState,
          {
            morph: 1,
            duration: 2.25,
            ease: 'power3.inOut',
          },
          '-=1.85'
        )
        // Reveal subtitle & Continue button
        .call(() => {
          ctx.setPhase('settled');
          revealCard.classList.remove('pointer-events-none');
        })
        .to(revealCard, {
          opacity: 1,
          y: 0,
          duration: 0.7,
          ease: 'power3.out',
        });
    }

    // 7. Continuous Three.js Render Loop (software-WebGL paced via afterDraw)
    const tunnelPosAttr = tunnelGeo.attributes.position as ThreeTypes.BufferAttribute;
    const streakPosAttr = streakGeo.attributes.position as ThreeTypes.BufferAttribute;

    loop = createLoopController(
      managed.renderer,
      (delta, elapsed) => {
        if (!scene || !managed) return;

        // Sync camera FOV dynamically during warp kick
        if (Math.abs(camera.fov - animState.fov) > 0.05) {
          camera.fov = animState.fov;
          camera.updateProjectionMatrix();
        }

        // Advance warp-speed tunnel stars along +Z
        const speedZ = animState.warpSpeed * delta;
        for (let i = 0; i < tunnelCount; i++) {
          const zIdx = i * 3 + 2;
          let z = tunnelPositions[zIdx] + speedZ;
          if (z > 20) {
            z = -120 + (z - 20);
          }
          tunnelPositions[zIdx] = z;
        }
        tunnelPosAttr.needsUpdate = true;
        tunnelPoints.rotation.z += delta * (0.04 + animState.warpSpeed * 0.0022);

        // Update radial warp streaks
        streakMat.opacity = animState.streakOpacity;
        if (animState.streakOpacity > 0.01) {
          warpStreaks.visible = true;
          const streakLength = Math.max(0.8, animState.warpSpeed * 0.14);
          for (let i = 0; i < streakCount; i++) {
            const s3 = i * 3;
            let sz = streakSeeds[s3 + 2] + speedZ * 1.4;
            if (sz > 18) sz = -110;
            streakSeeds[s3 + 2] = sz;

            const p6 = i * 6;
            streakPositions[p6] = streakSeeds[s3];
            streakPositions[p6 + 1] = streakSeeds[s3 + 1];
            streakPositions[p6 + 2] = sz;
            streakPositions[p6 + 3] = streakSeeds[s3];
            streakPositions[p6 + 4] = streakSeeds[s3 + 1];
            streakPositions[p6 + 5] = sz - streakLength;
          }
          streakPosAttr.needsUpdate = true;
        } else {
          warpStreaks.visible = false;
        }

        // Interpolate constellation stars into `friendName` + gentle settled breathing shimmer
        const m = animState.morph;
        const swirl = (1 - m) * 2.2;
        const settledFloat = m * 0.032;

        for (let i = 0; i < nameCount; i++) {
          const i3 = i * 3;
          const sx = startPositions[i3];
          const sy = startPositions[i3 + 1];
          const sz = startPositions[i3 + 2];

          const tx = targetPositions[i3];
          const ty = targetPositions[i3 + 1];
          const tz = targetPositions[i3 + 2];

          // Gentle orbital swirl during approach
          const cosA = Math.cos(swirl);
          const sinA = Math.sin(swirl);
          const rotSx = sx * cosA - sy * sinA;
          const rotSy = sx * sinA + sy * cosA;

          const phase = twinklePhases[i];
          const waveY = Math.sin(elapsed * 1.8 + phase) * settledFloat;
          const waveZ = Math.cos(elapsed * 1.4 + phase) * settledFloat * 1.5;

          livePositions[i3] = rotSx + (tx - rotSx) * m;
          livePositions[i3 + 1] = rotSy + (ty - rotSy) * m + waveY;
          livePositions[i3 + 2] = sz + (tz - sz) * m + waveZ;
        }
        namePosAttr.needsUpdate = true;

        // Subtle serene parallax drift once settled
        camera.position.x = Math.sin(elapsed * 0.35) * 0.38 * m;
        camera.position.y = Math.cos(elapsed * 0.28) * 0.22 * m;
        camera.lookAt(0, nameYOffset * 0.35 * m, 0);

        managed.renderer.render(scene, camera);
      },
      managed.isSoftwareGl
    );
    loop.start();

    onContinueClick = () => {
      if (continueBtn) continueBtn.disabled = true;
      ctx.nextChapter();
    };
    continueBtn.addEventListener('click', onContinueClick);
  };

  const destroy = () => {
    if (continueBtn && onContinueClick) {
      continueBtn.removeEventListener('click', onContinueClick);
    }
    if (sequenceTl) {
      sequenceTl.kill();
      sequenceTl = null;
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
    continueBtn = null;
    onContinueClick = null;
  };

  return { init, destroy };
}
