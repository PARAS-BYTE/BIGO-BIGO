import type * as ThreeTypes from 'three';
import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';
import {
  computeAudioRms,
  computeSwipeProgress,
  getCandleLightIntensity,
  getCandlePositions,
  isBlowDetected,
  isSwipeCutComplete,
  setBirthdayWish,
} from '../engine/cakeLogic';
import {
  createCakeKnife,
  createCakeSliceOnPlate,
  playKnifeSliceSound,
} from '../engine/cakeGeometry';
import {
  createButtercreamBump,
  createFrostedTier,
  createGanache,
  createPipedBorder,
} from '../engine/cakeSurface';
import {
  createLoopController,
  createManagedRenderer,
  createStarSpriteTexture,
  disposeThreeScene,
  type LoopController,
  type ManagedRenderer,
} from '../engine/threeUtils';
import type { ThreeModule } from '../lib/cdnLibs';

interface CandleRig {
  flame: ThreeTypes.Sprite;
  halo: ThreeTypes.Sprite;
  topPos: ThreeTypes.Vector3;
  lit: boolean;
  phase: number;
  baseScaleY: number;
}

interface SmokePuff {
  sprite: ThreeTypes.Sprite;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
}

interface WishStar {
  sprite: ThreeTypes.Sprite;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
}

interface ConfettiPiece {
  mesh: ThreeTypes.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  age: number;
}

