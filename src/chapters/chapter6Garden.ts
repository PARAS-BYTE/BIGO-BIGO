import type * as ThreeTypes from 'three';
import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';
import { getBirthdayWish } from '../engine/cakeLogic';
import {
  advanceMoonTapCount,
  gardenGroundHeight,
  getGardenFlowerPositions,
  resolveDisplayWish,
  shouldRevealFinalButton,
  type GardenFlowerPlacement,
} from '../engine/gardenLogic';
import {
  createDeepSpaceStars,
  createLoopController,
  createManagedRenderer,
  createStarSpriteTexture,
  disposeThreeScene,
  type LoopController,
  type ManagedRenderer,
} from '../engine/threeUtils';
import type { ThreeModule } from '../lib/cdnLibs';

function createNightSkyTexture(THREE: ThreeModule): ThreeTypes.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#040717'); // deep zenith navy
  grad.addColorStop(0.28, '#0c1030'); // midnight indigo
  grad.addColorStop(0.5, '#1d184b'); // soft twilight violet
  grad.addColorStop(0.64, '#2a225c'); // misty horizon violet
  grad.addColorStop(0.78, '#131636'); // ground fog blend
  grad.addColorStop(1.0, '#080b1d');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMoonTexture(THREE: ThreeModule): ThreeTypes.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size * 0.42, size * 0.38, size * 0.08, size / 2, size / 2, size * 0.55);
  grad.addColorStop(0, '#fffdf4');
  grad.addColorStop(0.55, '#f7e9c4');
  grad.addColorStop(1, '#d8c59d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft painterly lunar craters
  const craters = [
    { x: 0.32, y: 0.34, r: 0.11, a: 0.12 },
    { x: 0.62, y: 0.28, r: 0.08, a: 0.1 },
    { x: 0.54, y: 0.58, r: 0.13, a: 0.11 },
    { x: 0.28, y: 0.66, r: 0.07, a: 0.09 },
    { x: 0.72, y: 0.52, r: 0.06, a: 0.08 },
    { x: 0.44, y: 0.44, r: 0.05, a: 0.08 },
  ];
  for (const c of craters) {
    ctx.beginPath();
    ctx.arc(c.x * size, c.y * size, c.r * size, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(145, 130, 108, ${c.a})`;
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftGlowTexture(THREE: ThreeModule, innerRgba: string, midRgba: string): ThreeTypes.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.38, midRgba);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface FlowerNode {
  index: number;
  placement: GardenFlowerPlacement;
  root: ThreeTypes.Group;
  stem: ThreeTypes.Mesh;
  leaves: ThreeTypes.Mesh[];
  bloomHead: ThreeTypes.Group;
  petalPivots: ThreeTypes.Group[];
  coreMesh: ThreeTypes.Mesh;
  glowSprite: ThreeTypes.Sprite;
  hotspotBtn: HTMLButtonElement;
  bloomed: boolean;
  opened: boolean;
  swayOffset: number;
}

interface FireflySeed {
  baseX: number;
  baseY: number;
  baseZ: number;
  ampX: number;
  ampY: number;
  ampZ: number;
  speed: number;
  phase: number;
}

interface GrassBladeSeed {
  x: number;
  y: number;
  z: number;
  scaleY: number;
  rotY: number;
  leanX: number;
  phase: number;
}

/**
 * Chapter 6 — GARDEN OF HAPPINESS
 * - Displays her typed wish (or warm default wish) in a glass card, then transforms it
 *   into a glowing 3D lantern that floats up into the starry night sky.
 * - Camera transitions into a magical night garden: gradient sky with stars, soft glowing moon,
 *   rolling hills, swaying instanced grass, fireflies, and floating pollen.
 * - 7 flowers bloom one by one with GSAP (stem grows, petals unfurl, glow radiates) — one per
 *   entry in CONFIG.reasons. Each flower is tappable to reveal its reason card.
 * - Easter egg: tapping the moon 5 times reveals CONFIG.secretMessage.
 * - After opening at least 4 flowers (or 25 seconds), shows the "One last thing" button.
 */
export function createChapter6Garden(ctx: ChapterContext): ChapterInstance {
  let managed: ManagedRenderer | null = null;
  let scene: ThreeTypes.Scene | null = null;
  let loop: LoopController | null = null;
  let extraTextures: ThreeTypes.Texture[] = [];
  let activeTimelines: Array<{ kill: () => void }> = [];
  let activeTimers: number[] = [];
  let cleanupListeners: Array<() => void> = [];
  let sfxCtx: AudioContext | null = null;
  let destroyed = false;

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    activeTimers.push(id);
    return id;
  };

  const playChime = (freq: number, duration = 0.45, gainPeak = 0.065) => {
    if (ctx.audio.getState().muted) return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!sfxCtx) sfxCtx = new AudioCtor();
      if (sfxCtx.state === 'suspended') {
        sfxCtx.resume().catch(() => {});
      }
      const now = sfxCtx.currentTime;
      const osc = sfxCtx.createOscillator();
      const harmonic = sfxCtx.createOscillator();
      const gain = sfxCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(freq * 1.5, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      harmonic.connect(gain);
      gain.connect(sfxCtx.destination);

      osc.start(now);
      harmonic.start(now);
      osc.stop(now + duration + 0.04);
      harmonic.stop(now + duration + 0.04);
    } catch {
      // Ignore audio errors on restricted devices
    }
  };

  const init = () => {
    const { THREE, gsap } = ctx.libs;
    const { reasons, secretMessage, friendName } = ctx.config;
    const displayWish = resolveDisplayWish(getBirthdayWish());

    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x131334, 0.022);

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);
    const isPortrait = aspect < 0.85;

    const camera = new THREE.PerspectiveCamera(48, aspect, 0.1, 140);
    // Act 1 looks gently up into the starry sky for the lantern release
    const camState = {
      x: 0,
      y: isPortrait ? 2.4 : 2.1,
      z: isPortrait ? 8.8 : 7.6,
      lookX: 0,
      lookY: 3.1,
      lookZ: -3.5,
    };
    camera.position.set(camState.x, camState.y, camState.z);
    camera.lookAt(camState.lookX, camState.lookY, camState.lookZ);
    managed.resize(camera);

    // 1. Magical Night Garden Lighting Rig
    const hemi = new THREE.HemisphereLight(0xa5b4fc, 0x162426, 0.95);
    scene.add(hemi);

    const moonDirLight = new THREE.DirectionalLight(0xdce4ff, 0.92);
    moonDirLight.position.set(-5, 9, -6);
    scene.add(moonDirLight);

    const warmFillLight = new THREE.DirectionalLight(0xffdca8, 0.42);
    warmFillLight.position.set(4.5, 5.5, 6.0);
    scene.add(warmFillLight);

    // 2. Textures
    const skyTex = createNightSkyTexture(THREE);
    const moonTex = createMoonTexture(THREE);
    const starTex = createStarSpriteTexture(THREE);
    const fireflyTex = createSoftGlowTexture(
      THREE,
      'rgba(255, 250, 200, 1)',
      'rgba(244, 212, 110, 0.45)'
    );
    const pollenTex = createSoftGlowTexture(
      THREE,
      'rgba(240, 232, 255, 0.92)',
      'rgba(196, 181, 253, 0.25)'
    );
    const flowerGlowTex = createSoftGlowTexture(
      THREE,
      'rgba(255, 255, 255, 0.95)',
      'rgba(255, 238, 195, 0.38)'
    );
    const moonHaloTex = createSoftGlowTexture(
      THREE,
      'rgba(255, 248, 224, 0.62)',
      'rgba(196, 181, 253, 0.2)'
    );
    extraTextures = [skyTex, moonTex, starTex, fireflyTex, pollenTex, flowerGlowTex, moonHaloTex];

    // 3. Gradient Night Sky Dome
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(52, 24, 16),
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    scene.add(skyDome);

    // 4. Twinkling Night Sky Stars (positioned cleanly in the upper hemisphere)
    const starCount = isPortrait ? 190 : 300;
    const stars = createDeepSpaceStars(THREE, starCount, { x: 48, y: 18, z: 22 }, starTex, 0.26);
    stars.position.set(0, 10.5, -16);
    scene.add(stars);

    // 5. Soft Glowing Moon (Easter Egg: tap 5 times)
    const moonGroup = new THREE.Group();
    const moonPos = {
      x: isPortrait ? -1.45 : -3.55,
      y: isPortrait ? 4.35 : 4.15,
      z: -10.0,
    };
    moonGroup.position.set(moonPos.x, moonPos.y, moonPos.z);

    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(isPortrait ? 0.78 : 0.94, 28, 24),
      new THREE.MeshStandardMaterial({
        map: moonTex,
        emissive: 0xffeec2,
        emissiveIntensity: 0.62,
        roughness: 0.75,
        metalness: 0.02,
        fog: false,
      })
    );
    moonMesh.userData = { interactType: 'moon' };
    moonGroup.add(moonMesh);

    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: moonHaloTex,
        color: 0xfff0cc,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const baseMoonHaloScale = isPortrait ? 4.2 : 5.0;
    moonHalo.scale.set(baseMoonHaloScale, baseMoonHaloScale, 1);
    moonGroup.add(moonHalo);
    scene.add(moonGroup);

    // 6. Rolling Hills Terrain (shared height field with grass and flowers)
    const hillGeo = new THREE.PlaneGeometry(44, 34, 48, 36);
    hillGeo.rotateX(-Math.PI / 2);
    const hillPos = hillGeo.attributes.position as ThreeTypes.BufferAttribute;
    const hillColors = new Float32Array(hillPos.count * 3);
    const colNear = new THREE.Color('#193836');
    const colMid = new THREE.Color('#152942');
    const colFar = new THREE.Color('#1c1b44');
    const tempCol = new THREE.Color();

    for (let i = 0; i < hillPos.count; i++) {
      const vx = hillPos.getX(i);
      const vz = hillPos.getZ(i);
      const vy = gardenGroundHeight(vx, vz);
      hillPos.setY(i, vy);

      // Blend emerald-sage near camera to misty twilight indigo in the distant hills
      const depthT = Math.max(0, Math.min(1, (4.5 - vz) / 18));
      if (depthT < 0.5) {
        tempCol.copy(colNear).lerp(colMid, depthT * 2);
      } else {
        tempCol.copy(colMid).lerp(colFar, (depthT - 0.5) * 2);
      }
      // Subtle crest moonlight tint
      const crestBoost = Math.max(0, (vy + 0.5) * 0.08);
      hillColors[i * 3] = Math.min(1, tempCol.r + crestBoost * 0.45);
      hillColors[i * 3 + 1] = Math.min(1, tempCol.g + crestBoost * 0.55);
      hillColors[i * 3 + 2] = Math.min(1, tempCol.b + crestBoost * 0.7);
    }
    hillGeo.setAttribute('color', new THREE.BufferAttribute(hillColors, 3));
    hillGeo.computeVertexNormals();

    const hillMesh = new THREE.Mesh(
      hillGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    scene.add(hillMesh);

    // 7. Swaying Grass (single draw call via InstancedMesh)
    const placements = getGardenFlowerPositions(reasons.length, isPortrait);
    const grassCount = isPortrait ? 220 : 320;
    const bladeGeo = new THREE.ConeGeometry(0.036, 0.46, 3);
    bladeGeo.translate(0, 0.23, 0);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x2a6955,
      emissive: 0x0b2421,
      emissiveIntensity: 0.35,
      roughness: 0.8,
      metalness: 0.04,
    });
    const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
    grassMesh.frustumCulled = false;

    const grassSeeds: GrassBladeSeed[] = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < grassCount; i++) {
      let gx = (Math.random() - 0.5) * (isPortrait ? 12.5 : 19.0);
      let gz = -7.2 + Math.random() * 11.4;
      // Keep tiny clearings right around flower stems so flowers stand out cleanly
      for (const p of placements) {
        const dx = gx - p.x;
        const dz = gz - p.z;
        if (dx * dx + dz * dz < 0.22) {
          gx += dx >= 0 ? 0.35 : -0.35;
          gz += dz >= 0 ? 0.35 : -0.35;
        }
      }
      const gy = gardenGroundHeight(gx, gz) - 0.03;
      const seed: GrassBladeSeed = {
        x: gx,
        y: gy,
        z: gz,
        scaleY: 0.72 + Math.random() * 0.85,
        rotY: Math.random() * Math.PI * 2,
        leanX: (Math.random() - 0.5) * 0.24,
        phase: Math.random() * Math.PI * 2,
      };
      grassSeeds.push(seed);
      dummy.position.set(seed.x, seed.y, seed.z);
      dummy.rotation.set(seed.leanX, seed.rotY, 0);
      dummy.scale.set(1, seed.scaleY, 1);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
    }
    grassMesh.instanceMatrix.needsUpdate = true;
    scene.add(grassMesh);

    // 8. Glowing Fireflies (organic drifting particles)
    const fireflyCount = isPortrait ? 40 : 58;
    const fireflyPositions = new Float32Array(fireflyCount * 3);
    const fireflySeeds: FireflySeed[] = [];
    for (let i = 0; i < fireflyCount; i++) {
      const fx = (Math.random() - 0.5) * (isPortrait ? 8.5 : 14.0);
      const fz = -4.8 + Math.random() * 8.2;
      const fy = gardenGroundHeight(fx, fz) + 0.45 + Math.random() * 2.1;
      fireflySeeds.push({
        baseX: fx,
        baseY: fy,
        baseZ: fz,
        ampX: 0.25 + Math.random() * 0.55,
        ampY: 0.16 + Math.random() * 0.38,
        ampZ: 0.2 + Math.random() * 0.45,
        speed: 0.45 + Math.random() * 0.75,
        phase: Math.random() * Math.PI * 2,
      });
      fireflyPositions[i * 3] = fx;
      fireflyPositions[i * 3 + 1] = fy;
      fireflyPositions[i * 3 + 2] = fz;
    }
    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
    const fireflyMat = new THREE.PointsMaterial({
      size: isPortrait ? 0.26 : 0.24,
      map: fireflyTex,
      color: 0xffe994,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
    scene.add(fireflies);

    // 9. Floating Pollen Motes
    const pollenCount = isPortrait ? 65 : 95;
    const pollenPositions = new Float32Array(pollenCount * 3);
    const pollenDrifts = new Float32Array(pollenCount);
    for (let i = 0; i < pollenCount; i++) {
      pollenPositions[i * 3] = (Math.random() - 0.5) * (isPortrait ? 11 : 17);
      pollenPositions[i * 3 + 1] = -0.2 + Math.random() * 5.2;
      pollenPositions[i * 3 + 2] = -6.0 + Math.random() * 10.0;
      pollenDrifts[i] = 0.14 + Math.random() * 0.22;
    }
    const pollenGeo = new THREE.BufferGeometry();
    pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPositions, 3));
    const pollenMat = new THREE.PointsMaterial({
      size: 0.11,
      map: pollenTex,
      color: 0xe9ddff,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pollen = new THREE.Points(pollenGeo, pollenMat);
    scene.add(pollen);

    // 10. Composite 3D Glowing Wish Lantern (starts hidden until wish card transforms)
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(0, 1.55, 1.2);
    lanternGroup.scale.set(0.01, 0.01, 0.01);
    lanternGroup.visible = false;

    const lanternPaper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.22, 0.62, 18, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xffdf9e,
        emissive: 0xff9f38,
        emissiveIntensity: 1.15,
        roughness: 0.5,
        side: THREE.DoubleSide,
      })
    );
    lanternGroup.add(lanternPaper);

    const lanternTopCap = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 18),
      new THREE.MeshStandardMaterial({
        color: 0xffd185,
        emissive: 0xff942e,
        emissiveIntensity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    lanternTopCap.rotation.x = -Math.PI / 2;
    lanternTopCap.position.y = 0.31;
    lanternGroup.add(lanternTopCap);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a2a19, roughness: 0.82 });
    const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 8, 20), woodMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 0.31;
    lanternGroup.add(topRim);

    const bottomRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 8, 20), woodMat);
    bottomRim.rotation.x = Math.PI / 2;
    bottomRim.position.y = -0.31;
    lanternGroup.add(bottomRim);

    const lanternFlame = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff8d6 })
    );
    lanternFlame.position.y = -0.14;
    lanternGroup.add(lanternFlame);

    const lanternTassel = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0xf4c97a, emissive: 0x7c4a12, emissiveIntensity: 0.4 })
    );
    lanternTassel.rotation.x = Math.PI;
    lanternTassel.position.y = -0.46;
    lanternGroup.add(lanternTassel);

    const lanternAura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: fireflyTex,
        color: 0xffbe66,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    lanternAura.scale.set(2.3, 2.3, 1);
    lanternGroup.add(lanternAura);

    const lanternLight = new THREE.PointLight(0xffb454, 2.6, 12, 1.5);
    lanternGroup.add(lanternLight);
    scene.add(lanternGroup);

    // 11. Build the 7 Blooming Flowers (one per CONFIG.reasons entry)
    const flowerNodes: FlowerNode[] = [];
    const interactiveMeshes: ThreeTypes.Object3D[] = [moonMesh];

    const overlay = document.createElement('section');
    overlay.className = 'relative w-full h-full pointer-events-none overflow-hidden';
    overlay.setAttribute('aria-label', 'Garden of Happiness');
    ctx.overlayHost.appendChild(overlay);

    // Hotspot layer for projected flower buttons & moon easter-egg button
    const hotspotLayer = document.createElement('div');
    hotspotLayer.className = 'absolute inset-0 pointer-events-none z-10';
    overlay.appendChild(hotspotLayer);

    // Subtle header instruction (shown once in garden phase)
    const headerBanner = document.createElement('div');
    headerBanner.className =
      'absolute top-5 left-1/2 -translate-x-1/2 w-full max-w-[250px] sm:max-w-[460px] px-3 text-center pointer-events-none opacity-0 z-10';
    headerBanner.innerHTML = `
      <p class="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#f4c97a]">Garden of Happiness</p>
      <p data-garden-subtitle class="font-display text-xs sm:text-base leading-snug text-[#f8f6f0] mt-0.5 [text-shadow:0_2px_12px_rgba(5,8,22,0.85)]">Tap the glowing blooms to open your reasons</p>
    `;
    overlay.appendChild(headerBanner);

    // Projected Moon Easter-Egg Button (keeps >= 56px circular hitbox right on the moon)
    const moonBtn = document.createElement('button');
    moonBtn.type = 'button';
    moonBtn.setAttribute('aria-label', 'Tap the moon');
    moonBtn.setAttribute('data-testid', 'moon-hotspot');
    moonBtn.className =
      'pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-[66px] h-[66px] sm:w-[82px] sm:h-[82px] rounded-full bg-transparent cursor-pointer opacity-0 transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
    moonBtn.style.display = 'none';
    hotspotLayer.appendChild(moonBtn);

    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x358c6b,
      emissive: 0x103326,
      emissiveIntensity: 0.3,
      roughness: 0.72,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x3da178,
      emissive: 0x123828,
      emissiveIntensity: 0.35,
      roughness: 0.68,
    });

    placements.forEach((p, idx) => {
      const root = new THREE.Group();
      root.position.set(p.x, p.y - 0.03, p.z);

      const stemGeo = new THREE.CylinderGeometry(0.028, 0.044, p.stemHeight, 8);
      stemGeo.translate(0, p.stemHeight / 2, 0);
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.scale.set(1, 0.001, 1);
      stem.userData = { interactType: 'flower', flowerIndex: idx };
      root.add(stem);

      const leaves: ThreeTypes.Mesh[] = [];
      for (let side = -1; side <= 1; side += 2) {
        const leafGeo = new THREE.SphereGeometry(0.14, 10, 8);
        leafGeo.scale(1.65, 0.32, 0.65);
        leafGeo.translate(side * 0.16, 0, 0);
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.set(0, p.stemHeight * (side < 0 ? 0.38 : 0.56), 0);
        leaf.rotation.z = side * 0.42;
        leaf.rotation.y = side * 0.35 + idx * 0.4;
        leaf.scale.set(0.001, 0.001, 0.001);
        root.add(leaf);
        leaves.push(leaf);
      }

      const bloomHead = new THREE.Group();
      bloomHead.position.set(0, p.stemHeight, 0);
      bloomHead.scale.set(0.001, 0.001, 0.001);
      root.add(bloomHead);

      const coreMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 14, 12),
        new THREE.MeshStandardMaterial({
          color: 0xfff5c0,
          emissive: 0xffd570,
          emissiveIntensity: 1.05,
          roughness: 0.35,
        })
      );
      coreMesh.userData = { interactType: 'flower', flowerIndex: idx };
      bloomHead.add(coreMesh);
      interactiveMeshes.push(coreMesh);

      const petalMat = new THREE.MeshStandardMaterial({
        color: p.petalColorHex,
        emissive: p.petalColorHex,
        emissiveIntensity: 0.36,
        roughness: 0.42,
        metalness: 0.05,
        side: THREE.DoubleSide,
      });

      const petalPivots: ThreeTypes.Group[] = [];
      const petalCount = 6;
      for (let k = 0; k < petalCount; k++) {
        const angle = (k / petalCount) * Math.PI * 2;
        const pivot = new THREE.Group();
        pivot.rotation.y = angle;

        // Hinge tilted up into a closed bud initially, then unfurls outward via GSAP
        const hinge = new THREE.Group();
        hinge.rotation.x = 1.28;

        const petalGeo = new THREE.SphereGeometry(0.16, 10, 10);
        petalGeo.scale(0.68, 0.24, 1.55);
        petalGeo.translate(0, 0, 0.2);
        const petalMesh = new THREE.Mesh(petalGeo, petalMat);
        petalMesh.userData = { interactType: 'flower', flowerIndex: idx };
        hinge.add(petalMesh);
        interactiveMeshes.push(petalMesh);

        pivot.add(hinge);
        bloomHead.add(pivot);
        petalPivots.push(hinge);
      }

      const glowSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: flowerGlowTex,
          color: p.glowColorHex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glowSprite.scale.set(1.35, 1.35, 1);
      bloomHead.add(glowSprite);

      scene!.add(root);

      // Projected accessible button over each flower bloom
      const hotspotBtn = document.createElement('button');
      hotspotBtn.type = 'button';
      hotspotBtn.setAttribute('aria-label', `Open flower ${idx + 1}`);
      hotspotBtn.setAttribute('data-flower-index', String(idx));
      hotspotBtn.className =
        'pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 min-w-[46px] min-h-[46px] rounded-full flex items-center justify-center cursor-pointer opacity-0 transition-transform duration-200 hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
      hotspotBtn.style.display = 'none';
      hotspotBtn.innerHTML = `<span class="w-6 h-6 rounded-full border border-[#f4c97a]/70 bg-[#0b102c]/55 text-[#f4c97a] font-display text-[11px] font-semibold flex items-center justify-center shadow-[0_0_12px_rgba(244,201,122,0.45)]">${idx + 1}</span>`;
      hotspotLayer.appendChild(hotspotBtn);

      flowerNodes.push({
        index: idx,
        placement: p,
        root,
        stem,
        leaves,
        bloomHead,
        petalPivots,
        coreMesh,
        glowSprite,
        hotspotBtn,
        bloomed: false,
        opened: false,
        swayOffset: idx * 0.95,
      });
    });

    // 12. Act 1 UI: Wish Glass Card
    const wishStage = document.createElement('div');
    wishStage.className =
      'absolute inset-0 z-20 flex items-center justify-center px-5 pb-16 pt-16 pointer-events-none';
    const wishCard = document.createElement('div');
    wishCard.setAttribute('data-testid', 'wish-lantern-card');
    wishCard.className =
      'glass-card pointer-events-auto w-full max-w-[350px] sm:max-w-[440px] rounded-3xl px-6 py-7 sm:px-8 sm:py-8 text-center flex flex-col items-center gap-3.5';
    wishCard.innerHTML = `
      <p class="text-xs sm:text-sm font-semibold tracking-wide text-[#f4c97a]">Your Birthday Wish</p>
      <p class="font-display text-lg sm:text-xl leading-snug text-[#f8f6f0] [text-wrap:balance]">“${displayWish.replace(/</g, '&lt;').replace(/>/g, '&gt;')}”</p>
      <p class="text-xs sm:text-sm text-[#c4b5fd]">Sending it up to the night sky...</p>
    `;
    const releaseBtn = document.createElement('button');
    releaseBtn.type = 'button';
    releaseBtn.className =
      'gold-cta mt-1 min-h-[44px] px-6 py-2 rounded-full font-display font-semibold text-sm cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4c97a]';
    releaseBtn.textContent = 'Release lantern';
    wishCard.appendChild(releaseBtn);
    wishStage.appendChild(wishCard);
    overlay.appendChild(wishStage);

    // 13. Floating Reason Card (shown when a flower is tapped)
    const reasonCardWrap = document.createElement('div');
    reasonCardWrap.className =
      'absolute top-20 sm:top-24 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-2.5rem)] max-w-[348px] sm:max-w-[420px] pointer-events-none';
    reasonCardWrap.style.display = 'none';

    const reasonCard = document.createElement('div');
    reasonCard.setAttribute('data-testid', 'flower-reason-card');
    reasonCard.className =
      'glass-card pointer-events-auto rounded-3xl px-5 py-4 sm:px-6 sm:py-5 text-center flex flex-col items-center gap-2.5';

    const reasonKicker = document.createElement('p');
    reasonKicker.className = 'text-xs font-semibold tracking-wide text-[#f4c97a]';

    const reasonText = document.createElement('p');
    reasonText.className = 'font-display text-base sm:text-lg leading-snug text-[#f8f6f0]';

    const reasonCloseBtn = document.createElement('button');
    reasonCloseBtn.type = 'button';
    reasonCloseBtn.className =
      'glass-button-secondary mt-0.5 min-h-[40px] px-5 py-1.5 rounded-full font-display text-xs sm:text-sm font-medium text-[#f8f6f0] hover:border-[#f4c97a]/55 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
    reasonCloseBtn.textContent = 'Close';

    reasonCard.append(reasonKicker, reasonText, reasonCloseBtn);
    reasonCardWrap.appendChild(reasonCard);
    overlay.appendChild(reasonCardWrap);

    // 14. Secret Moon Easter-Egg Modal Card
    const moonCardBackdrop = document.createElement('div');
    moonCardBackdrop.className =
      'absolute inset-0 z-30 flex items-center justify-center px-5 pb-16 pt-16 bg-[#050816]/55 pointer-events-auto';
    moonCardBackdrop.style.display = 'none';

    const moonCard = document.createElement('div');
    moonCard.setAttribute('data-testid', 'secret-moon-card');
    moonCard.className =
      'glass-card w-full max-w-[350px] sm:max-w-[440px] rounded-3xl px-6 py-7 text-center flex flex-col items-center gap-3.5';
    moonCard.innerHTML = `
      <p class="text-xs sm:text-sm font-semibold tracking-wide text-[#f4c97a]">Secret Moon Note · Easter Egg</p>
      <h2 class="font-display text-xl sm:text-2xl font-semibold text-[#f8f6f0]">You found it, ${friendName}!</h2>
      <p class="text-sm sm:text-base leading-relaxed text-[#e6e9f8]">${secretMessage.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>
    `;
    const moonCloseBtn = document.createElement('button');
    moonCloseBtn.type = 'button';
    moonCloseBtn.className =
      'gold-cta mt-1 min-h-[44px] px-6 py-2 rounded-full font-display font-semibold text-sm cursor-pointer transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
    moonCloseBtn.textContent = 'Close';
    moonCard.appendChild(moonCloseBtn);
    moonCardBackdrop.appendChild(moonCard);
    overlay.appendChild(moonCardBackdrop);

    // 15. Bottom "One last thing" CTA (revealed after >= 4 flowers opened OR 25s in garden)
    const finalBtnWrap = document.createElement('div');
    finalBtnWrap.className =
      'absolute bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none opacity-0';
    finalBtnWrap.style.display = 'none';

    const finalBtn = document.createElement('button');
    finalBtn.type = 'button';
    finalBtn.className =
      'gold-cta pointer-events-auto min-h-[48px] px-8 py-2.5 rounded-full font-display font-semibold text-sm sm:text-base whitespace-nowrap cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f4c97a]';
    finalBtn.textContent = 'One last thing';
    finalBtnWrap.appendChild(finalBtn);
    overlay.appendChild(finalBtnWrap);

    // State tracking
    let lanternLaunched = false;
    let inGardenPhase = false;
    let gardenStartTime = 0;
    let finalBtnRevealed = false;
    let moonTaps = 0;
    const openedFlowers = new Set<number>();

    const maybeRevealFinalButton = (elapsedGardenSec: number) => {
      if (finalBtnRevealed) return;
      if (!shouldRevealFinalButton(openedFlowers.size, elapsedGardenSec)) return;
      finalBtnRevealed = true;
      finalBtnWrap.style.display = 'block';
      const tl = gsap.timeline();
      tl.fromTo(
        finalBtnWrap,
        { opacity: 0, y: 18, scale: 0.94 },
        { opacity: 1, y: 0, scale: 1, duration: 0.65, ease: 'back.out(1.4)' }
      );
      activeTimelines.push(tl);
      ctx.setPhase('garden-ready');
    };

    const showReasonCard = (idx: number) => {
      const node = flowerNodes[idx];
      if (!node || !node.bloomed) return;

      openedFlowers.add(idx);
      node.opened = true;

      // Update flower badge visually to show it has been opened
      const badge = node.hotspotBtn.querySelector('span');
      if (badge) {
        badge.textContent = '✓';
        badge.className =
          'w-6 h-6 rounded-full border border-[#f4c97a] bg-[#f4c97a] text-[#050816] font-display text-[11px] font-bold flex items-center justify-center shadow-[0_0_14px_rgba(244,201,122,0.85)]';
      }

      // Play musical scale chime & bounce bloom
      const scaleFreqs = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5];
      playChime(scaleFreqs[idx % scaleFreqs.length], 0.55, 0.065);

      const pulseTl = gsap.timeline();
      pulseTl
        .to(node.bloomHead.scale, { x: 1.24, y: 1.24, z: 1.24, duration: 0.2, ease: 'power2.out' })
        .to(node.bloomHead.scale, { x: 1.0, y: 1.0, z: 1.0, duration: 0.35, ease: 'elastic.out(1, 0.5)' });
      activeTimelines.push(pulseTl);

      reasonKicker.textContent = `Reason ${idx + 1} of ${reasons.length}`;
      reasonText.textContent = reasons[idx] || '';
      reasonCardWrap.style.display = 'block';

      const cardTl = gsap.timeline();
      cardTl.fromTo(
        reasonCard,
        { opacity: 0, y: -12, scale: 0.95 },
        { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'power2.out' }
      );
      activeTimelines.push(cardTl);

      const subtitleEl = headerBanner.querySelector('[data-garden-subtitle]');
      if (subtitleEl) {
        subtitleEl.textContent =
          openedFlowers.size < 4
            ? `${openedFlowers.size} of ${reasons.length} blooms opened`
            : `${openedFlowers.size} of ${reasons.length} blooms opened · tap any bloom or continue`;
      }

      const elapsedGardenSec = inGardenPhase ? (performance.now() - gardenStartTime) * 0.001 : 0;
      maybeRevealFinalButton(elapsedGardenSec);
    };

    const closeReasonCard = () => {
      if (reasonCardWrap.style.display === 'none') return;
      const tl = gsap.timeline({
        onComplete: () => {
          reasonCardWrap.style.display = 'none';
        },
      });
      tl.to(reasonCard, { opacity: 0, y: -8, scale: 0.96, duration: 0.22, ease: 'power2.in' });
      activeTimelines.push(tl);
    };

    const handleMoonTap = () => {
      if (!inGardenPhase) return;
      const result = advanceMoonTapCount(moonTaps, 5);
      moonTaps = result.nextCount;

      playChime(740 + moonTaps * 65, 0.42, 0.06);

      // Pulse moon glow & scale on every tap
      const tl = gsap.timeline();
      tl.to(moonMesh.scale, { x: 1.16, y: 1.16, z: 1.16, duration: 0.14, ease: 'power2.out' })
        .to(moonMesh.scale, { x: 1.0, y: 1.0, z: 1.0, duration: 0.28, ease: 'power2.inOut' }, '>')
        .to(
          moonHalo.scale,
          { x: baseMoonHaloScale * 1.28, y: baseMoonHaloScale * 1.28, duration: 0.16, ease: 'power2.out' },
          0
        )
        .to(
          moonHalo.scale,
          { x: baseMoonHaloScale, y: baseMoonHaloScale, duration: 0.34, ease: 'power2.inOut' },
          0.16
        );
      activeTimelines.push(tl);

      if (result.unlocked) {
        closeReasonCard();
        moonCardBackdrop.style.display = 'flex';
        const modalTl = gsap.timeline();
        modalTl.fromTo(
          moonCard,
          { opacity: 0, y: 16, scale: 0.93 },
          { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'back.out(1.4)' }
        );
        activeTimelines.push(modalTl);
      }
    };

    const closeMoonCard = () => {
      if (moonCardBackdrop.style.display === 'none') return;
      const tl = gsap.timeline({
        onComplete: () => {
          moonCardBackdrop.style.display = 'none';
        },
      });
      tl.to(moonCard, { opacity: 0, y: 10, scale: 0.96, duration: 0.22, ease: 'power2.in' });
      activeTimelines.push(tl);
    };

    // Start blooming the 7 flowers one by one with GSAP
    const startGardenBloom = () => {
      if (inGardenPhase || destroyed) return;
      inGardenPhase = true;
      gardenStartTime = performance.now();
      ctx.setPhase('garden');

      moonBtn.style.display = 'block';
      gsap.to(moonBtn, { opacity: 1, duration: 0.5 });

      const headerTl = gsap.timeline();
      headerTl.fromTo(
        headerBanner,
        { opacity: 0, y: -12 },
        { opacity: 1, y: 0, duration: 0.65, ease: 'power2.out' }
      );
      activeTimelines.push(headerTl);

      // Staggered one-by-one GSAP bloom (stem grows -> leaves & petals open -> glow appears)
      flowerNodes.forEach((node, idx) => {
        const delay = 0.2 + idx * 0.28;
        const tl = gsap.timeline({ delay });

        // 1. Stem grows upward
        tl.to(node.stem.scale, { y: 1, duration: 0.52, ease: 'power2.out' }, 0);

        // 2. Leaves unfurl
        node.leaves.forEach((leaf, li) => {
          tl.to(
            leaf.scale,
            { x: 1, y: 1, z: 1, duration: 0.36, ease: 'back.out(1.6)' },
            0.18 + li * 0.08
          );
        });

        // 3. Bloom bud pops at tip of stem & petals open gracefully
        tl.to(
          node.bloomHead.scale,
          { x: 1, y: 1, z: 1, duration: 0.38, ease: 'back.out(1.5)' },
          0.32
        );
        node.petalPivots.forEach((hinge) => {
          tl.to(
            hinge.rotation,
            { x: 0.42, duration: 0.62, ease: 'back.out(1.3)' },
            0.38
          );
        });

        // 4. Magical bloom aura illuminates
        tl.to(
          node.glowSprite.material,
          { opacity: 0.82, duration: 0.5, ease: 'power2.out' },
          0.42
        );

        tl.call(() => {
          node.bloomed = true;
          node.hotspotBtn.style.display = 'flex';
          gsap.to(node.hotspotBtn, { opacity: 1, duration: 0.35 });
        });

        activeTimelines.push(tl);
      });
    };

    // Transform the wish glass card into the rising 3D glowing lantern
    const launchWishLantern = () => {
      if (lanternLaunched || destroyed) return;
      lanternLaunched = true;
      playChime(587.33, 0.7, 0.06);

      const tl = gsap.timeline();
      // Morph / shrink card into a glowing spark at center
      tl.to(wishCard, {
        opacity: 0,
        scale: 0.42,
        y: -40,
        duration: 0.62,
        ease: 'power2.in',
        onComplete: () => {
          wishStage.style.display = 'none';
        },
      });

      // Ignite 3D lantern right where the card vanished
      tl.call(() => {
        lanternGroup.visible = true;
      }, undefined, 0.38);

      tl.to(
        lanternGroup.scale,
        { x: 1, y: 1, z: 1, duration: 0.55, ease: 'back.out(1.4)' },
        0.38
      );

      // Float lantern smoothly up into the starry night sky
      tl.to(
        lanternGroup.position,
        {
          x: isPortrait ? 0.65 : 1.45,
          y: 7.4,
          z: -7.8,
          duration: 4.8,
          ease: 'power1.inOut',
        },
        0.55
      );
      tl.to(
        lanternGroup.scale,
        { x: 0.45, y: 0.45, z: 0.45, duration: 4.6, ease: 'power1.inOut' },
        0.75
      );

      // Smoothly shift camera down to reveal the magical night garden + moon
      tl.to(
        camState,
        {
          x: 0,
          y: isPortrait ? 3.15 : 2.35,
          z: isPortrait ? 10.6 : 7.0,
          lookX: 0,
          lookY: isPortrait ? 0.72 : 0.78,
          lookZ: -0.6,
          duration: 2.1,
          ease: 'power2.inOut',
        },
        1.05
      );

      // Begin blooming flowers as the meadow comes into frame
      tl.call(() => startGardenBloom(), undefined, 2.25);

      activeTimelines.push(tl);
    };

    // Intro entrance for wish card + automatic release timer
    const introTl = gsap.timeline();
    introTl.fromTo(
      wishCard,
      { opacity: 0, y: 20, scale: 0.95 },
      { opacity: 1, y: 0, scale: 1, duration: 0.65, ease: 'power3.out' }
    );
    activeTimelines.push(introTl);

    scheduleTimer(() => {
      if (!lanternLaunched) launchWishLantern();
    }, 3600);

    // Wire button event listeners
    const onReleaseClick = () => launchWishLantern();
    releaseBtn.addEventListener('click', onReleaseClick);
    cleanupListeners.push(() => releaseBtn.removeEventListener('click', onReleaseClick));

    const onReasonClose = () => closeReasonCard();
    reasonCloseBtn.addEventListener('click', onReasonClose);
    cleanupListeners.push(() => reasonCloseBtn.removeEventListener('click', onReasonClose));

    const onMoonBtnClick = () => handleMoonTap();
    moonBtn.addEventListener('click', onMoonBtnClick);
    cleanupListeners.push(() => moonBtn.removeEventListener('click', onMoonBtnClick));

    const onMoonClose = () => closeMoonCard();
    moonCloseBtn.addEventListener('click', onMoonClose);
    cleanupListeners.push(() => moonCloseBtn.removeEventListener('click', onMoonClose));

    const onMoonBackdropClick = (e: MouseEvent) => {
      if (e.target === moonCardBackdrop) closeMoonCard();
    };
    moonCardBackdrop.addEventListener('click', onMoonBackdropClick);
    cleanupListeners.push(() => moonCardBackdrop.removeEventListener('click', onMoonBackdropClick));

    const onFinalClick = () => ctx.nextChapter();
    finalBtn.addEventListener('click', onFinalClick);
    cleanupListeners.push(() => finalBtn.removeEventListener('click', onFinalClick));

    flowerNodes.forEach((node) => {
      const handler = () => showReasonCard(node.index);
      node.hotspotBtn.addEventListener('click', handler);
      cleanupListeners.push(() => node.hotspotBtn.removeEventListener('click', handler));
    });

    // 3D Raycasting fallback directly on the canvas area for tapping blooms or the moon
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const onOverlayPointerDown = (e: PointerEvent) => {
      if (!inGardenPhase || !managed) return;
      if (e.target !== overlay && e.target !== hotspotLayer) return;
      if (moonCardBackdrop.style.display !== 'none') return;

      const rect = managed.renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length === 0) return;

      const hitData = hits[0].object.userData as { interactType?: string; flowerIndex?: number };
      if (hitData.interactType === 'moon') {
        handleMoonTap();
      } else if (hitData.interactType === 'flower' && typeof hitData.flowerIndex === 'number') {
        showReasonCard(hitData.flowerIndex);
      }
    };
    overlay.addEventListener('pointerdown', onOverlayPointerDown);
    cleanupListeners.push(() => overlay.removeEventListener('pointerdown', onOverlayPointerDown));

    // Projection helper for synced DOM hotspots
    const projVec = new THREE.Vector3();
    const syncHotspots = () => {
      if (!managed) return;
      const w = ctx.canvasHost.clientWidth || window.innerWidth;
      const h = ctx.canvasHost.clientHeight || window.innerHeight;

      if (moonBtn.style.display !== 'none') {
        projVec.copy(moonGroup.position).project(camera);
        if (projVec.z < 1) {
          moonBtn.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
          moonBtn.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
        }
      }

      for (const node of flowerNodes) {
        if (node.hotspotBtn.style.display === 'none') continue;
        projVec
          .set(node.placement.x, node.placement.y + node.placement.stemHeight + 0.12, node.placement.z)
          .project(camera);
        if (projVec.z < 1) {
          const sx = Math.max(30, Math.min(w - 30, (projVec.x * 0.5 + 0.5) * w));
          const sy = Math.max(82, Math.min(h - 92, (-projVec.y * 0.5 + 0.5) * h));
          node.hotspotBtn.style.left = `${sx}px`;
          node.hotspotBtn.style.top = `${sy}px`;
        }
      }
    };

    // 16. Main Animation Loop
    loop = createLoopController(
      managed.renderer,
      (delta, elapsed) => {
        if (!scene || !managed) return;

        // Gentle camera breathing
        const swayX = Math.sin(elapsed * 0.32) * 0.14;
        const swayY = Math.cos(elapsed * 0.25) * 0.05;
        camera.position.set(camState.x + swayX, camState.y + swayY, camState.z);
        camera.lookAt(camState.lookX, camState.lookY, camState.lookZ);

        // Starfield slow shimmer
        stars.rotation.y = elapsed * 0.006;

        // Lantern gentle drift & warm glow flicker
        if (lanternGroup.visible) {
          lanternGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.08;
          lanternGroup.rotation.y = elapsed * 0.35;
          lanternLight.intensity = 2.35 + Math.sin(elapsed * 6.5) * 0.35;
        }

        // Swaying grass blades (single InstancedMesh update)
        for (let i = 0; i < grassSeeds.length; i++) {
          const g = grassSeeds[i];
          const wind = Math.sin(elapsed * 1.5 + g.x * 0.55 + g.z * 0.4 + g.phase) * 0.16;
          dummy.position.set(g.x, g.y, g.z);
          dummy.rotation.set(g.leanX + wind, g.rotY, wind * 0.5);
          dummy.scale.set(1, g.scaleY, 1);
          dummy.updateMatrix();
          grassMesh.setMatrixAt(i, dummy.matrix);
        }
        grassMesh.instanceMatrix.needsUpdate = true;

        // Gentle sway on bloomed flowers + subtle halo pulse
        for (const node of flowerNodes) {
          node.root.rotation.z = Math.sin(elapsed * 1.15 + node.swayOffset) * 0.045;
          if (node.bloomed) {
            const pulse = 1.3 + Math.sin(elapsed * 2.1 + node.swayOffset) * 0.14;
            node.glowSprite.scale.set(pulse, pulse, 1);
          }
        }

        // Fireflies organic Lissajous flight
        const ffAttr = fireflyGeo.attributes.position as ThreeTypes.BufferAttribute;
        for (let i = 0; i < fireflySeeds.length; i++) {
          const s = fireflySeeds[i];
          const t = elapsed * s.speed + s.phase;
          ffAttr.setXYZ(
            i,
            s.baseX + Math.sin(t) * s.ampX,
            s.baseY + Math.sin(t * 1.35 + 1.0) * s.ampY,
            s.baseZ + Math.cos(t * 0.85) * s.ampZ
          );
        }
        ffAttr.needsUpdate = true;
        fireflyMat.opacity = 0.72 + Math.sin(elapsed * 2.4) * 0.2;

        // Floating pollen drifting upward in the night breeze
        const polAttr = pollenGeo.attributes.position as ThreeTypes.BufferAttribute;
        for (let i = 0; i < pollenCount; i++) {
          let py = polAttr.getY(i) + pollenDrifts[i] * delta;
          const px = polAttr.getX(i) + Math.sin(elapsed * 0.6 + i) * 0.08 * delta;
          if (py > 5.0) py = -0.3;
          polAttr.setXY(i, px, py);
        }
        polAttr.needsUpdate = true;

        // Check 25-second fallback reveal condition for "One last thing"
        if (inGardenPhase && !finalBtnRevealed) {
          const elapsedGardenSec = (performance.now() - gardenStartTime) * 0.001;
          maybeRevealFinalButton(elapsedGardenSec);
        }

        syncHotspots();
        managed.renderer.render(scene, camera);
      },
      managed.isSoftwareGl
    );
    loop.start();

    ctx.setPhase('lantern');
  };

  const destroy = () => {
    destroyed = true;

    for (const id of activeTimers) {
      window.clearTimeout(id);
    }
    activeTimers = [];

    for (const tl of activeTimelines) {
      tl.kill();
    }
    activeTimelines = [];

    for (const off of cleanupListeners) {
      off();
    }
    cleanupListeners = [];

    if (sfxCtx) {
      sfxCtx.close().catch(() => {});
      sfxCtx = null;
    }

    if (loop) {
      loop.stop();
      loop = null;
    }

    if (managed && scene) {
      managed.cleanupResize();
      disposeThreeScene(scene, managed.renderer, extraTextures);
    }

    extraTextures = [];
    scene = null;
    managed = null;
  };

  return { init, destroy };
}
