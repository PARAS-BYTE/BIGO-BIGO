import type * as ThreeTypes from 'three';
import type { ThreeModule } from '../lib/cdnLibs';
import { capPixelRatio, normalizeSampledPoints, type Point2D, type Point3D } from './chapterLogic';

let cachedSoftwareGl: boolean | null = null;

/**
 * Probes WebGL renderer string once to detect software rasterizers
 * (SwiftShader, llvmpipe, WARP) for frame pacing & pixel ratio cost control.
 */
export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export interface ManagedRenderer {
  renderer: ThreeTypes.WebGLRenderer;
  isSoftwareGl: boolean;
  resize: (camera: ThreeTypes.PerspectiveCamera) => void;
  cleanupResize: () => void;
}

/**
 * Creates a WebGLRenderer capped at DPR 2 (1 on software WebGL) and mounted cleanly inside container.
 */
export function createManagedRenderer(
  THREE: ThreeModule,
  container: HTMLElement
): ManagedRenderer {
  const isSoftwareGl = detectSoftwareGl();
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: true,
    powerPreference: 'high-performance',
  });

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(capPixelRatio(window.devicePixelRatio || 1, isSoftwareGl));
  renderer.setClearColor(0x000000, 0);

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  renderer.setSize(width, height, false);

  const canvas = renderer.domElement;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.setAttribute('data-testid', 'three-canvas');
  canvas.setAttribute('aria-hidden', 'true');

  const onContextLost = (e: Event) => {
    e.preventDefault();
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);

  container.innerHTML = '';
  container.appendChild(canvas);

  let resizeHandler: (() => void) | null = null;

  const resize = (camera: ThreeTypes.PerspectiveCamera) => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(capPixelRatio(window.devicePixelRatio || 1, isSoftwareGl));
    renderer.setSize(w, h, false);
  };

  return {
    renderer,
    isSoftwareGl,
    resize: (camera: ThreeTypes.PerspectiveCamera) => {
      resize(camera);
      if (!resizeHandler) {
        resizeHandler = () => resize(camera);
        window.addEventListener('resize', resizeHandler);
      }
    },
    cleanupResize: () => {
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (resizeHandler) {
        window.removeEventListener('resize', resizeHandler);
        resizeHandler = null;
      }
    },
  };
}

export interface LoopController {
  start: () => void;
  stop: () => void;
}

/**
 * Drives a continuous animation loop using requestAnimationFrame on GPUs
 * and fenceSync-backed afterDraw() pacing on software WebGL so headless browsers stay responsive.
 */
export function createLoopController(
  renderer: ThreeTypes.WebGLRenderer,
  tickFn: (deltaSeconds: number, elapsedSeconds: number) => void,
  isSoftwareGl: boolean
): LoopController {
  let active = false;
  let rafId = 0;
  let timerId = 0;
  let startTime = 0;
  let lastTime = 0;

  const scheduleAfterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext | null;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!active) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 16);
        }
      };
      timerId = window.setTimeout(poll, 5);
    } else {
      timerId = window.setTimeout(cb, 16);
    }
  };

  const step = () => {
    if (!active) return;
    const now = performance.now();
    const rawDelta = (now - lastTime) * 0.001;
    const delta = Math.min(Math.max(rawDelta, 0.001), 0.12);
    const elapsed = (now - startTime) * 0.001;
    lastTime = now;

    tickFn(delta, elapsed);

    if (!active) return;
    if (isSoftwareGl) {
      scheduleAfterDraw(step);
    } else {
      rafId = window.requestAnimationFrame(step);
    }
  };

  return {
    start: () => {
      if (active) return;
      active = true;
      startTime = performance.now();
      lastTime = startTime;
      step();
    },
    stop: () => {
      active = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (timerId) {
        window.clearTimeout(timerId);
        timerId = 0;
      }
    },
  };
}

/**
 * Generates a soft luminous star sprite texture procedurally on a 2D canvas.
 */
export function createStarSpriteTexture(THREE: ThreeModule): ThreeTypes.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.16, 'rgba(255, 248, 226, 0.98)');
  grad.addColorStop(0.28, 'rgba(226, 232, 240, 0.74)');
  grad.addColorStop(0.52, 'rgba(192, 202, 220, 0.3)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // A faint four-point glint gives the same sprite a more natural star response.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glint = ctx.createLinearGradient(0, half, size, half);
  glint.addColorStop(0, 'rgba(255, 255, 255, 0)');
  glint.addColorStop(0.5, 'rgba(255, 247, 214, 0.38)');
  glint.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glint;
  ctx.fillRect(0, half - 1, size, 2);
  ctx.translate(half, half);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = glint;
  ctx.fillRect(-half, -1, size, 2);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Creates a deep-space multi-colored starfield (warm starlight, soft gold, cosmic violet).
 */
export function createDeepSpaceStars(
  THREE: ThreeModule,
  count: number,
  spread: { x: number; y: number; z: number },
  spriteTexture: ThreeTypes.Texture,
  size = 0.24
): ThreeTypes.Points {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color('#fff2de'),
    new THREE.Color('#f0bd78'),
    new THREE.Color('#eaa583'),
    new THREE.Color('#f9dfb1'),
    new THREE.Color('#d99b76'),
  ];

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    positions[i3] = (Math.random() - 0.5) * spread.x;
    positions[i3 + 1] = (Math.random() - 0.5) * spread.y;
    positions[i3 + 2] = (Math.random() - 0.5) * spread.z;

    const c = palette[i % palette.length];
    const brightness = 0.72 + Math.random() * 0.28;
    colors[i3] = c.r * brightness;
    colors[i3 + 1] = c.g * brightness;
    colors[i3 + 2] = c.b * brightness;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size,
    map: spriteTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  return new THREE.Points(geometry, material);
}