function createFlameTexture(THREE: ThreeModule): ThreeTypes.CanvasTexture {
  const w = 64;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Outer warm amber teardrop
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w / 2, 8);
  ctx.bezierCurveTo(w * 0.86, h * 0.48, w * 0.84, h * 0.88, w / 2, h * 0.92);
  ctx.bezierCurveTo(w * 0.16, h * 0.88, w * 0.14, h * 0.48, w / 2, 8);
  ctx.closePath();

  const outerGrad = ctx.createRadialGradient(w / 2, h * 0.66, 3, w / 2, h * 0.56, w * 0.48);
  outerGrad.addColorStop(0, 'rgba(255, 255, 238, 1)');
  outerGrad.addColorStop(0.32, 'rgba(255, 224, 120, 0.96)');
  outerGrad.addColorStop(0.68, 'rgba(255, 138, 42, 0.78)');
  outerGrad.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = outerGrad;
  ctx.fill();
  ctx.restore();

  // Bright inner core
  const innerGrad = ctx.createRadialGradient(w / 2, h * 0.7, 1, w / 2, h * 0.7, 13);
  innerGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  innerGrad.addColorStop(0.6, 'rgba(255, 245, 195, 0.85)');
  innerGrad.addColorStop(1, 'rgba(255, 210, 120, 0)');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBokehTexture(THREE: ThreeModule): ThreeTypes.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, half * 0.12, half, half, half);
  grad.addColorStop(0, 'rgba(255, 248, 235, 0.58)');
  grad.addColorStop(0.62, 'rgba(255, 232, 190, 0.32)');
  grad.addColorStop(0.84, 'rgba(255, 226, 178, 0.18)');
  grad.addColorStop(1, 'rgba(255, 220, 170, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSmokeTexture(THREE: ThreeModule): ThreeTypes.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, 'rgba(235, 232, 248, 0.65)');
  grad.addColorStop(0.55, 'rgba(195, 192, 215, 0.28)');
  grad.addColorStop(1, 'rgba(160, 160, 185, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(THREE: ThreeModule): ThreeTypes.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, half * 0.25, half, half, half);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.7, 'rgba(0, 0, 0, 0.3)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Plays a celebratory procedural party-popper pop + sparkle chime using Web Audio API (zero files).
 */
function playCelebrationPopSound(muted: boolean): void {
  if (muted) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // 1. Crisp pop thump (rapid pitch drop)
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'triangle';
    popOsc.frequency.setValueAtTime(340, now);
    popOsc.frequency.exponentialRampToValueAtTime(58, now + 0.09);
    popGain.gain.setValueAtTime(0.45, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    popOsc.connect(popGain);
    popGain.connect(ctx.destination);
    popOsc.start(now);
    popOsc.stop(now + 0.13);

    // 2. Short bandpass noise burst (party popper crackle)
    const sampleCount = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.setValueAtTime(0.9, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.42, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    // 3. Cheerful celebratory chime triad (C5 - E5 - G5)
    const sparkleNotes = [523.25, 659.25, 783.99];
    sparkleNotes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const t = now + 0.06 + idx * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.7);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1100);
  } catch {
    // Ignore audio context restrictions gracefully
  }
}

/**
 * Chapter 4 — CAKE CEREMONY (Part 1: Wish & Candles)
 * - Collapses galaxy stardust into a cozy 3D party scene (round table, string lights, bokeh).
 * - Procedural 3-tier birthday cake with drippy frosting, cherries, decorative pearls,
 *   5 candles with animated flame sprites, and a flickering warm point light.
 * - Step A: Make a wish glass card (stored in JS memory, no localStorage).
 * - Step B: Microphone blow detection via getUserMedia + AnalyserNode AND always-visible
 *   "Tap to blow" fallback button. Extinguished candles emit smoke, point light fades,
 *   confetti bursts, and a WebAudio pop sound plays.
 * - Step C: "Cut the cake" button advancing to the placeholder chapter.
 */
export function createChapter4CakeCeremony(ctx: ChapterContext): ChapterInstance {
  let managed: ManagedRenderer | null = null;
  let scene: ThreeTypes.Scene | null = null;
  let loop: LoopController | null = null;

  let extraTextures: ThreeTypes.Texture[] = [];
  let activeTimelines: Array<{ kill: () => void }> = [];
  let activeTimeouts: number[] = [];

  // Mic detection resources (disposed cleanly on blow completion or destroy)
  let micStream: MediaStream | null = null;
  let micAudioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let micSamples: Uint8Array<ArrayBuffer> | null = null;
  let micActive = false;

  // DOM listeners cleanup
  let cleanupDomListeners: Array<() => void> = [];
  let destroyed = false;

  const stopMicrophone = () => {
    micActive = false;
    analyser = null;
    micSamples = null;
    if (micStream) {
      micStream.getTracks().forEach((track) => track.stop());
      micStream = null;
    }
    if (micAudioCtx) {
      micAudioCtx.close().catch(() => {});
      micAudioCtx = null;
    }
  };

  const init = () => {
    const { THREE, gsap } = ctx.libs;
    const { friendName } = ctx.config;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.032);

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);
    const isPortrait = aspect < 0.85;

    const camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
    // Position camera so the 3D cake occupies the upper-center comfortably above the bottom card
    const baseCamY = isPortrait ? 3.85 : 3.35;
    const baseCamZ = isPortrait ? 12.6 : 8.1;
    const lookTargetY = isPortrait ? 0.55 : 0.92;
    camera.position.set(0, baseCamY, baseCamZ);
    camera.lookAt(0, lookTargetY, 0);
    managed.resize(camera);

    // 1. Cozy Solar-Space Warm/Cool Lighting Rig (starts dim until "Turn On Lights" is tapped)
    const hemiLight = new THREE.HemisphereLight(0xf7dcc3, 0x1b1918, 0.5);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe4c4, 0.46);
    keyLight.position.set(4.5, 7.5, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf4c97a, 0.25);
    rimLight.position.set(-5.0, 4.5, -4.0);
    scene.add(rimLight);

    // 2. Procedural Textures
    const starTex = createStarSpriteTexture(THREE);
    const flameTex = createFlameTexture(THREE);
    const bokehTex = createBokehTexture(THREE);
    const smokeTex = createSmokeTexture(THREE);
    const shadowTex = createContactShadowTexture(THREE);
    extraTextures = [starTex, flameTex, bokehTex, smokeTex, shadowTex];

    // 3. Galaxy-Collapse Transition Ring (implodes smoothly into the cozy cake scene)
    const collapseCount = isPortrait ? 180 : 260;
    const collapsePos = new Float32Array(collapseCount * 3);
    const collapseOrig = new Float32Array(collapseCount * 3);
    const collapseColors = new Float32Array(collapseCount * 3);
    const cGold = new THREE.Color('#f0bd78');
    const cLav = new THREE.Color('#eaa583');

    for (let i = 0; i < collapseCount; i++) {
      const i3 = i * 3;
      const a = (i / collapseCount) * Math.PI * 10;
      const r = 3.0 + Math.random() * 9.0;
      const y = (Math.random() - 0.5) * 6.5 + 1.6;
      collapseOrig[i3] = Math.cos(a) * r;
      collapseOrig[i3 + 1] = y;
      collapseOrig[i3 + 2] = Math.sin(a) * r - 1.5;
      collapsePos[i3] = collapseOrig[i3];
      collapsePos[i3 + 1] = collapseOrig[i3 + 1];
      collapsePos[i3 + 2] = collapseOrig[i3 + 2];

      const col = i % 2 === 0 ? cGold : cLav;
      collapseColors[i3] = col.r;
      collapseColors[i3 + 1] = col.g;
      collapseColors[i3 + 2] = col.b;
    }

    const collapseGeo = new THREE.BufferGeometry();
    const collapsePosAttr = new THREE.BufferAttribute(collapsePos, 3);
    collapseGeo.setAttribute('position', collapsePosAttr);
    collapseGeo.setAttribute('color', new THREE.BufferAttribute(collapseColors, 3));
    const collapseMat = new THREE.PointsMaterial({
      size: 0.28,
      map: starTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const collapseStars = new THREE.Points(collapseGeo, collapseMat);
    scene.add(collapseStars);

    // 4. Cozy Root Group (scales & rises in as galaxy stardust collapses)
    const cozyRoot = new THREE.Group();
    cozyRoot.position.y = -0.35;
    cozyRoot.scale.setScalar(0.84);
    scene.add(cozyRoot);

    // 4A. Round Obsidian Party Table + Clearcoat Sheen + Inlaid Gold Rings + Pedestal
    const tableGroup = new THREE.Group();
    const tableTopMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c0c10,
      roughness: 0.36,
      metalness: 0.22,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    });
    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.35, 0.22, 48), tableTopMat);
    tableTop.position.y = -0.11;
    tableGroup.add(tableTop);

    const tableTrimMat = new THREE.MeshStandardMaterial({
      color: 0xe6bc6c,
      roughness: 0.26,
      metalness: 0.72,
    });
    const tableTrim = new THREE.Mesh(new THREE.TorusGeometry(3.48, 0.032, 10, 64), tableTrimMat);
    tableTrim.rotation.x = Math.PI / 2;
    tableTrim.position.y = -0.02;
    tableGroup.add(tableTrim);

    const innerInlay = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.014, 8, 56), tableTrimMat);
    innerInlay.rotation.x = Math.PI / 2;
    innerInlay.position.y = 0.002;
    tableGroup.add(innerInlay);

    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0e,
      roughness: 0.72,
      metalness: 0.14,
    });
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.78, 2.6, 20), pedestalMat);
    pedestal.position.y = -1.5;
    tableGroup.add(pedestal);

    // Soft radial contact shadow directly beneath the cake platter (y = 0.015 avoids Z-fighting)
    const contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.15, 36),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.015;
    tableGroup.add(contactShadow);

    cozyRoot.add(tableGroup);

    // 4B. Cake Stand Platter + 3-Tier Procedural Cake Group
    const cakeAssembly = new THREE.Group();

    const plateMat = new THREE.MeshStandardMaterial({
      color: 0xf7efe4,
      roughness: 0.28,
      metalness: 0.08,
    });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 1.66, 0.11, 40), plateMat);
    plate.position.y = 0.075;
    cakeAssembly.add(plate);

    const plateRim = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.026, 10, 56), tableTrimMat);
    plateRim.rotation.x = Math.PI / 2;
    plateRim.position.y = 0.125;
    cakeAssembly.add(plateRim);

    const cakeBaseY = 0.13;
    const buttercreamBump = createButtercreamBump(THREE);
    extraTextures.push(buttercreamBump);

    const tier1H = 0.78;
    const tier1R = 1.54;
    const tier1 = createFrostedTier(THREE, tier1R, tier1H, 0xf4d9b6, buttercreamBump);
    tier1.position.y = cakeBaseY;
    cakeAssembly.add(tier1);

    const tier2H = 0.68;
    const tier2R = 1.18;
    const tier2BaseY = cakeBaseY + tier1H;
    const tier2 = createFrostedTier(THREE, tier2R, tier2H, 0xe7b68e, buttercreamBump);
    tier2.position.y = tier2BaseY;
    cakeAssembly.add(tier2);

    const tier3H = 0.58;
    const tier3R = 0.84;
    const tier3BaseY = tier2BaseY + tier2H;
    const tier3TopY = tier3BaseY + tier3H;
    const tier3 = createFrostedTier(THREE, tier3R, tier3H, 0xffe6c2, buttercreamBump);
    tier3.position.y = tier3BaseY;
    cakeAssembly.add(tier3);

    cakeAssembly.add(createGanache(THREE, tier3R, tier3TopY));
    cakeAssembly.add(createPipedBorder(THREE, 40, tier1R + 0.02, cakeBaseY + 0.025, 0xffe8cb));
    cakeAssembly.add(createPipedBorder(THREE, 32, tier2R + 0.01, tier2BaseY + 0.025, 0xffdfbb));
    cakeAssembly.add(createPipedBorder(THREE, 24, tier3R + 0.01, tier3BaseY + 0.025, 0xffe8cb));
    // A smaller crown of buttercream rosettes makes the top tier read as piped frosting,
    // not a smooth procedural cylinder, while staying a single instanced draw call.
    cakeAssembly.add(createPipedBorder(THREE, 18, tier3R - 0.1, tier3TopY + 0.012, 0xfff0d7));

    // Glossy Cherries (5 cherries perched cleanly around the top glaze rim)
    const cherryGeo = new THREE.SphereGeometry(0.105, 14, 14);
    const cherryMat = new THREE.MeshStandardMaterial({
      color: 0xd9264b,
      roughness: 0.14,
      metalness: 0.06,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x5c8a4d,
      roughness: 0.65,
    });
    const cherryCount = 5;
    for (let i = 0; i < cherryCount; i++) {
      const angle = (i / cherryCount) * Math.PI * 2 + Math.PI / 5;
      const cx = Math.cos(angle) * 0.68;
      const cz = Math.sin(angle) * 0.68;
      const cy = tier3TopY + 0.13;

      const cherry = new THREE.Mesh(cherryGeo, cherryMat);
      cherry.position.set(cx, cy, cz);
      cakeAssembly.add(cherry);

      const stemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, cy + 0.08, cz),
        new THREE.Vector3(cx * 1.07, cy + 0.21, cz * 1.07),
        new THREE.Vector3(cx * 1.15, cy + 0.25, cz * 1.15),
      ]);
      const stemMesh = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 6, 0.012, 5, false), stemMat);
      cakeAssembly.add(stemMesh);
    }

    // 5 Candles + Animated Flame Sprites + Flickering Warm Point Light
    const candleSlots = getCandlePositions(5, 0.42, tier3TopY + 0.06);
    const candleGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.56, 12);
    const wickGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6);
    const wickMat = new THREE.MeshStandardMaterial({ color: 0x2b2433, roughness: 0.9 });

    const candles: CandleRig[] = [];

    candleSlots.forEach((slot, idx) => {
      const candleMat = new THREE.MeshStandardMaterial({
        color: slot.colorHex,
        roughness: 0.48,
        metalness: 0.05,
      });
      const body = new THREE.Mesh(candleGeo, candleMat);
      body.position.set(slot.x, slot.y + 0.28, slot.z);
      cakeAssembly.add(body);

      const wick = new THREE.Mesh(wickGeo, wickMat);
      wick.position.set(slot.x, slot.y + 0.59, slot.z);
      cakeAssembly.add(wick);

      const flameMat = new THREE.SpriteMaterial({
        map: flameTex,
        transparent: true,
        opacity: 0.98,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const flame = new THREE.Sprite(flameMat);
      flame.position.set(slot.x, slot.y + 0.74, slot.z);
      flame.scale.set(0.22, 0.34, 1);
      cakeAssembly.add(flame);

      const haloMat = new THREE.SpriteMaterial({
        map: starTex,
        color: 0xffc66d,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(slot.x, slot.y + 0.72, slot.z);
      halo.scale.set(0.62, 0.62, 1);
      cakeAssembly.add(halo);

      candles.push({
        flame,
        halo,
        topPos: new THREE.Vector3(slot.x, slot.y + 0.64, slot.z),
        lit: true,
        phase: idx * 1.37,
        baseScaleY: 0.34,
      });
    });

    const candleLight = new THREE.PointLight(0xffbd59, 2.8, 12, 1.45);
    candleLight.position.set(0, tier3TopY + 1.05, 0.25);
    cakeAssembly.add(candleLight);

    cozyRoot.add(cakeAssembly);

    // 4B-2. Part A (Cut the Cake) 3D Props: Knife, 3D Dotted Guide Line, Serving Plate, Pre-built Wedge Slice
    const cakeKnife = createCakeKnife(THREE);
    cakeKnife.visible = false;
    cakeKnife.position.set(-1.35, tier3TopY + 1.45, 0.45);
    cakeKnife.rotation.set(0.18, -0.35, -0.14);
    cozyRoot.add(cakeKnife);

    const guideDotsGroup = new THREE.Group();
    guideDotsGroup.visible = false;
    const guideDotGeo = new THREE.SphereGeometry(0.045, 8, 8);
    const guideDotMat = new THREE.MeshBasicMaterial({
      color: 0xf4c97a,
      transparent: true,
      opacity: 0.92,
    });
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      const dot = new THREE.Mesh(guideDotGeo, guideDotMat);
      dot.position.set(0.35, tier3TopY + 1.65 - t * 1.75, 0.55);
      guideDotsGroup.add(dot);
    }
    cozyRoot.add(guideDotsGroup);

    // Waiting dessert plate positioned to the front-right on the round table
    const servePlateGroup = new THREE.Group();
    servePlateGroup.visible = false;
    const servePlateMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.52, 0.06, 24),
      plateMat
    );
    servePlateMesh.position.y = 0.032;
    servePlateGroup.add(servePlateMesh);
    const servePlateRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.66, 0.018, 8, 32),
      tableTrimMat
    );
    servePlateRim.rotation.x = Math.PI / 2;
    servePlateRim.position.y = 0.062;
    servePlateGroup.add(servePlateRim);
    servePlateGroup.position.set(1.95, 0.01, 1.55);
    cozyRoot.add(servePlateGroup);

    // Pre-built 3D wedge slice (slides smoothly out of the cake onto the dessert plate)
    const cutSliceGroup = createCakeSliceOnPlate(THREE, { isHero: false, includePlate: false });
    cutSliceGroup.visible = false;
    cutSliceGroup.scale.setScalar(1.18);
    cutSliceGroup.position.set(0.55, cakeBaseY + 0.04, 0.62);
    cutSliceGroup.rotation.y = -Math.PI * 0.25;
    cozyRoot.add(cutSliceGroup);

    // 4C. Warm Party String Lights Draped Across Background
    const stringLightsGroup = new THREE.Group();
    const cordMat = new THREE.MeshBasicMaterial({ color: 0x16161c });
    const bulbGeo = new THREE.SphereGeometry(0.088, 10, 10);
    const bulbPalette = [0xffd88a, 0xffb88c, 0xffe8a3, 0xf7d7af];
    const bulbHalos: ThreeTypes.Sprite[] = [];

    const addStringArc = (z: number, yStart: number, sag: number, bulbCount: number) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-6.2, yStart + 0.5, z),
        new THREE.Vector3(-2.6, yStart - sag * 0.65, z),
        new THREE.Vector3(0, yStart - sag, z),
        new THREE.Vector3(2.6, yStart - sag * 0.65, z),
        new THREE.Vector3(6.2, yStart + 0.5, z),
      ]);
      const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.014, 5, false), cordMat);
      stringLightsGroup.add(cord);

      for (let i = 1; i <= bulbCount; i++) {
        const t = i / (bulbCount + 1);
        const pt = curve.getPoint(t);
        const hex = bulbPalette[i % bulbPalette.length];

        const bulb = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: hex }));
        bulb.position.set(pt.x, pt.y - 0.09, pt.z);
        stringLightsGroup.add(bulb);

        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: bokehTex,
            color: hex,
            transparent: true,
            opacity: 0.62,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        glow.position.copy(bulb.position);
        glow.scale.set(0.75, 0.75, 1);
        stringLightsGroup.add(glow);
        bulbHalos.push(glow);
      }
    };

    addStringArc(-4.1, 3.85, 1.05, 9);
    addStringArc(-5.8, 4.75, 0.85, 8);
    cozyRoot.add(stringLightsGroup);

    // 4D. Soft Background Bokeh Particles
    const bokehCount = isPortrait ? 65 : 95;
    const bokehPositions = new Float32Array(bokehCount * 3);
    const bokehColors = new Float32Array(bokehCount * 3);
    const bokehPalette = [
      new THREE.Color('#f0bd78'),
      new THREE.Color('#ffba92'),
      new THREE.Color('#f9dfb1'),
      new THREE.Color('#ffe5b4'),
    ];

    for (let i = 0; i < bokehCount; i++) {
      const i3 = i * 3;
      bokehPositions[i3] = (Math.random() - 0.5) * 16;
      bokehPositions[i3 + 1] = Math.random() * 7.5 - 0.6;
      bokehPositions[i3 + 2] = -3.8 - Math.random() * 8.5;

      const c = bokehPalette[i % bokehPalette.length];
      bokehColors[i3] = c.r;
      bokehColors[i3 + 1] = c.g;
      bokehColors[i3 + 2] = c.b;
    }

    const bokehGeo = new THREE.BufferGeometry();
    bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPositions, 3));
    bokehGeo.setAttribute('color', new THREE.BufferAttribute(bokehColors, 3));
    const bokehMat = new THREE.PointsMaterial({
      size: isPortrait ? 0.72 : 0.82,
      map: bokehTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const bokehPoints = new THREE.Points(bokehGeo, bokehMat);
    cozyRoot.add(bokehPoints);

    // 4E. Dynamic Smoke & Confetti Containers
    const smokePuffs: SmokePuff[] = [];
    const wishStars: WishStar[] = [];
    const confettiPieces: ConfettiPiece[] = [];
    const confettiGeo = new THREE.PlaneGeometry(0.14, 0.085);
    const confettiColors = [0xf4c97a, 0xdc8f79, 0xeaa583, 0xf2c96e, 0xe8a276, 0xffb703];

    const spawnSmokeAt = (origin: ThreeTypes.Vector3) => {
      for (let i = 0; i < 6; i++) {
        const mat = new THREE.SpriteMaterial({
          map: smokeTex,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.position.set(
          origin.x + (Math.random() - 0.5) * 0.07,
          origin.y + i * 0.04,
          origin.z + (Math.random() - 0.5) * 0.07
        );
        const startSize = 0.14 + Math.random() * 0.08;
        sprite.scale.set(startSize, startSize, 1);
        cakeAssembly.add(sprite);

        smokePuffs.push({
          sprite,
          vx: (Math.random() - 0.5) * 0.24,
          vy: 0.52 + Math.random() * 0.36,
          vz: (Math.random() - 0.5) * 0.2,
          age: 0,
          life: 1.45 + Math.random() * 0.65,
        });
      }
    };

    const releaseWishStars = (origin: ThreeTypes.Vector3) => {
      for (let i = 0; i < 8; i++) {
        const material = new THREE.SpriteMaterial({
          map: starTex,
          color: i % 3 === 0 ? 0xffe8bb : 0xf0bd78,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const sprite = new THREE.Sprite(material);
        sprite.position.set(origin.x, origin.y + 0.12, origin.z);
        const size = 0.12 + Math.random() * 0.11;
        sprite.scale.set(size, size, 1);
        cakeAssembly.add(sprite);
        wishStars.push({
          sprite,
          vx: (Math.random() - 0.5) * 1.1,
          vy: 1.25 + Math.random() * 1.15,
          vz: (Math.random() - 0.5) * 0.9,
          age: 0,
          life: 2.2 + Math.random() * 0.9,
        });
      }
    };

    const spawnConfettiBurst = (burstCount?: number) => {
      const count = burstCount ?? (isPortrait ? 65 : 90);
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: confettiColors[i % confettiColors.length],
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(confettiGeo, mat);
        mesh.position.set(
          (Math.random() - 0.5) * 0.55,
          tier3TopY + 0.55,
          (Math.random() - 0.5) * 0.55
        );
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * 3.1;
        cozyRoot.add(mesh);

        confettiPieces.push({
          mesh,
          vx: Math.cos(angle) * speed,
          vy: 3.4 + Math.random() * 3.4,
          vz: Math.sin(angle) * speed,
          rx: (Math.random() - 0.5) * 9,
          ry: (Math.random() - 0.5) * 9,
          rz: (Math.random() - 0.5) * 9,
          age: 0,
        });
      }
    };

    // 5. Galaxy Collapse -> Cozy Scene Entrance Animation
    cozyRoot.scale.setScalar(prefersReduced ? 1 : 0.01);
    const collapseState = { t: 0 };
    const introTl = gsap.timeline({ paused: true });
    introTl
      .to(collapseState, {
        t: 1,
        duration: prefersReduced ? 0 : 1.2,
        ease: 'expo.in',
        onComplete: () => {
          collapseStars.visible = false;
        },
      })
      .to(
        cozyRoot.scale,
        {
          x: isPortrait ? 0.78 : 1,
          y: isPortrait ? 0.78 : 1,
          z: isPortrait ? 0.78 : 1,
          duration: prefersReduced ? 0 : 1.1,
          ease: 'expo.out',
        },
        0.2
      )
      .to(
        cozyRoot.position,
        {
          y: 0,
          duration: prefersReduced ? 0 : 1.1,
          ease: 'expo.out',
        },
        0.15
      )
      .call(() => {
        ctx.audio.playSfx('cakeDrop');
      }, undefined, 0.92);
    activeTimelines.push(introTl);

    // 6. Semantic DOM Overlays (Step A: Wish -> Step B: Blow -> Step C: Cut the cake)
    const wrapper = document.createElement('section');
    wrapper.className =
      'w-full h-full flex flex-col items-center justify-end px-4 sm:px-6 pb-20 sm:pb-24 pt-16 pointer-events-none';
    wrapper.setAttribute('aria-label', 'Cake Ceremony');

    const srTitle = document.createElement('h1');
    srTitle.className = 'sr-only';
    srTitle.textContent = `Birthday Cake Ceremony for ${friendName}`;
    wrapper.appendChild(srTitle);

    // --- sapthesh/Birthday: Top Glowing Bulbs + Floating Balloons (b1..b7) + Balloon Border ---
    const bulbColors = ['yellow', 'red', 'blue', 'green', 'pink', 'orange'];
    const bulbsRow = document.createElement('div');
    bulbsRow.className =
      'fixed top-2 left-1/2 -translate-x-1/2 z-10 w-full max-w-[520px] px-4 flex items-start justify-between pointer-events-none';
    const bulbImgs: HTMLImageElement[] = [];
    bulbColors.forEach((col) => {
      const img = document.createElement('img');
      img.src = '/birthday-assets/bulb.png';
      img.alt = '';
      img.dataset.litSrc = `/birthday-assets/bulb_${col}.png`;
      img.className = 'w-7 h-7 sm:w-9 sm:h-9 object-contain opacity-45 transition-all duration-500';
      bulbsRow.appendChild(img);
      bulbImgs.push(img);
    });
    wrapper.appendChild(bulbsRow);

    const balloonLayer = document.createElement('div');
    balloonLayer.className = 'fixed inset-0 z-10 pointer-events-none overflow-hidden';
    balloonLayer.setAttribute('aria-hidden', 'true');
    const balloonFiles = ['b1.png', 'b2.png', 'b3.png', 'b4.png', 'b5.png', 'b6.png', 'b7.png'];
    // Place balloons along left and right edges so they never overlap each other or the center 3D cake
    const balloonSlots = [
      { side: 'left', offset: '2%', targetY: 0.72 },
      { side: 'left', offset: '8%', targetY: 0.46 },
      { side: 'left', offset: '4%', targetY: 0.22 },
      { side: 'right', offset: '2%', targetY: 0.74 },
      { side: 'right', offset: '8%', targetY: 0.48 },
      { side: 'right', offset: '4%', targetY: 0.24 },
      { side: 'left', offset: '13%', targetY: 0.62 },
    ];
    const balloonEls: Array<{ el: HTMLDivElement; targetY: number }> = [];
    balloonFiles.forEach((file, i) => {
      const slot = balloonSlots[i];
      const bWrap = document.createElement('div');
      bWrap.className = 'absolute -bottom-32 w-12 h-16 sm:w-16 sm:h-22 opacity-0';
      if (slot.side === 'left') {
        bWrap.style.left = slot.offset;
      } else {
        bWrap.style.right = slot.offset;
      }
      const bImg = document.createElement('img');
      bImg.src = `/birthday-assets/${file}`;
      bImg.alt = '';
      bImg.className = 'w-full h-full object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.65)]';
      bWrap.appendChild(bImg);
      balloonLayer.appendChild(bWrap);
      balloonEls.push({ el: bWrap, targetY: slot.targetY });
    });
    wrapper.appendChild(balloonLayer);

    // --- Real Floating Light Toggle Button (no bulky paragraph box) ---
    const lightsToggleBtn = document.createElement('button');
    lightsToggleBtn.type = 'button';
    lightsToggleBtn.className =
      'gold-cta pointer-events-auto min-h-[50px] px-8 py-3 rounded-full font-display font-semibold text-base whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f0bd78]';
    lightsToggleBtn.textContent = 'Turn on lights';

    const photoGuide = document.createElement('button');
    photoGuide.type = 'button';
    photoGuide.className =
      'cake-photo-guide fixed right-3 sm:right-8 z-30 pointer-events-auto flex max-w-[172px] items-center gap-2 rounded-2xl border border-[#f0bd78]/65 bg-[#271820]/90 p-2 pr-3 text-left shadow-[0_12px_35px_rgba(0,0,0,0.45)] backdrop-blur-md cursor-pointer hover:border-[#ffe0aa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0bd78] disabled:cursor-wait';
    const guidePortrait = document.createElement('img');
    guidePortrait.src = '/people/tammana.PNG';
    guidePortrait.alt = 'Tammana';
    guidePortrait.className = 'h-12 w-12 shrink-0 rounded-xl border border-[#f0bd78]/70 object-cover';
    const guideText = document.createElement('span');
    guideText.className = 'font-display text-[11px] sm:text-xs leading-snug text-[#fff2de]';
    guideText.textContent = 'Tap me to begin';
    photoGuide.setAttribute('aria-label', 'Tap Tammana to begin');
    photoGuide.append(guidePortrait, guideText);
    wrapper.appendChild(photoGuide);
    activeTimelines.push(gsap.to(photoGuide, { y: -6, duration: 2.2, ease: 'sine.inOut', repeat: -1, yoyo: true }));

    // --- Floating "Tap to blow" Button (no bulky paragraph box) ---
    const blowBtn = document.createElement('button');
    blowBtn.type = 'button';
    blowBtn.className =
      'gold-cta pointer-events-auto min-h-[52px] px-9 py-3 rounded-full font-display font-semibold text-base whitespace-nowrap shrink-0 cursor-pointer hidden opacity-0 translate-y-4 transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f0bd78]';
    blowBtn.textContent = 'Tap to blow';

    // --- Vertical Cake Cut Interactive Dotted Swipe Overlay ---
    const swipeZone = document.createElement('div');
    swipeZone.className =
      'fixed left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-auto w-[68px] h-[200px] sm:h-[230px] hidden opacity-0 items-center justify-center touch-none select-none';
    swipeZone.setAttribute('data-testid', 'cake-swipe-zone');

    const swipeTrack = document.createElement('div');
    swipeTrack.className =
      'relative h-full w-[54px] flex justify-center cursor-grab active:cursor-grabbing';

    const dottedLine = document.createElement('div');
    dottedLine.className =
      'h-full border-l-[3px] border-dashed border-[#f0bd78]/90 drop-shadow-[0_0_8px_rgba(244,201,122,0.7)]';

    const swipeFill = document.createElement('div');
    swipeFill.className =
      'absolute top-0 left-1/2 -translate-x-1/2 w-[3px] bg-[#fff4d2] rounded-full pointer-events-none';
    swipeFill.style.height = '0%';

    const swipeHandle = document.createElement('button');
    swipeHandle.type = 'button';
    swipeHandle.setAttribute('aria-label', 'Swipe down across cake to slice');
    swipeHandle.className =
      'gold-cta absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 min-w-[46px] min-h-[46px] rounded-full flex items-center justify-center font-display text-lg font-bold shadow-lg cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0bd78]';
    swipeHandle.textContent = '↓';

    swipeTrack.append(dottedLine, swipeFill, swipeHandle);
    swipeZone.appendChild(swipeTrack);
    wrapper.appendChild(swipeZone);

    const birthdayCheer = document.createElement('div');
    birthdayCheer.className = 'cake-birthday-cheer fixed left-1/2 top-[12%] z-20 pointer-events-none grid w-[min(92vw,580px)] -translate-x-1/2 grid-cols-3 justify-items-center gap-2 opacity-0 sm:grid-cols-5';
    birthdayCheer.style.display = 'none';
    ['Maya', 'Yukti', 'Reena', 'Disha', 'Sneha'].forEach((name) => {
      const friend = document.createElement('div');
      friend.className = 'flex flex-col items-center gap-1 text-center';
      const face = document.createElement('img');
      face.src = `/people/${name.toLowerCase()}.PNG`;
      face.alt = name;
      face.className = 'h-10 w-10 rounded-full border-2 border-[#f0bd78] object-cover shadow-lg sm:h-12 sm:w-12';
      const wish = document.createElement('span');
      wish.className = 'rounded-full border border-[#f0bd78]/50 bg-[#261820]/85 px-2 py-1 font-display text-[9px] leading-tight text-[#fff2de] sm:text-[11px]';
      wish.textContent = 'Happy Birthday!';
      friend.append(face, wish);
      birthdayCheer.appendChild(friend);
    });
    wrapper.appendChild(birthdayCheer);

    // --- Short Floating Hint while swiping vertically ---
    const swipePromptText = document.createElement('p');
    swipePromptText.className =
      'pointer-events-none font-display text-sm sm:text-base text-[#fff2de] [text-shadow:0_2px_12px_rgba(0,0,0,0.9)] hidden opacity-0 translate-y-2';
    swipePromptText.textContent = 'Swipe down to cut the cake';

    // --- Floating "Continue" Button after slicing ---
    const slicedContinueBtn = document.createElement('button');
    slicedContinueBtn.type = 'button';
    slicedContinueBtn.className =
      'gold-cta pointer-events-auto min-h-[48px] px-8 py-2.5 rounded-full font-display font-semibold text-base whitespace-nowrap shrink-0 cursor-pointer hidden opacity-0 translate-y-4 transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f0bd78]';
    slicedContinueBtn.textContent = 'Continue';

    ctx.overlayHost.appendChild(wrapper);

    ctx.setPhase('lights');

    let lightsOn = false;
    let cakeRevealed = false;
    let guideStage: 'lights' | 'blow' | 'cut' | 'continue' | 'busy' = 'lights';

    const onToggleLights = () => {
      lightsOn = !lightsOn;
      ctx.audio.playSfx(lightsOn ? 'lights' : 'click');
      setBirthdayWish(`May this next year bring you the kind of joy that stays.`);

      if (lightsOn) {
        guideStage = 'blow';
        guideText.textContent = 'Make a wish, then tap me to blow';
        ctx.audio.speak('Make a wish, then blow the candles.');
        photoGuide.setAttribute('aria-label', 'Tap Tammana to blow the candles');
        lightsToggleBtn.textContent = 'Turn off lights';
        bulbImgs.forEach((img, idx) => {
          if (img.dataset.litSrc) img.src = img.dataset.litSrc;
          img.classList.remove('opacity-45');
          img.classList.add('opacity-100', 'drop-shadow-[0_0_14px_rgba(244,201,122,0.85)]');
          gsap.to(img, {
            scale: 1.12,
            rotation: idx % 2 === 0 ? 5 : -5,
            duration: 1.1 + idx * 0.12,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
        });

        gsap.to(hemiLight, { intensity: 0.85, duration: 0.8, ease: 'power2.out' });
        gsap.to(keyLight, { intensity: 1.05, duration: 0.8, ease: 'power2.out' });
        gsap.to(rimLight, { intensity: 0.48, duration: 0.8, ease: 'power2.out' });

        if (!cakeRevealed) {
          cakeRevealed = true;
          // Move light toggle to top-left corner as a persistent real light switch
          lightsToggleBtn.className =
            'glass-button-secondary fixed top-4 left-4 sm:top-6 sm:left-6 z-30 pointer-events-auto min-h-[42px] px-4 py-2 rounded-full font-display font-semibold text-xs sm:text-sm text-[#fff2de] hover:border-[#f0bd78]/55 cursor-pointer transition-colors duration-150';

          // Launch floating b1..b7 balloons along left/right edges
          balloonEls.forEach(({ el: bEl, targetY }, idx) => {
            gsap.to(bEl, {
              y: -(window.innerHeight * targetY),
              opacity: 0.92,
              duration: 4.8 + idx * 0.3,
              delay: idx * 0.12,
              ease: 'sine.out',
              onComplete: () => {
                gsap.to(bEl, {
                  y: `-=${10 + (idx % 3) * 4}`,
                  rotation: idx % 2 === 0 ? 4 : -4,
                  duration: 2.2 + idx * 0.2,
                  repeat: -1,
                  yoyo: true,
                  ease: 'sine.inOut',
                });
              },
            });
          });

          // Reveal floating "Tap to blow" button
          blowBtn.classList.remove('hidden');
          gsap.to(blowBtn, {
            opacity: 1,
            y: 0,
            duration: 0.5,
            delay: 0.55,
            ease: 'power3.out',
          });
          ctx.setPhase('candles');
        }
      } else {
        guideStage = 'lights';
        guideText.textContent = 'Tap me to begin';
        lightsToggleBtn.textContent = 'Turn on lights';
        bulbImgs.forEach((img) => {
          gsap.killTweensOf(img);
          img.src = '/birthday-assets/bulb.png';
          img.classList.add('opacity-45');
          img.classList.remove('opacity-100', 'drop-shadow-[0_0_14px_rgba(244,201,122,0.85)]');
          gsap.set(img, { scale: 1, rotation: 0 });
        });
        gsap.to(hemiLight, { intensity: 0.2, duration: 0.6, ease: 'power2.out' });
        gsap.to(keyLight, { intensity: 0.22, duration: 0.6, ease: 'power2.out' });
        gsap.to(rimLight, { intensity: 0.15, duration: 0.6, ease: 'power2.out' });
      }
    };

    lightsToggleBtn.addEventListener('click', onToggleLights);
    cleanupDomListeners.push(() => lightsToggleBtn.removeEventListener('click', onToggleLights));

    // State for blowing out candles
    let blowTriggered = false;
    let litCount = candles.length;

    const triggerBlowOut = () => {
      if (blowTriggered || destroyed) return;
      blowTriggered = true;
      stopMicrophone();
      blowBtn.disabled = true;
      blowBtn.textContent = 'Blowing out candles...';
      guideStage = 'busy';
      guideText.textContent = 'Watch the candles';
      ctx.setPhase('blowing');

      // Extinguish the 5 candles one by one with rising smoke particles
      candles.forEach((candle, idx) => {
        const delayMs = idx * 210;
        const tid = window.setTimeout(() => {
          if (destroyed) return;
          candle.lit = false;
          litCount = Math.max(0, litCount - 1);

          gsap.to(candle.flame.material, { opacity: 0, duration: 0.22, ease: 'power2.out' });
          gsap.to(candle.halo.material, { opacity: 0, duration: 0.28, ease: 'power2.out' });
          gsap.to(candle.flame.scale, { x: 0.04, y: 0.04, duration: 0.22, ease: 'power2.in' });

          spawnSmokeAt(candle.topPos);
          releaseWishStars(candle.topPos);
          ctx.audio.playSfx('candleOut', idx);

          // Final candle out -> pop sound + confetti burst + show "Cut the cake"
          if (idx === candles.length - 1) {
            const celebrateTid = window.setTimeout(() => {
              if (destroyed) return;
              spawnConfettiBurst();
              ctx.audio.playSfx('pop');
              ctx.setPhase('blown');

              gsap.to(blowBtn, {
                opacity: 0,
                y: 12,
                duration: 0.35,
                ease: 'power2.in',
                onComplete: () => {
                  blowBtn.classList.add('hidden');
                  enterCutCakeStep();
                },
              });
            }, 340);
            activeTimeouts.push(celebrateTid);
          }
        }, delayMs);
        activeTimeouts.push(tid);
      });
    };

    const startMicrophoneListening = async () => {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        return; // Silently use button-only fallback
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (destroyed || blowTriggered) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const node = audioCtx.createAnalyser();
        node.fftSize = 256;
        source.connect(node);

        micStream = stream;
        micAudioCtx = audioCtx;
        analyser = node;
        micSamples = new Uint8Array(new ArrayBuffer(node.fftSize));
        micActive = true;
      } catch {
        // Permission denied or no mic: silently keep the "Tap to blow" button only
      }
    };

    // Event handlers
    const onBlowClick = () => {
      triggerBlowOut();
    };

    // --- Part A: Cut the Cake State & Interactions ---
    let cuttingPhaseActive = false;
    let sliceCompleted = false;
    let draggingSwipe = false;
    let swipeProgress = 0;
    let cameraShakeTrauma = 0;

    const updateSwipeVisuals = (progress: number) => {
      swipeProgress = progress;
      const pct = `${Math.round(progress * 100)}%`;
      swipeFill.style.height = pct;
      swipeHandle.style.top = pct;
      // Move 3D knife vertically downward into the cake as the user swipes down
      cakeKnife.position.x = 0.35;
      cakeKnife.position.y = tier3TopY + 1.65 - progress * 1.75;
      cakeKnife.position.z = 0.55;
      cakeKnife.rotation.z = -0.14 - progress * 0.16;
    };

    const executeCakeCutAnimation = () => {
      if (sliceCompleted || destroyed) return;
      sliceCompleted = true;
      draggingSwipe = false;
      cuttingPhaseActive = false;
      ctx.setPhase('cutting');
      guideStage = 'busy';
      guideText.textContent = 'Watch the slice';
      birthdayCheer.style.display = 'grid';
      gsap.fromTo(birthdayCheer, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' });

      // Hide swipe overlay & 3D dotted guide
      gsap.to([swipeZone, swipePromptText], {
        opacity: 0,
        duration: 0.25,
        onComplete: () => {
          swipeZone.classList.add('hidden');
          swipeZone.classList.remove('flex');
          swipePromptText.classList.add('hidden');
        },
      });
      guideDotsGroup.visible = false;

      // Soft knife slicing sound + subtle camera shake
      ctx.audio.playSfx('knifeSlice');
      cameraShakeTrauma = 0.72;

      const sliceTl = gsap.timeline();
      sliceTl
        // Finish downward vertical cut through the cake
        .to(cakeKnife.position, {
          x: 0.35,
          y: tier3TopY - 0.35,
          z: 0.55,
          duration: 0.24,
          ease: 'power3.in',
        })
        .to(
          cakeKnife.rotation,
          {
            z: -0.32,
            duration: 0.24,
            ease: 'power2.inOut',
          },
          '<'
        )
        // Lift knife smoothly up and out
        .to(cakeKnife.position, {
          x: 2.3,
          y: tier3TopY + 2.4,
          z: 1.1,
          duration: 0.45,
          ease: 'power2.out',
          onComplete: () => {
            cakeKnife.visible = false;
          },
        })
        // Slide pre-built wedge slice out onto the ceramic plate
        .call(
          () => {
            cutSliceGroup.visible = true;
            cutSliceGroup.position.set(0.62, cakeBaseY + 0.12, 0.65);
          },
          [],
          '-=0.32'
        )
        .to(
          cutSliceGroup.position,
          {
            x: servePlateGroup.position.x,
            y: servePlateGroup.position.y + 0.068,
            z: servePlateGroup.position.z,
            duration: 0.65,
            ease: 'power3.out',
          },
          '-=0.3'
        )
        .to(
          cutSliceGroup.rotation,
          {
            y: -Math.PI * 0.68,
            duration: 0.65,
            ease: 'power2.out',
          },
          '<'
        )
        // A small celebration as the slice reaches its plate.
        .call(() => {
          ctx.audio.playSfx('sliceDrop');
          spawnConfettiBurst(isPortrait ? 38 : 54);
          ctx.audio.playSfx('pop');
        })
        // Show floating Continue button
        .call(() => {
          ctx.setPhase('sliced');
          guideStage = 'continue';
          photoGuide.disabled = false;
          guideText.textContent = 'Keep going';
          photoGuide.setAttribute('aria-label', 'Tap Tammana to continue');
          slicedContinueBtn.classList.remove('hidden');
          gsap.to(slicedContinueBtn, {
            opacity: 1,
            y: 0,
            duration: 0.5,
            ease: 'power3.out',
          });
        }, [], '+=0.25');

      activeTimelines.push(sliceTl);
    };

    const enterCutCakeStep = () => {
      cuttingPhaseActive = true;
      ctx.setPhase('cut-ready');
      guideStage = 'cut';
      photoGuide.disabled = false;
      guideText.textContent = 'Swipe the knife down';
      photoGuide.setAttribute('aria-label', 'Find the knife swipe on the cake');

      // Show 3D knife vertically poised above the cake, vertical dotted guide line, and serving plate
      cakeKnife.visible = true;
      cakeKnife.position.set(0.35, tier3TopY + 2.4, 0.55);
      cakeKnife.rotation.set(0.18, -0.35, -0.14);
      guideDotsGroup.visible = true;
      servePlateGroup.visible = true;
      servePlateGroup.scale.setScalar(0.01);

      gsap.to(cakeKnife.position, {
        y: tier3TopY + 1.65,
        duration: 0.55,
        ease: 'power3.out',
      });
      gsap.to(servePlateGroup.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.55,
        ease: 'power2.out',
      });

      swipeZone.classList.remove('hidden');
      swipeZone.classList.add('flex');
      swipePromptText.classList.remove('hidden');

      gsap.to(swipeZone, { opacity: 1, duration: 0.45, ease: 'power2.out' });
      gsap.to(swipePromptText, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' });
    };

    const onSwipePointerDown = (e: PointerEvent) => {
      if (!cuttingPhaseActive || sliceCompleted) return;
      draggingSwipe = true;
      try {
        swipeTrack.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      const rect = swipeTrack.getBoundingClientRect();
      const prog = computeSwipeProgress(e.clientY, rect.top, rect.height);
      updateSwipeVisuals(prog);
      if (isSwipeCutComplete(prog)) {
        executeCakeCutAnimation();
      }
    };

    const onSwipePointerMove = (e: PointerEvent) => {
      if (!draggingSwipe || !cuttingPhaseActive || sliceCompleted) return;
      const rect = swipeTrack.getBoundingClientRect();
      const prog = computeSwipeProgress(e.clientY, rect.top, rect.height);
      updateSwipeVisuals(prog);
      if (isSwipeCutComplete(prog)) {
        executeCakeCutAnimation();
      }
    };

    const onSwipePointerUp = () => {
      if (!draggingSwipe || sliceCompleted) return;
      draggingSwipe = false;
      if (!isSwipeCutComplete(swipeProgress)) {
        // Smoothly spring back if user released early
        const resetProxy = { p: swipeProgress };
        gsap.to(resetProxy, {
          p: 0,
          duration: 0.3,
          ease: 'power2.out',
          onUpdate: () => updateSwipeVisuals(resetProxy.p),
        });
      }
    };

    const onSwipeHandleKeyDown = (e: KeyboardEvent) => {
      if (!cuttingPhaseActive || sliceCompleted) return;
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        const proxy = { p: swipeProgress };
        gsap.to(proxy, {
          p: 1,
          duration: 0.35,
          ease: 'power2.inOut',
          onUpdate: () => updateSwipeVisuals(proxy.p),
          onComplete: () => executeCakeCutAnimation(),
        });
      }
    };

    const onSlicedContinue = () => {
      ctx.audio.playSfx('click');
      slicedContinueBtn.disabled = true;
      guideStage = 'busy';
      photoGuide.disabled = true;
      ctx.nextChapter();
    };

    const onPhotoGuideClick = () => {
      if (guideStage === 'lights') onToggleLights();
      else if (guideStage === 'blow') {
        ctx.audio.playSfx('click');
        triggerBlowOut();
      }
      else if (guideStage === 'cut') {
        ctx.audio.playSfx('click');
        swipeHandle.focus();
        gsap.fromTo(swipeZone, { scale: 1 }, { scale: 1.08, duration: 0.22, yoyo: true, repeat: 1 });
      }
      else if (guideStage === 'continue') onSlicedContinue();
      else if (guideStage === 'busy') {
        guideText.textContent = sliceCompleted ? 'Wait for the slice to finish' : 'Wait for the candles to go out';
      }
    };
    photoGuide.addEventListener('click', onPhotoGuideClick);
    cleanupDomListeners.push(() => photoGuide.removeEventListener('click', onPhotoGuideClick));

    blowBtn.addEventListener('click', onBlowClick);
    swipeTrack.addEventListener('pointerdown', onSwipePointerDown);
    swipeTrack.addEventListener('pointermove', onSwipePointerMove);
    swipeTrack.addEventListener('pointerup', onSwipePointerUp);
    swipeTrack.addEventListener('pointercancel', onSwipePointerUp);
    swipeHandle.addEventListener('keydown', onSwipeHandleKeyDown);
    slicedContinueBtn.addEventListener('click', onSlicedContinue);

    cleanupDomListeners.push(
      () => blowBtn.removeEventListener('click', onBlowClick),
      () => swipeTrack.removeEventListener('pointerdown', onSwipePointerDown),
      () => swipeTrack.removeEventListener('pointermove', onSwipePointerMove),
      () => swipeTrack.removeEventListener('pointerup', onSwipePointerUp),
      () => swipeTrack.removeEventListener('pointercancel', onSwipePointerUp),
      () => swipeHandle.removeEventListener('keydown', onSwipeHandleKeyDown),
      () => slicedContinueBtn.removeEventListener('click', onSlicedContinue),
    );

    // 7. Continuous 3D Render Loop (flickering flames, bokeh drift, mic check, smoke & confetti)
    let smoothedLightIntensity = 2.8;
    let consecutiveBlowFrames = 0;

    loop = createLoopController(
      managed.renderer,
      (delta, elapsed) => {
        if (!scene || !managed) return;

        // Galaxy collapse animation during first second
        if (collapseStars.visible) {
          const p = collapseState.t;
          const shrink = 1 - p * 0.92;
          const spin = p * 2.4;
          const cosS = Math.cos(spin);
          const sinS = Math.sin(spin);
          for (let i = 0; i < collapseCount; i++) {
            const i3 = i * 3;
            const ox = collapseOrig[i3] * shrink;
            const oy = 1.6 + (collapseOrig[i3 + 1] - 1.6) * shrink;
            const oz = collapseOrig[i3 + 2] * shrink;
            collapsePos[i3] = ox * cosS - oz * sinS;
            collapsePos[i3 + 1] = oy;
            collapsePos[i3 + 2] = ox * sinS + oz * cosS;
          }
          collapsePosAttr.needsUpdate = true;
          collapseMat.opacity = Math.max(0, 1 - p * 1.05);
        }

        // Gentle cozy showcase rotation of the cake & camera sway (paused while aligning knife cut)
        if (!cuttingPhaseActive && !sliceCompleted) {
          cakeAssembly.rotation.y = prefersReduced ? 0 : Math.sin(elapsed * 0.32) * 0.24;
        } else {
          cakeAssembly.rotation.y += (0 - cakeAssembly.rotation.y) * Math.min(1, delta * 6);
        }

        // Subtle decaying camera shake (trauma * trauma) on cake cut
        let shakeX = 0;
        let shakeY = 0;
        if (cameraShakeTrauma > 0.001) {
          const sq = cameraShakeTrauma * cameraShakeTrauma;
          shakeX = Math.sin(elapsed * 54) * 0.16 * sq;
          shakeY = Math.cos(elapsed * 47) * 0.12 * sq;
          cameraShakeTrauma = Math.max(0, cameraShakeTrauma - delta * 1.9);
        }

        camera.position.x = (prefersReduced ? 0 : Math.sin(elapsed * 0.26) * 0.35) + shakeX;
        camera.position.y = baseCamY + shakeY;
        camera.lookAt(0, lookTargetY, 0);

        // Subtle hover bob on knife while waiting for swipe
        if (cuttingPhaseActive && !draggingSwipe && !sliceCompleted) {
          cakeKnife.position.y = tier3TopY + 1.25 + Math.sin(elapsed * 4.2) * 0.07;
        }

        // Animate lit candle flames & flickering warm point light
        for (let i = 0; i < candles.length; i++) {
          const c = candles[i];
          if (!c.lit) continue;
          const flicker = prefersReduced
            ? 0
            : Math.sin(elapsed * 14 + c.phase) * 0.028 +
              Math.sin(elapsed * 23 + c.phase * 1.7) * 0.016;
          c.flame.scale.set(0.21 + flicker * 0.45, c.baseScaleY + flicker, 1);
          c.flame.position.x = c.topPos.x + (prefersReduced ? 0 : Math.sin(elapsed * 9 + c.phase) * 0.012);
          c.flame.rotation.z = prefersReduced ? 0 : Math.sin(elapsed * 10 + c.phase) * 0.08;
          c.halo.scale.setScalar(0.62 + flicker * 1.6);
        }

        const flickerNoise =
          Math.sin(elapsed * 13.5) * 0.22 + Math.cos(elapsed * 21.3) * 0.14;
        const targetIntensity = getCandleLightIntensity(litCount, candles.length, flickerNoise, 2.8);
        const dampAlpha = 1 - Math.exp(-8 * delta);
        smoothedLightIntensity += (targetIntensity - smoothedLightIntensity) * dampAlpha;
        candleLight.intensity = Math.max(0, smoothedLightIntensity);

        // Gently twinkle string-light halos & drift bokeh particles
        for (let i = 0; i < bulbHalos.length; i++) {
          const s = 0.72 + (prefersReduced ? 0 : Math.sin(elapsed * 2.1 + i * 0.9) * 0.09);
          bulbHalos[i].scale.set(s, s, 1);
        }
        bokehPoints.position.y = prefersReduced ? 0 : Math.sin(elapsed * 0.4) * 0.18;
        bokehPoints.rotation.y = prefersReduced ? 0 : elapsed * 0.015;

        // Check microphone loudness during Step B
        if (micActive && analyser && micSamples && !blowTriggered) {
          analyser.getByteTimeDomainData(micSamples);
          const rms = computeAudioRms(micSamples);
          if (isBlowDetected(rms)) {
            consecutiveBlowFrames += 1;
            if (consecutiveBlowFrames >= 2) {
              triggerBlowOut();
            }
          } else {
            consecutiveBlowFrames = 0;
          }
        }

        // Update rising smoke puffs
        for (let i = smokePuffs.length - 1; i >= 0; i--) {
          const puff = smokePuffs[i];
          puff.age += delta;
          if (puff.age >= puff.life) {
            cakeAssembly.remove(puff.sprite);
            puff.sprite.material.dispose();
            smokePuffs.splice(i, 1);
            continue;
          }
          const ratio = puff.age / puff.life;
          puff.sprite.position.x += (puff.vx + Math.sin(elapsed * 4 + i) * 0.08) * delta;
          puff.sprite.position.y += puff.vy * delta;
          puff.sprite.position.z += puff.vz * delta;
          const sc = 0.15 + ratio * 0.48;
          puff.sprite.scale.set(sc, sc, 1);
          puff.sprite.material.opacity = (1 - ratio) * 0.56;
        }

        // Candle sparks drift upward as stars before the next part of the journey.
        for (let i = wishStars.length - 1; i >= 0; i--) {
          const star = wishStars[i];
          star.age += delta;
          if (star.age >= star.life) {
            cakeAssembly.remove(star.sprite);
            star.sprite.material.dispose();
            wishStars.splice(i, 1);
            continue;
          }
          star.sprite.position.x += star.vx * delta;
          star.sprite.position.y += star.vy * delta;
          star.sprite.position.z += star.vz * delta;
          const progress = star.age / star.life;
          star.sprite.material.opacity = (1 - progress) * 0.92;
          const size = 0.16 + progress * 0.16;
          star.sprite.scale.set(size, size, 1);
        }

        // Update 3D confetti burst physics
        for (let i = confettiPieces.length - 1; i >= 0; i--) {
          const piece = confettiPieces[i];
          piece.age += delta;
          piece.vy -= 5.2 * delta; // gentle gravity
          piece.vx *= 1 - Math.min(1.4 * delta, 0.35); // air drag
          piece.vz *= 1 - Math.min(1.4 * delta, 0.35);

          piece.mesh.position.x += piece.vx * delta;
          piece.mesh.position.y += piece.vy * delta;
          piece.mesh.position.z += piece.vz * delta;

          piece.mesh.rotation.x += piece.rx * delta;
          piece.mesh.rotation.y += piece.ry * delta;
          piece.mesh.rotation.z += piece.rz * delta;

          if (piece.age > 3.2) {
            const mat = piece.mesh.material as ThreeTypes.MeshBasicMaterial;
            mat.opacity = Math.max(0, 1 - (piece.age - 3.2) * 0.9);
            if (mat.opacity <= 0.01) {
              cozyRoot.remove(piece.mesh);
              mat.dispose();
              confettiPieces.splice(i, 1);
            }
          }
        }

        managed.renderer.render(scene, camera);
      },
      managed.isSoftwareGl
    );
    loop.start();
    introTl.play();
  };

  const destroy = () => {
    destroyed = true;
    stopMicrophone();

    cleanupDomListeners.forEach((fn) => fn());
    cleanupDomListeners = [];

    activeTimeouts.forEach((id) => window.clearTimeout(id));
    activeTimeouts = [];

    activeTimelines.forEach((tl) => tl.kill());
    activeTimelines = [];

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
