import type * as ThreeTypes from 'three';
import type { ThreeModule } from '../lib/cdnLibs';

/**
 * Builds a composite procedural 3D cake knife (brushed steel blade + gold bolster + walnut handle).
 * Centered at blade midpoint so positioning above the cake is intuitive.
 */
export function createCakeKnife(THREE: ThreeModule): ThreeTypes.Group {
  const knife = new THREE.Group();

  // 1. Curved cake-server / chef knife blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.85, 0.0);
  bladeShape.quadraticCurveTo(-0.35, -0.14, 0.62, -0.13);
  bladeShape.lineTo(0.62, 0.09);
  bladeShape.quadraticCurveTo(-0.22, 0.11, -0.85, 0.0);

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  bladeGeo.center();

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf7,
    metalness: 0.82,
    roughness: 0.22,
  });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(-0.28, 0, 0);
  knife.add(blade);

  // 2. Gold bolster collar
  const bolsterMat = new THREE.MeshStandardMaterial({
    color: 0xf4c97a,
    metalness: 0.72,
    roughness: 0.28,
  });
  const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 14), bolsterMat);
  bolster.rotation.z = Math.PI / 2;
  bolster.position.set(0.52, -0.01, 0);
  knife.add(bolster);

  // 3. Rounded warm walnut handle + gold end cap
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x5d3927,
    roughness: 0.62,
    metalness: 0.08,
  });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.086, 0.78, 14), handleMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0.96, -0.01, 0);
  knife.add(handle);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.086, 12, 12), bolsterMat);
  pommel.position.set(1.36, -0.01, 0);
  knife.add(pommel);

  return knife;
}

export interface SliceBuildOptions {
  isHero?: boolean;
  includePlate?: boolean;
}

/**
 * Builds a pre-built multi-layer 3D cake wedge slice (vanilla cream, lavender, peach,
 * glossy berry glaze top, pearl dollop, cherry) optionally seated on a ceramic or golden plate.
 */
export function createCakeSliceOnPlate(
  THREE: ThreeModule,
  options: SliceBuildOptions = {}
): ThreeTypes.Group {
  const { isHero = false, includePlate = true } = options;
  const group = new THREE.Group();

  let sliceBaseY = 0;

  if (includePlate) {
    const plateRadius = isHero ? 0.72 : 0.58;
    const plateMat = isHero
      ? new THREE.MeshStandardMaterial({
          color: 0xf4c97a,
          metalness: 0.62,
          roughness: 0.26,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xf7efe4,
          metalness: 0.08,
          roughness: 0.3,
        });

    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(plateRadius, plateRadius * 0.76, 0.065, 24),
      plateMat
    );
    plate.position.y = 0.032;
    group.add(plate);

    const rimMat = new THREE.MeshStandardMaterial({
      color: isHero ? 0xffe8a3 : 0xdcb466,
      metalness: 0.68,
      roughness: 0.24,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(plateRadius - 0.02, 0.018, 8, 32), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.064;
    group.add(rim);

    sliceBaseY = 0.066;
  }

  // Triangular cake wedge footprint (tip at +X, curved crust back at -X)
  const wedgeLen = isHero ? 0.88 : 0.72;
  const wedgeHalfW = isHero ? 0.36 : 0.29;
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(wedgeLen * 0.56, 0);
  wedgeShape.lineTo(-wedgeLen * 0.44, wedgeHalfW);
  wedgeShape.quadraticCurveTo(-wedgeLen * 0.54, 0, -wedgeLen * 0.44, -wedgeHalfW);
  wedgeShape.closePath();

  const makeLayer = (height: number, colorHex: number, roughness: number, yBottom: number) => {
    const geo = new THREE.ExtrudeGeometry(wedgeShape, {
      depth: height,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness,
      metalness: 0.03,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = yBottom;
    return mesh;
  };

  const layerH = isHero ? 0.2 : 0.165;
  const y0 = sliceBaseY;
  const y1 = y0 + layerH;
  const y2 = y1 + layerH;
  const y3 = y2 + layerH;

  // 3 Frosting/sponge layers matching the birthday cake palette
  group.add(makeLayer(layerH, 0xfff0db, 0.68, y0));
  group.add(makeLayer(layerH, 0xcab6f7, 0.62, y1));
  group.add(makeLayer(layerH, 0xffd7ba, 0.58, y2));

  // Glossy dark berry glaze top cap
  const glazeH = isHero ? 0.055 : 0.045;
  group.add(makeLayer(glazeH, 0x6b2f52, 0.22, y3));

  // Cream piping pearl at back crust + glossy cherry on top
  const dollop = new THREE.Mesh(
    new THREE.SphereGeometry(isHero ? 0.085 : 0.068, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.45 })
  );
  dollop.position.set(-wedgeLen * 0.3, y3 + glazeH + 0.04, 0);
  group.add(dollop);

  const cherry = new THREE.Mesh(
    new THREE.SphereGeometry(isHero ? 0.088 : 0.072, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xd9264b, roughness: 0.14, metalness: 0.06 })
  );
  cherry.position.set(-wedgeLen * 0.24, y3 + glazeH + (isHero ? 0.13 : 0.105), 0);
  group.add(cherry);

  return group;
}

/**
 * Generates a soft procedural knife-slicing swoosh + gentle ceramic plate clink via Web Audio API.
 */
export function playKnifeSliceSound(muted: boolean): void {
  if (muted) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // 1. Soft filtered swoosh (blade gliding cleanly through frosting & sponge)
    const sampleCount = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.sin((i / sampleCount) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.65;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(880, now + 0.22);
    filter.Q.setValueAtTime(1.6, now);

    const swooshGain = ctx.createGain();
    swooshGain.gain.setValueAtTime(0.001, now);
    swooshGain.gain.linearRampToValueAtTime(0.24, now + 0.04);
    swooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    noise.connect(filter);
    filter.connect(swooshGain);
    swooshGain.connect(ctx.destination);
    noise.start(now);

    // 2. Soft ceramic plate clink when slice lands
    const clink = ctx.createOscillator();
    const clinkGain = ctx.createGain();
    clink.type = 'sine';
    clink.frequency.setValueAtTime(1420, now + 0.22);
    clink.frequency.exponentialRampToValueAtTime(1180, now + 0.34);
    clinkGain.gain.setValueAtTime(0.001, now + 0.22);
    clinkGain.gain.linearRampToValueAtTime(0.09, now + 0.235);
    clinkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    clink.connect(clinkGain);
    clinkGain.connect(ctx.destination);
    clink.start(now + 0.22);
    clink.stop(now + 0.45);

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Gracefully ignore restricted audio contexts
  }
}