/** A few irregular, distant rocks that frame the stars without filling the center. */
export function createAsteroidField(THREE: ThreeModule, aspect: number): ThreeTypes.Group {
  const field = new THREE.Group();
  const placements = [
    [-0.78, 0.62, 0.58], [-0.91, -0.34, 0.38], [0.81, 0.48, 0.46],
    [0.66, -0.62, 0.52], [-0.52, -0.78, 0.3], [0.94, 0.06, 0.24],
    [-0.72, 0.02, 0.2],
  ];
  const count = aspect < 0.8 ? 5 : placements.length;
  for (let i = 0; i < count; i++) {
    const [nx, ny, radius] = placements[i];
    const geometry = new THREE.IcosahedronGeometry(radius, 1);
    const positions = geometry.attributes.position;
    for (let j = 0; j < positions.count; j++) {
      const x = positions.getX(j);
      const y = positions.getY(j);
      const z = positions.getZ(j);
      const variation = 1 + 0.13 * Math.sin(x * 19 + y * 11 + i * 3.7)
        + 0.07 * Math.sin(z * 23 - y * 13 + i);
      positions.setXYZ(j, x * variation, y * variation, z * variation);
    }
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? 0x8a6552 : 0x65504b,
      roughness: 1,
      flatShading: true,
      transparent: true,
      opacity: 0.76,
    });
    const rock = new THREE.Mesh(geometry, material);
    rock.position.set(nx * 12 * aspect, ny * 8, -11 - i * 1.6);
    rock.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    rock.userData.baseY = rock.position.y;
    rock.userData.phase = i * 1.4;
    field.add(rock);
  }
  return field;
}

/**
 * Samples a friend's name rendered on an offscreen 2D canvas into crisp 3D star coordinates.
 */
export function sampleNameTo3DPoints(
  text: string,
  targetCount: number,
  maxWorldWidth: number,
  maxWorldHeight: number
): Point3D[] {
  const cleanText = (text || 'Friend').trim() || 'Friend';
  const canvas = document.createElement('canvas');
  const width = 960;
  const height = 300;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Auto-fit font size for both short ("Alex") and longer names
  let fontSize = 188;
  ctx.font = `400 ${fontSize}px "Matcha Style", "Nunito", sans-serif`;
  const measured = ctx.measureText(cleanText).width;
  if (measured > width * 0.84) {
    fontSize = Math.max(68, Math.floor((fontSize * (width * 0.84)) / measured));
    ctx.font = `400 ${fontSize}px "Matcha Style", "Nunito", sans-serif`;
  }

  ctx.fillText(cleanText, width / 2, height / 2);

  const imageData = ctx.getImageData(0, 0, width, height).data;
  const rawPoints: Point2D[] = [];
  const step = 3;

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const alpha = imageData[(y * width + x) * 4 + 3];
      if (alpha > 110) {
        rawPoints.push({ x, y });
      }
    }
  }

  return normalizeSampledPoints(rawPoints, targetCount, maxWorldWidth, maxWorldHeight);
}

/**
 * Properly disposes all geometries, materials, textures, and the WebGLRenderer.
 */
export function disposeThreeScene(
  scene: ThreeTypes.Scene,
  renderer: ThreeTypes.WebGLRenderer,
  extraTextures: ThreeTypes.Texture[] = []
): void {
  scene.traverse((obj) => {
    const disposable = obj as ThreeTypes.Object3D & {
      geometry?: ThreeTypes.BufferGeometry;
      material?: ThreeTypes.Material | ThreeTypes.Material[];
    };
    if (disposable.geometry) {
      disposable.geometry.dispose();
    }
    if (disposable.material) {
      const materials = Array.isArray(disposable.material)
        ? disposable.material
        : [disposable.material];
      for (const mat of materials) {
        const textured = mat as ThreeTypes.Material & {
          map?: ThreeTypes.Texture | null;
          alphaMap?: ThreeTypes.Texture | null;
        };
        if (textured.map) textured.map.dispose();
        if (textured.alphaMap) textured.alphaMap.dispose();
        mat.dispose();
      }
    }
  });

  for (const tex of extraTextures) {
    tex.dispose();
  }

  scene.clear();
  renderer.dispose();
  if (renderer.domElement && renderer.domElement.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement);
  }
}
