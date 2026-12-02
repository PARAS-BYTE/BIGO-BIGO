import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';
import { formatBirthdaySubtitle, getParticleBudget } from '../engine/chapterLogic';
import { createDaySky, createSunsetSky } from '../engine/daySky';
import {
  createAsteroidField,
  createDeepSpaceStars,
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
  let skyTextures: ThreeTypes.Texture[] = [];
  let sequenceTl: ReturnType<typeof ctx.libs.gsap.timeline> | null = null;
  let continueBtn: HTMLButtonElement | null = null;
  let onContinueClick: (() => void) | null = null;
  let asteroidButton: HTMLButtonElement | null = null;
  let onAsteroidClick: (() => void) | null = null;
  let memoryTl: ReturnType<typeof ctx.libs.gsap.timeline> | null = null;

  const init = () => {
    const { THREE, gsap } = ctx.libs;
    const { friendName, birthdayDate } = ctx.config;

    // 1. Setup renderer, scene, and perspective camera
    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x211923);
    scene.fog = new THREE.FogExp2(0x190f13, 0.011);

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);

    const camera = new THREE.PerspectiveCamera(62, aspect, 0.1, 220);
    camera.position.set(0, 0, 16);
    managed.resize(camera);

    const daySky = createDaySky(THREE);
    skyTextures = daySky.textures;
    scene.add(daySky.group);
    daySky.setBackdropVisible(false);
    const sunsetSky = createSunsetSky(THREE);
    sunsetSky.mesh.renderOrder = -1000;
    scene.add(sunsetSky.mesh);
    const skyResolution = new THREE.Vector2();

    const budget = getParticleBudget(width);
    spriteTexture = createStarSpriteTexture(THREE);

    // 2. Warp-speed background tunnel stars (cylindrical shell around flight axis)
    const tunnelCount = budget.universeTunnelStars;
    const tunnelPositions = new Float32Array(tunnelCount * 3);
    const tunnelColors = new Float32Array(tunnelCount * 3);

    const tunnelPalette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#f9dfb1'),
      new THREE.Color('#ffb86c'),
      new THREE.Color('#f0bd78'),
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

    const distantStars = createDeepSpaceStars(
      THREE, width < 640 ? 180 : 280,
      { x: 54, y: 38, z: 10 }, spriteTexture, 0.2
    );
    distantStars.position.z = -34;
    scene.add(distantStars);

    const farDust = createDeepSpaceStars(
      THREE, width < 640 ? 240 : 460,
      { x: aspect < 0.85 ? 34 : 74, y: 48, z: 8 }, spriteTexture, 0.12
    );
    farDust.position.z = -51;
    scene.add(farDust);

    const closeStars = createDeepSpaceStars(
      THREE, width < 640 ? 34 : 64,
      { x: aspect < 0.85 ? 18 : 52, y: 31, z: 7 }, spriteTexture, 0.18
    );
    closeStars.position.z = -18;
    scene.add(closeStars);

    const asteroids = createAsteroidField(THREE, aspect);
    scene.add(asteroids);
    scene.add(new THREE.AmbientLight(0xf0c6a0, 0.65));
    const rockLight = new THREE.DirectionalLight(0xffdda7, 1.1);
    rockLight.position.set(-4, 8, 7);
    scene.add(rockLight);

    // Small distant rocks drift around the edges, always behind the star name.
    const orbitRockGeometry = new THREE.IcosahedronGeometry(1, 1);
    const orbitRockMaterial = new THREE.MeshStandardMaterial({
      color: 0x806761, roughness: 1, flatShading: true, transparent: true, opacity: 0.52,
    });
    const orbitRocks: Array<{ mesh: ThreeTypes.Mesh; angle: number; speed: number; xRadius: number; yRadius: number }> = [];
    for (let i = 0; i < (width < 640 ? 11 : 17); i++) {
      const mesh = new THREE.Mesh(orbitRockGeometry, orbitRockMaterial);
      const size = 0.22 + ((i * 7) % 9) * 0.055;
      mesh.scale.set(size, size * (0.75 + (i % 3) * 0.12), size * 0.85);
      mesh.position.z = -22 - (i % 4) * 2;
      scene.add(mesh);
      orbitRocks.push({
        mesh,
        angle: (i / (width < 640 ? 11 : 17)) * Math.PI * 2 + i * 0.17,
        speed: 0.018 + (i % 4) * 0.006,
        xRadius: aspect < 0.85 ? 9.5 + (i % 3) : 24 + (i % 4) * 2,
        yRadius: 11 + (i % 4) * 1.4,
      });
    }

    const meteorMaterial = new THREE.LineBasicMaterial({
      color: 0xffd8ac, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const meteor = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(-2.3, 0.8, 0),
      ]),
      meteorMaterial
    );
    meteor.position.z = -20;
    scene.add(meteor);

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
      color: 0xffe8b8,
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
    const softGold = new THREE.Color('#f0bd78');
    const warmLavender = new THREE.Color('#f7d7af');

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

    // 5. Unboxed caption below the star name.
    const wrapper = document.createElement('section');
    wrapper.className =
      'w-full h-full flex flex-col items-center justify-end px-5 pb-8 sm:pb-12 pt-10 pointer-events-none';
    wrapper.setAttribute('aria-label', 'Enter the Universe');

    // Screen-reader / DOM accessible representation of the 3D star-text
    const srHeading = document.createElement('h1');
    srHeading.className = 'sr-only';
    srHeading.textContent = friendName;
    wrapper.appendChild(srHeading);

    const revealContent = document.createElement('div');
    revealContent.className = 'universe-reveal pointer-events-auto opacity-0 pointer-events-none';

    const subtitle = document.createElement('p');
    subtitle.className = 'universe-subtitle';
    subtitle.textContent = formatBirthdaySubtitle(birthdayDate);

    continueBtn = document.createElement('button');
    continueBtn.type = 'button';
    continueBtn.className = 'cake-photo-guide fixed right-3 sm:right-8 z-20 pointer-events-auto flex items-center gap-2 rounded-2xl border border-[#f0bd78]/65 bg-[#271820]/90 p-2 pr-3 text-left shadow-[0_12px_35px_rgba(0,0,0,0.45)] backdrop-blur-md cursor-pointer opacity-0 pointer-events-none hover:border-[#ffe0aa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0bd78]';
    continueBtn.setAttribute('aria-label', 'Continue to the cake');
    const guidePhoto = document.createElement('img');
    guidePhoto.src = '/people/tammana.PNG';
    guidePhoto.alt = '';
    guidePhoto.className = 'h-12 w-12 shrink-0 rounded-xl border border-[#f0bd78]/70 object-cover';
    const guideText = document.createElement('span');
    guideText.className = 'font-display text-xs leading-snug text-[#fff2de]';
    guideText.textContent = 'Keep going';
    continueBtn.append(guidePhoto, guideText);

    revealContent.append(subtitle);
    wrapper.appendChild(revealContent);
    wrapper.appendChild(continueBtn);

    asteroidButton = document.createElement('button');
    asteroidButton.type = 'button';
    asteroidButton.className = 'asteroid-memory-trigger opacity-0 pointer-events-none';
    asteroidButton.setAttribute('aria-label', 'Reveal a small memory');
    wrapper.appendChild(asteroidButton);

    const memoryNote = document.createElement('p');
    memoryNote.className = 'asteroid-memory-note';
    memoryNote.setAttribute('aria-live', 'polite');
    memoryNote.textContent = ctx.config.reasons[0] || `You make every day brighter, ${friendName}.`;
    wrapper.appendChild(memoryNote);
    onAsteroidClick = () => {
      if (!memoryNote) return;
      memoryTl?.kill();
      memoryTl = gsap.timeline()
        .fromTo(memoryNote, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' })
        .to(memoryNote, { opacity: 0, y: -6, duration: 0.5, delay: 3.2, ease: 'power2.in' });
    };
    asteroidButton.addEventListener('click', onAsteroidClick);
    ctx.overlayHost.appendChild(wrapper);

    // 6. GSAP Timeline orchestrating Warp Speed -> Star Settling -> Subtitle Reveal
    const animState = {
      warpSpeed: 68,
      streakOpacity: 0.72,
      morph: 0,
      fov: 64,
      transition: 0,
      roll: 0,
      depth: 16,
    };

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    ctx.setPhase('warp');

    sequenceTl = gsap.timeline();

    if (prefersReduced) {
      animState.warpSpeed = 1.6;
      animState.streakOpacity = 0;
      animState.morph = 1;
      animState.fov = settledFov;
      animState.transition = 1;
      animState.depth = 16;
      revealContent.classList.remove('pointer-events-none');
      continueBtn.classList.remove('pointer-events-none');
      asteroidButton.classList.remove('pointer-events-none');
      gsap.set(asteroidButton, { opacity: 1 });
      gsap.set(revealContent, { opacity: 1, y: 0 });
      gsap.set(continueBtn, { opacity: 1 });
      ctx.setPhase('settled');
    } else {
      sequenceTl
        .to(animState, { transition: 1, duration: 5.4, ease: 'sine.inOut' }, 0)
        // Peak hyperdrive acceleration with subtle barrel roll
        .to(animState, {
          warpSpeed: 118,
          fov: 88,
          roll: 0.14,
          depth: 9.5,
          duration: 1.25,
          ease: 'power2.in',
        }, 0)
        // Decelerate tunnel & pull camera FOV back to calm wide shot
        .to(
          animState,
          {
            warpSpeed: 1.8,
            streakOpacity: 0,
            fov: settledFov,
            roll: 0,
            depth: 14,
            duration: 2.8,
            ease: 'power3.out',
          },
          1.55
        )
        // Smoothly morph constellation stars into `friendName`
        .to(
          animState,
          {
            morph: 1,
            duration: 2.25,
            ease: 'power3.inOut',
          },
          3.15
        )
        // A short pullback after the rush gives the flight a clear arrival.
        .to(animState, {
          warpSpeed: -27,
          streakOpacity: 0.28,
          fov: 65,
          roll: -0.065,
          duration: 0.34,
          ease: 'power2.in',
        }, 4.34)
        .to(animState, {
          warpSpeed: 0,
          streakOpacity: 0,
          fov: settledFov,
          roll: 0,
          depth: 16,
          duration: 0.72,
          ease: 'power3.out',
        }, 4.68)
        // Reveal subtitle & Continue button
        .call(() => {
          ctx.setPhase('settled');
          revealContent.classList.remove('pointer-events-none');
          continueBtn?.classList.remove('pointer-events-none');
          asteroidButton?.classList.remove('pointer-events-none');
        })
        .to(revealContent, {
          opacity: 1,
          y: 0,
          duration: 0.7,
          ease: 'power3.out',
        })
        .to(asteroidButton, { opacity: 1, duration: 0.45 }, '-=0.35')
        .to(continueBtn, { opacity: 1, duration: 0.45 }, '<');
    }

    // 7. Continuous Three.js Render Loop (software-WebGL paced via afterDraw)
    const tunnelPosAttr = tunnelGeo.attributes.position as ThreeTypes.BufferAttribute;
    const streakPosAttr = streakGeo.attributes.position as ThreeTypes.BufferAttribute;

    loop = createLoopController(
      managed.renderer,
      (delta, elapsed) => {
        if (!scene || !managed) return;

        daySky.setTransition(animState.transition);
        daySky.update(elapsed);
        sunsetSky.material.uniforms.uProgress.value = animState.transition;
        sunsetSky.material.uniforms.uTime.value = elapsed;
        managed.renderer.getDrawingBufferSize(skyResolution);
        sunsetSky.material.uniforms.uResolution.value.copy(skyResolution);
        const starReveal = THREE.MathUtils.smoothstep(animState.transition, 0.26, 0.97);
        tunnelMat.opacity = 0.73 * starReveal;
        nameMat.opacity = 0.96 * starReveal;
        const distantMaterial = distantStars.material as ThreeTypes.PointsMaterial;
        distantMaterial.opacity = 0.78 * starReveal;
        distantStars.position.y = -9 * (1 - starReveal);
        (farDust.material as ThreeTypes.PointsMaterial).opacity = starReveal * (0.58 + Math.sin(elapsed * 0.8) * 0.055);
        (closeStars.material as ThreeTypes.PointsMaterial).opacity = starReveal * (0.6 + Math.sin(elapsed * 1.3 + 1.4) * 0.06);
        farDust.position.y = -5 * (1 - starReveal);
        closeStars.position.y = -7 * (1 - starReveal);
        asteroids.children.forEach((rock, i) => {
          const material = (rock as ThreeTypes.Mesh).material as ThreeTypes.MeshStandardMaterial;
          material.opacity = (i % 2 ? 0.42 : 0.54) * starReveal;
        });
        rockLight.intensity = 1.1 * starReveal;
        orbitRockMaterial.opacity = 0.38 * starReveal;
        orbitRocks.forEach((rock, i) => {
          const angle = rock.angle + (prefersReduced ? 0 : elapsed * rock.speed);
          rock.mesh.position.x = Math.cos(angle) * rock.xRadius;
          rock.mesh.position.y = Math.sin(angle) * rock.yRadius;
          if (!prefersReduced) {
            rock.mesh.rotation.x += delta * (0.024 + i * 0.002);
            rock.mesh.rotation.y += delta * (0.035 + i * 0.001);
          }
        });
        const meteorPhase = (elapsed + 1.7) % 9.5;
        meteor.visible = !prefersReduced && starReveal > 0.65 && meteorPhase < 1.15;
        if (meteor.visible) {
          const travel = meteorPhase / 1.15;
          meteor.position.x = (aspect < 0.85 ? -7 : -18) + travel * (aspect < 0.85 ? 17 : 39);
          meteor.position.y = 8 - travel * 6;
          meteorMaterial.opacity = starReveal * Math.sin(travel * Math.PI) * 0.43;
        }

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
          } else if (z < -120) {
            z = 20 - (-120 - z);
          }
          tunnelPositions[zIdx] = z;
        }
        tunnelPosAttr.needsUpdate = true;
        tunnelPoints.rotation.z += delta * (0.04 + animState.warpSpeed * 0.0022);

        // Update radial warp streaks
        streakMat.opacity = animState.streakOpacity * starReveal;
        if (animState.streakOpacity > 0.01) {
          warpStreaks.visible = true;
          const streakLength = Math.max(0.8, Math.abs(animState.warpSpeed) * 0.14);
          for (let i = 0; i < streakCount; i++) {
            const s3 = i * 3;
            let sz = streakSeeds[s3 + 2] + speedZ * 1.4;
            if (sz > 18) sz = -110;
            else if (sz < -110) sz = 18;
            streakSeeds[s3 + 2] = sz;

            const p6 = i * 6;
            streakPositions[p6] = streakSeeds[s3];
            streakPositions[p6 + 1] = streakSeeds[s3 + 1];
            streakPositions[p6 + 2] = sz;
            streakPositions[p6 + 3] = streakSeeds[s3];
            streakPositions[p6 + 4] = streakSeeds[s3 + 1];
            streakPositions[p6 + 5] = sz - Math.sign(animState.warpSpeed || 1) * streakLength;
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

        if (!prefersReduced) {
          distantStars.rotation.y += delta * 0.004;
          farDust.rotation.z -= delta * 0.003;
          closeStars.rotation.y -= delta * 0.007;
          asteroids.children.forEach((rock, i) => {
            rock.rotation.y += delta * (0.03 + i * 0.004);
            rock.position.y = rock.userData.baseY + Math.sin(elapsed * 0.18 + rock.userData.phase) * 0.1;
          });
        }

        // Subtle serene parallax drift once settled
        camera.position.x = Math.sin(elapsed * 0.35) * 0.38 * m;
        camera.position.y = Math.cos(elapsed * 0.28) * 0.22 * m;
        camera.position.z = animState.depth;
        camera.lookAt(0, nameYOffset * 0.35 * m, 0);
        camera.rotation.z += animState.roll;

        if (asteroidButton) {
          camera.updateMatrixWorld();
          const projected = asteroids.children[0].getWorldPosition(new THREE.Vector3()).project(camera);
          asteroidButton.style.left = `${(projected.x * 0.5 + 0.5) * ctx.overlayHost.clientWidth}px`;
          asteroidButton.style.top = `${(-projected.y * 0.5 + 0.5) * ctx.overlayHost.clientHeight}px`;
        }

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
    if (asteroidButton && onAsteroidClick) asteroidButton.removeEventListener('click', onAsteroidClick);
    memoryTl?.kill();
    memoryTl = null;
    asteroidButton = null;
    onAsteroidClick = null;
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
      disposeThreeScene(scene, managed.renderer, spriteTexture ? [spriteTexture, ...skyTextures] : skyTextures);
    }
    spriteTexture = null;
    skyTextures = [];
    scene = null;
    managed = null;
    continueBtn = null;
    onContinueClick = null;
  };

  return { init, destroy };
}
