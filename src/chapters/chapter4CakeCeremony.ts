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
  validateWishInput,
} from '../engine/cakeLogic';
import {
  createCakeKnife,
  createCakeSliceOnPlate,
  playKnifeSliceSound,
} from '../engine/cakeGeometry';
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
  grad.addColorStop(0, 'rgba(5, 4, 16, 0.72)');
  grad.addColorStop(0.7, 'rgba(5, 4, 16, 0.26)');
  grad.addColorStop(1, 'rgba(5, 4, 16, 0)');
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

    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0b0a1f, 0.036);

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);
    const isPortrait = aspect < 0.85;

    const camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
    // Position camera so the 3D cake occupies the upper-center comfortably above the bottom card
    const baseCamY = isPortrait ? 3.85 : 3.35;
    const baseCamZ = isPortrait ? 10.6 : 8.1;
    const lookTargetY = isPortrait ? 0.55 : 0.92;
    camera.position.set(0, baseCamY, baseCamZ);
    camera.lookAt(0, lookTargetY, 0);
    managed.resize(camera);

    // 1. Cozy Warm/Cool Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xa5b4fc, 0x3b243f, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe4c4, 1.05);
    keyLight.position.set(4.5, 7.5, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xb794f4, 0.55);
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
    const cGold = new THREE.Color('#f4c97a');
    const cLav = new THREE.Color('#c4b5fd');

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

    // 4A. Round Party Table + Pedestal + Gold Rim
    const tableGroup = new THREE.Group();
    const tableTopMat = new THREE.MeshStandardMaterial({
      color: 0x261a38,
      roughness: 0.62,
      metalness: 0.08,
    });
    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.35, 0.22, 44), tableTopMat);
    tableTop.position.y = -0.11;
    tableGroup.add(tableTop);

    const tableTrimMat = new THREE.MeshStandardMaterial({
      color: 0xe6bc6c,
      roughness: 0.3,
      metalness: 0.65,
    });
    const tableTrim = new THREE.Mesh(new THREE.TorusGeometry(3.48, 0.032, 10, 64), tableTrimMat);
    tableTrim.rotation.x = Math.PI / 2;
    tableTrim.position.y = -0.02;
    tableGroup.add(tableTrim);

    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x191229,
      roughness: 0.72,
      metalness: 0.12,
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

    // Layer 1 (Bottom tier — warm vanilla cream)
    const tier1H = 0.78;
    const tier1R = 1.54;
    const tier1Mat = new THREE.MeshStandardMaterial({
      color: 0xfff0db,
      roughness: 0.68,
      metalness: 0.02,
    });
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(tier1R, tier1R + 0.03, tier1H, 40), tier1Mat);
    tier1.position.y = cakeBaseY + tier1H / 2;
    cakeAssembly.add(tier1);

    // Layer 2 (Middle tier — soft pastel lavender)
    const tier2H = 0.68;
    const tier2R = 1.18;
    const tier2BaseY = cakeBaseY + tier1H;
    const tier2Mat = new THREE.MeshStandardMaterial({
      color: 0xcab6f7,
      roughness: 0.62,
      metalness: 0.03,
    });
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(tier2R, tier2R + 0.02, tier2H, 36), tier2Mat);
    tier2.position.y = tier2BaseY + tier2H / 2;
    cakeAssembly.add(tier2);

    // Layer 3 (Top tier — cozy buttercream peach)
    const tier3H = 0.58;
    const tier3R = 0.84;
    const tier3BaseY = tier2BaseY + tier2H;
    const tier3TopY = tier3BaseY + tier3H;
    const tier3Mat = new THREE.MeshStandardMaterial({
      color: 0xffd7ba,
      roughness: 0.58,
      metalness: 0.02,
    });
    const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(tier3R, tier3R + 0.015, tier3H, 34), tier3Mat);
    tier3.position.y = tier3BaseY + tier3H / 2;
    cakeAssembly.add(tier3);

    // Drippy Glossy Frosting Top (rich berry-chocolate glaze cap + varied drips around top edge)
    const glazeMat = new THREE.MeshStandardMaterial({
      color: 0x6b2f52,
      roughness: 0.22,
      metalness: 0.08,
    });
    const glazeCap = new THREE.Mesh(new THREE.CylinderGeometry(tier3R + 0.03, tier3R + 0.035, 0.085, 36), glazeMat);
    glazeCap.position.y = tier3TopY + 0.02;
    cakeAssembly.add(glazeCap);

    const dripCount = 15;
    const dripDropGeo = new THREE.SphereGeometry(0.056, 10, 10);
    for (let i = 0; i < dripCount; i++) {
      const angle = (i / dripCount) * Math.PI * 2 + (i % 2) * 0.08;
      const dripLen = 0.14 + ((i * 37) % 10) * 0.025;
      const dx = Math.cos(angle) * (tier3R + 0.015);
      const dz = Math.sin(angle) * (tier3R + 0.015);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, dripLen, 8), glazeMat);
      stem.position.set(dx, tier3TopY - dripLen / 2 + 0.02, dz);
      cakeAssembly.add(stem);

      const tip = new THREE.Mesh(dripDropGeo, glazeMat);
      tip.position.set(dx, tier3TopY - dripLen + 0.01, dz);
      cakeAssembly.add(tip);
    }

    // Decorative Rings of Small Frosting Spheres along each tier base seam
    const pearlGeo = new THREE.SphereGeometry(0.068, 10, 10);
    const goldPearlMat = new THREE.MeshStandardMaterial({
      color: 0xf4c97a,
      roughness: 0.32,
      metalness: 0.35,
    });
    const creamPearlMat = new THREE.MeshStandardMaterial({
      color: 0xfff8eb,
      roughness: 0.45,
      metalness: 0.05,
    });

    const addPearlRing = (count: number, radius: number, y: number, mat: ThreeTypes.Material) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const sphere = new THREE.Mesh(pearlGeo, mat);
        sphere.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
        cakeAssembly.add(sphere);
      }
    };

    addPearlRing(24, tier1R + 0.05, cakeBaseY + 0.055, goldPearlMat);
    addPearlRing(18, tier2R + 0.045, tier2BaseY + 0.055, creamPearlMat);
    addPearlRing(14, tier3R + 0.045, tier3BaseY + 0.052, goldPearlMat);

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
      dot.position.set(-1.2 + t * 2.4, tier3TopY + 0.16, 0.25 + Math.sin(t * Math.PI) * 0.22);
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
    const cordMat = new THREE.MeshBasicMaterial({ color: 0x26213d });
    const bulbGeo = new THREE.SphereGeometry(0.088, 10, 10);
    const bulbPalette = [0xffd88a, 0xffb88c, 0xffe8a3, 0xd9c2ff];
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
      new THREE.Color('#f4c97a'),
      new THREE.Color('#ffba92'),
      new THREE.Color('#b69cff'),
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
    const confettiPieces: ConfettiPiece[] = [];
    const confettiGeo = new THREE.PlaneGeometry(0.14, 0.085);
    const confettiColors = [0xf4c97a, 0xff8fab, 0xc4b5fd, 0x7ae582, 0x9be7ff, 0xffb703];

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
    const collapseState = { t: 0 };
    const introTl = gsap.timeline();
    introTl
      .to(collapseState, {
        t: 1,
        duration: 1.0,
        ease: 'power3.in',
        onComplete: () => {
          collapseStars.visible = false;
        },
      })
      .to(
        cozyRoot.scale,
        {
          x: 1,
          y: 1,
          z: 1,
          duration: 0.95,
          ease: 'power3.out',
        },
        0.15
      )
      .to(
        cozyRoot.position,
        {
          y: 0,
          duration: 0.95,
          ease: 'power3.out',
        },
        0.15
      );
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

    // --- Step A Card: Make a wish ---
    const wishCard = document.createElement('form');
    wishCard.className =
      'glass-card pointer-events-auto w-full max-w-[356px] sm:max-w-[440px] rounded-3xl px-5 py-5 sm:px-7 sm:py-6 flex flex-col gap-3';
    wishCard.setAttribute('novalidate', '');

    const wishKicker = document.createElement('p');
    wishKicker.className = 'text-xs sm:text-sm font-semibold tracking-wide text-[#f4c97a] text-center';
    wishKicker.textContent = 'Chapter 4 · Make a Wish';

    const wishLabel = document.createElement('label');
    wishLabel.htmlFor = 'birthday-wish-input';
    wishLabel.className = 'sr-only';
    wishLabel.textContent = 'Make a wish';

    const inputRow = document.createElement('div');
    inputRow.className = 'flex items-center gap-2.5';

    const wishInput = document.createElement('input');
    wishInput.id = 'birthday-wish-input';
    wishInput.type = 'text';
    wishInput.placeholder = 'Make a wish...';
    wishInput.autocomplete = 'off';
    wishInput.maxLength = 140;
    wishInput.className =
      'flex-1 min-w-0 min-h-[46px] px-4 rounded-2xl bg-[#0a0f26]/85 border border-[#c4b5fd]/30 text-sm sm:text-base text-[#f8f6f0] placeholder:text-[#9fa7c9] focus:outline-none focus:border-[#f4c97a] transition-colors';

    const wishBtn = document.createElement('button');
    wishBtn.type = 'submit';
    wishBtn.className =
      'gold-cta min-h-[46px] px-5 rounded-2xl font-display font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4c97a]';
    wishBtn.textContent = 'Wish it';

    const wishError = document.createElement('p');
    wishError.className = 'text-xs text-[#ffb4a2] text-center min-h-[16px] hidden';
    wishError.setAttribute('role', 'alert');

    inputRow.append(wishInput, wishBtn);
    wishCard.append(wishKicker, wishLabel, inputRow, wishError);
    wrapper.appendChild(wishCard);

    // --- Step B Card: Blow out the candles ---
    const blowCard = document.createElement('div');
    blowCard.className =
      'glass-card pointer-events-auto w-full max-w-[356px] sm:max-w-[440px] rounded-3xl px-5 py-5 sm:px-7 sm:py-6 text-center flex-col items-center gap-3 hidden opacity-0 translate-y-4';

    const blowKicker = document.createElement('p');
    blowKicker.className = 'text-xs sm:text-sm font-semibold tracking-wide text-[#f4c97a]';
    blowKicker.textContent = 'Wish Locked · Time for Candles';

    const blowHint = document.createElement('p');
    blowHint.className = 'text-sm sm:text-base text-[#d4d8ee] leading-snug';
    blowHint.textContent = 'Take a deep breath and blow out all 5 candles.';

    const blowBtn = document.createElement('button');
    blowBtn.type = 'button';
    blowBtn.className =
      'gold-cta w-full sm:w-auto min-h-[52px] px-9 py-3 rounded-full font-display font-semibold text-base whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f4c97a]';
    blowBtn.textContent = 'Tap to blow';

    blowCard.append(blowKicker, blowHint, blowBtn);
    wrapper.appendChild(blowCard);

    // --- Step C Card: Cut the cake ---
    const cutCard = document.createElement('div');
    cutCard.className =
      'glass-card pointer-events-auto w-full max-w-[356px] sm:max-w-[440px] rounded-3xl px-5 py-5 sm:px-7 sm:py-6 text-center flex-col items-center gap-3 hidden opacity-0 translate-y-4';

    const cutHeading = document.createElement('p');
    cutHeading.className = 'font-display text-lg sm:text-xl font-semibold text-[#f8f6f0]';
    cutHeading.textContent = `Happy Birthday, ${friendName}!`;

    const cutSub = document.createElement('p');
    cutSub.className = 'text-xs sm:text-sm text-[#c4b5fd]';
    cutSub.textContent = 'All 5 candles are out — your wish is officially in orbit.';

    const cutBtn = document.createElement('button');
    cutBtn.type = 'button';
    cutBtn.className =
      'gold-cta mt-1 min-h-[48px] px-8 py-2.5 rounded-full font-display font-semibold text-base whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f4c97a]';
    cutBtn.textContent = 'Cut the cake';

    cutCard.append(cutHeading, cutSub, cutBtn);
    wrapper.appendChild(cutCard);

    // --- Part A Interactive Dotted Swipe Overlay (shown across the cake during cutting) ---
    const swipeZone = document.createElement('div');
    swipeZone.className =
      'fixed left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-auto w-[280px] sm:w-[360px] h-[92px] hidden opacity-0 items-center justify-center touch-none select-none';
    swipeZone.setAttribute('data-testid', 'cake-swipe-zone');

    const swipeTrack = document.createElement('div');
    swipeTrack.className =
      'relative w-full h-[54px] flex items-center cursor-grab active:cursor-grabbing';

    const dottedLine = document.createElement('div');
    dottedLine.className =
      'w-full border-t-[3px] border-dashed border-[#f4c97a]/90 drop-shadow-[0_0_8px_rgba(244,201,122,0.7)]';

    const swipeFill = document.createElement('div');
    swipeFill.className =
      'absolute left-0 top-1/2 -translate-y-1/2 h-[3px] bg-[#fff4d2] rounded-full pointer-events-none';
    swipeFill.style.width = '0%';

    const swipeHandle = document.createElement('button');
    swipeHandle.type = 'button';
    swipeHandle.setAttribute('aria-label', 'Swipe across cake to slice');
    swipeHandle.className =
      'gold-cta absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 min-w-[46px] min-h-[46px] rounded-full flex items-center justify-center font-display text-lg font-bold shadow-lg cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4c97a]';
    swipeHandle.textContent = '→';

    swipeTrack.append(dottedLine, swipeFill, swipeHandle);
    swipeZone.appendChild(swipeTrack);
    wrapper.appendChild(swipeZone);

    // Subtle floating "Happy Birthday!" party-popper burst caption above the cake
    const popperBanner = document.createElement('p');
    popperBanner.className =
      'fixed left-1/2 top-[18%] -translate-x-1/2 z-20 pointer-events-none font-display text-2xl sm:text-3xl font-bold text-[#ffe6a3] drop-shadow-[0_4px_18px_rgba(244,201,122,0.55)] opacity-0 scale-75 whitespace-nowrap';
    popperBanner.textContent = '🎉 Happy Birthday! 🎉';
    wrapper.appendChild(popperBanner);

    // --- Part A Bottom Hint Card while swiping ---
    const swipePromptCard = document.createElement('div');
    swipePromptCard.className =
      'glass-card pointer-events-auto w-full max-w-[356px] sm:max-w-[440px] rounded-3xl px-5 py-4 sm:px-7 sm:py-5 text-center flex-col items-center gap-2 hidden opacity-0 translate-y-4';

    const swipePromptKicker = document.createElement('p');
    swipePromptKicker.className = 'text-xs sm:text-sm font-semibold tracking-wide text-[#f4c97a]';
    swipePromptKicker.textContent = 'Part A · Cut the Cake';

    const swipePromptText = document.createElement('p');
    swipePromptText.className = 'text-sm sm:text-base text-[#d4d8ee]';
    swipePromptText.textContent = 'Swipe or drag across the dotted line to slice the cake.';

    swipePromptCard.append(swipePromptKicker, swipePromptText);
    wrapper.appendChild(swipePromptCard);

    // --- Part A Completed Card: "Everyone wants a slice!" + Continue ---
    const slicedCard = document.createElement('div');
    slicedCard.className =
      'glass-card pointer-events-auto w-full max-w-[356px] sm:max-w-[440px] rounded-3xl px-5 py-5 sm:px-7 sm:py-6 text-center flex-col items-center gap-3 hidden opacity-0 translate-y-4';

    const slicedHeading = document.createElement('p');
    slicedHeading.className = 'font-display text-xl sm:text-2xl font-semibold text-[#f8f6f0]';
    slicedHeading.textContent = 'Everyone wants a slice!';

    const slicedSub = document.createElement('p');
    slicedSub.className = 'text-xs sm:text-sm text-[#c4b5fd]';
    slicedSub.textContent = 'Time to pass the plates around the table.';

    const slicedContinueBtn = document.createElement('button');
    slicedContinueBtn.type = 'button';
    slicedContinueBtn.className =
      'gold-cta mt-1 min-h-[48px] px-8 py-2.5 rounded-full font-display font-semibold text-base whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f4c97a]';
    slicedContinueBtn.textContent = 'Continue';

    slicedCard.append(slicedHeading, slicedSub, slicedContinueBtn);
    wrapper.appendChild(slicedCard);

    ctx.overlayHost.appendChild(wrapper);

    // Smooth entrance of Step A card
    gsap.fromTo(
      wishCard,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.65, delay: 0.35, ease: 'power3.out' }
    );
    ctx.setPhase('wish');

    // State for blowing out candles
    let blowTriggered = false;
    let litCount = candles.length;

    const triggerBlowOut = () => {
      if (blowTriggered || destroyed) return;
      blowTriggered = true;
      stopMicrophone();
      blowBtn.disabled = true;
      blowBtn.textContent = 'Blowing out candles...';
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

          // Final candle out -> pop sound + confetti burst + show "Cut the cake"
          if (idx === candles.length - 1) {
            const celebrateTid = window.setTimeout(() => {
              if (destroyed) return;
              spawnConfettiBurst();
              playCelebrationPopSound(ctx.audio.getState().muted);
              ctx.setPhase('blown');

              gsap.to(blowCard, {
                opacity: 0,
                y: 12,
                duration: 0.35,
                ease: 'power2.in',
                onComplete: () => {
                  blowCard.classList.add('hidden');
                  blowCard.classList.remove('flex');
                  cutCard.classList.remove('hidden');
                  cutCard.classList.add('flex');
                  gsap.to(cutCard, {
                    opacity: 1,
                    y: 0,
                    duration: 0.55,
                    ease: 'power3.out',
                  });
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
        blowHint.textContent = 'Blow into your mic — or tap the button below!';
      } catch {
        // Permission denied or no mic: silently keep the "Tap to blow" button only
      }
    };

    // Event handlers
    const onWishSubmit = (e: Event) => {
      e.preventDefault();
      const result = validateWishInput(wishInput.value);
      if (!result.valid) {
        wishError.textContent = result.error || 'Type your wish first.';
        wishError.classList.remove('hidden');
        wishInput.focus();
        return;
      }

      wishError.classList.add('hidden');
      setBirthdayWish(result.value);
      wishBtn.disabled = true;
      wishInput.disabled = true;

      // Fade wish card away, then reveal Step B ("Tap to blow" + mic listener)
      gsap.to(wishCard, {
        opacity: 0,
        y: -12,
        duration: 0.42,
        ease: 'power2.in',
        onComplete: () => {
          wishCard.classList.add('hidden');
          blowCard.classList.remove('hidden');
          blowCard.classList.add('flex');
          ctx.setPhase('blow');

          gsap.to(blowCard, {
            opacity: 1,
            y: 0,
            duration: 0.52,
            ease: 'power3.out',
          });
          void startMicrophoneListening();
        },
      });
    };

    const onWishInputTyping = () => {
      if (!wishError.classList.contains('hidden')) {
        wishError.classList.add('hidden');
      }
    };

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
      swipeFill.style.width = pct;
      swipeHandle.style.left = pct;
      // Move 3D knife horizontally along the dotted guide above the cake
      cakeKnife.position.x = -1.25 + progress * 2.45;
      cakeKnife.position.z = 0.42 + Math.sin(progress * Math.PI) * 0.18;
      cakeKnife.rotation.z = -0.16 + progress * 0.22;
    };

    const executeCakeCutAnimation = () => {
      if (sliceCompleted || destroyed) return;
      sliceCompleted = true;
      draggingSwipe = false;
      cuttingPhaseActive = false;
      ctx.setPhase('cutting');

      // Hide swipe overlay & 3D dotted guide
      gsap.to([swipeZone, swipePromptCard], {
        opacity: 0,
        duration: 0.25,
        onComplete: () => {
          swipeZone.classList.add('hidden');
          swipeZone.classList.remove('flex');
          swipePromptCard.classList.add('hidden');
          swipePromptCard.classList.remove('flex');
        },
      });
      guideDotsGroup.visible = false;

      // Soft knife slicing sound + subtle camera shake
      playKnifeSliceSound(ctx.audio.getState().muted);
      cameraShakeTrauma = 0.72;

      const sliceTl = gsap.timeline();
      sliceTl
        // Quick downward slice through the cake
        .to(cakeKnife.position, {
          x: 0.35,
          y: tier3TopY - 0.12,
          z: 0.55,
          duration: 0.28,
          ease: 'power3.in',
        })
        .to(
          cakeKnife.rotation,
          {
            z: -0.32,
            duration: 0.28,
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
        // Small "Happy Birthday!" party-popper burst
        .call(() => {
          spawnConfettiBurst(isPortrait ? 38 : 54);
          playCelebrationPopSound(ctx.audio.getState().muted);
          gsap.fromTo(
            popperBanner,
            { opacity: 0, scale: 0.65, y: 14 },
            {
              opacity: 1,
              scale: 1,
              y: 0,
              duration: 0.45,
              ease: 'back.out(1.7)',
              onComplete: () => {
                gsap.to(popperBanner, {
                  opacity: 0,
                  y: -16,
                  duration: 0.6,
                  delay: 1.3,
                  ease: 'power2.in',
                });
              },
            }
          );
        })
        // Show "Everyone wants a slice!" + Continue button
        .call(() => {
          ctx.setPhase('sliced');
          slicedCard.classList.remove('hidden');
          slicedCard.classList.add('flex');
          gsap.to(slicedCard, {
            opacity: 1,
            y: 0,
            duration: 0.55,
            ease: 'power3.out',
          });
        }, [], '+=0.25');

      activeTimelines.push(sliceTl);
    };

    const enterCutCakeStep = () => {
      cuttingPhaseActive = true;
      ctx.setPhase('cut-ready');

      // Show 3D knife, dotted guide line, and serving plate with smooth GSAP entrance
      cakeKnife.visible = true;
      cakeKnife.position.set(-1.35, tier3TopY + 2.6, 0.45);
      guideDotsGroup.visible = true;
      servePlateGroup.visible = true;
      servePlateGroup.scale.setScalar(0.01);

      gsap.to(cakeKnife.position, {
        x: -1.25,
        y: tier3TopY + 1.25,
        duration: 0.6,
        ease: 'power3.out',
      });
      gsap.to(servePlateGroup.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.55,
        ease: 'back.out(1.5)',
      });

      gsap.to(cutCard, {
        opacity: 0,
        y: 12,
        duration: 0.3,
        ease: 'power2.in',
        onComplete: () => {
          cutCard.classList.add('hidden');
          cutCard.classList.remove('flex');

          swipeZone.classList.remove('hidden');
          swipeZone.classList.add('flex');
          swipePromptCard.classList.remove('hidden');
          swipePromptCard.classList.add('flex');

          gsap.to(swipeZone, { opacity: 1, duration: 0.45, ease: 'power2.out' });
          gsap.to(swipePromptCard, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' });
        },
      });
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
      const prog = computeSwipeProgress(e.clientX, rect.left, rect.width);
      updateSwipeVisuals(prog);
      if (isSwipeCutComplete(prog)) {
        executeCakeCutAnimation();
      }
    };

    const onSwipePointerMove = (e: PointerEvent) => {
      if (!draggingSwipe || !cuttingPhaseActive || sliceCompleted) return;
      const rect = swipeTrack.getBoundingClientRect();
      const prog = computeSwipeProgress(e.clientX, rect.left, rect.width);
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
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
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

    const onCutClick = () => {
      cutBtn.disabled = true;
      enterCutCakeStep();
    };

    const onSlicedContinue = () => {
      slicedContinueBtn.disabled = true;
      ctx.nextChapter();
    };

    wishCard.addEventListener('submit', onWishSubmit);
    wishInput.addEventListener('input', onWishInputTyping);
    blowBtn.addEventListener('click', onBlowClick);
    cutBtn.addEventListener('click', onCutClick);
    swipeTrack.addEventListener('pointerdown', onSwipePointerDown);
    swipeTrack.addEventListener('pointermove', onSwipePointerMove);
    swipeTrack.addEventListener('pointerup', onSwipePointerUp);
    swipeTrack.addEventListener('pointercancel', onSwipePointerUp);
    swipeHandle.addEventListener('keydown', onSwipeHandleKeyDown);
    slicedContinueBtn.addEventListener('click', onSlicedContinue);

    cleanupDomListeners = [
      () => wishCard.removeEventListener('submit', onWishSubmit),
      () => wishInput.removeEventListener('input', onWishInputTyping),
      () => blowBtn.removeEventListener('click', onBlowClick),
      () => cutBtn.removeEventListener('click', onCutClick),
      () => swipeTrack.removeEventListener('pointerdown', onSwipePointerDown),
      () => swipeTrack.removeEventListener('pointermove', onSwipePointerMove),
      () => swipeTrack.removeEventListener('pointerup', onSwipePointerUp),
      () => swipeTrack.removeEventListener('pointercancel', onSwipePointerUp),
      () => swipeHandle.removeEventListener('keydown', onSwipeHandleKeyDown),
      () => slicedContinueBtn.removeEventListener('click', onSlicedContinue),
    ];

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
          cakeAssembly.rotation.y = Math.sin(elapsed * 0.32) * 0.24;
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

        camera.position.x = Math.sin(elapsed * 0.26) * 0.35 + shakeX;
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
          const flicker =
            Math.sin(elapsed * 14 + c.phase) * 0.028 +
            Math.sin(elapsed * 23 + c.phase * 1.7) * 0.016;
          c.flame.scale.set(0.21 + flicker * 0.45, c.baseScaleY + flicker, 1);
          c.flame.position.x = c.topPos.x + Math.sin(elapsed * 9 + c.phase) * 0.012;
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
          const s = 0.72 + Math.sin(elapsed * 2.1 + i * 0.9) * 0.09;
          bulbHalos[i].scale.set(s, s, 1);
        }
        bokehPoints.position.y = Math.sin(elapsed * 0.4) * 0.18;
        bokehPoints.rotation.y = elapsed * 0.015;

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
