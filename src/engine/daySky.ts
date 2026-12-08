import type * as ThreeTypes from 'three';
import type { ThreeModule } from '../lib/cdnLibs';

/** Soft daylight with silky drifting cloud banks that part and dissolve smoothly into dusk. */
export function createDaySky(THREE: ThreeModule): {
  group: ThreeTypes.Group;
  textures: ThreeTypes.Texture[];
  update: (elapsed: number) => void;
  setTransition: (progress: number) => void;
  setBackdropVisible: (visible: boolean) => void;
} {
  const group = new THREE.Group();
  let transition = 0;
  const smoothstep = (a: number, b: number, value: number) => {
    const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 512;
  const skyCtx = skyCanvas.getContext('2d')!;
  const sky = skyCtx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#7aa6c2');
  sky.addColorStop(0.5, '#a8cad9');
  sky.addColorStop(1, '#e8dcc7');
  skyCtx.fillStyle = sky;
  skyCtx.fillRect(0, 0, 512, 512);
  const skyTexture = new THREE.CanvasTexture(skyCanvas);
  skyTexture.colorSpace = THREE.SRGBColorSpace;

  const eveningCanvas = document.createElement('canvas');
  eveningCanvas.width = 512;
  eveningCanvas.height = 512;
  const eveningCtx = eveningCanvas.getContext('2d')!;
  const dusk = eveningCtx.createLinearGradient(0, 0, 0, 512);
  dusk.addColorStop(0, '#141926');
  dusk.addColorStop(0.4, '#4c465e');
  dusk.addColorStop(0.72, '#c8846c');
  dusk.addColorStop(1, '#efb886');
  eveningCtx.fillStyle = dusk;
  eveningCtx.fillRect(0, 0, 512, 512);
  const horizonGlow = eveningCtx.createRadialGradient(260, 390, 12, 260, 390, 260);
  horizonGlow.addColorStop(0, 'rgba(255, 214, 150, 0.45)');
  horizonGlow.addColorStop(1, 'rgba(255, 214, 150, 0)');
  eveningCtx.fillStyle = horizonGlow;
  eveningCtx.fillRect(0, 0, 512, 512);
  const eveningTexture = new THREE.CanvasTexture(eveningCanvas);
  eveningTexture.colorSpace = THREE.SRGBColorSpace;

  const eveningMaterial = new THREE.MeshBasicMaterial({
    map: eveningTexture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const eveningPlane = new THREE.Mesh(new THREE.PlaneGeometry(360, 220), eveningMaterial);
  eveningPlane.position.z = -70.2;
  group.add(eveningPlane);

  const skyMaterial = new THREE.MeshBasicMaterial({
    map: skyTexture,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(360, 220), skyMaterial);
  skyPlane.position.z = -70;
  group.add(skyPlane);

  // High-res soft multi-puff cloud bank
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 1024;
  cloudCanvas.height = 384;
  const cloudCtx = cloudCanvas.getContext('2d')!;

  const puffs: Array<[number, number, number, number]> = [
    [220, 220, 120, 0.22],
    [310, 185, 145, 0.28],
    [415, 160, 155, 0.32],
    [520, 155, 165, 0.34],
    [625, 172, 150, 0.3],
    [725, 198, 135, 0.24],
    [810, 226, 110, 0.18],
    [275, 232, 125, 0.2],
    [375, 222, 145, 0.25],
    [480, 216, 155, 0.27],
    [585, 224, 145, 0.24],
    [680, 236, 125, 0.19],
    [455, 132, 120, 0.2],
    [555, 136, 125, 0.21],
  ];

  for (const [x, y, r, peakAlpha] of puffs) {
    const gradient = cloudCtx.createRadialGradient(x, y, r * 0.06, x, y, r);
    gradient.addColorStop(0, `rgba(255, 252, 246, ${peakAlpha})`);
    gradient.addColorStop(0.42, `rgba(246, 248, 250, ${peakAlpha * 0.55})`);
    gradient.addColorStop(0.75, `rgba(235, 240, 246, ${peakAlpha * 0.18})`);
    gradient.addColorStop(1, 'rgba(235, 240, 246, 0)');
    cloudCtx.fillStyle = gradient;
    cloudCtx.beginPath();
    cloudCtx.arc(x, y, r, 0, Math.PI * 2);
    cloudCtx.fill();
  }

  const cloudTexture = new THREE.CanvasTexture(cloudCanvas);
  cloudTexture.colorSpace = THREE.SRGBColorSpace;

  const cloudLayers: ThreeTypes.Mesh[] = [];
  const cloudBaseOpacity: number[] = [];
  const basePositions = [
    { x: -18, y: 8.5, z: -38, dir: -1 },
    { x: 14, y: 5.5, z: -39.5, dir: 1 },
    { x: -4, y: -6.5, z: -41, dir: -1 },
    { x: 19, y: -3.0, z: -42.5, dir: 1 },
    { x: 1, y: 11.5, z: -44, dir: 1 },
  ];

  const goldenCloudColor = new THREE.Color(0xffd2a6);
  const duskCloudColor = new THREE.Color(0xd98a78);
  const nightCloudColor = new THREE.Color(0x6e7a94);
  const tempColor = new THREE.Color();

  for (let i = 0; i < 5; i++) {
    const opacity = 0.45 + i * 0.06;
    const cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(26 + i * 3.5, 10 + i * 1.1),
      new THREE.MeshBasicMaterial({
        map: cloudTexture,
        transparent: true,
        opacity,
        depthWrite: false,
        fog: false,
      })
    );
    cloudBaseOpacity.push(opacity);
    const bp = basePositions[i];
    cloud.position.set(bp.x, bp.y, bp.z);
    cloudLayers.push(cloud);
    group.add(cloud);
  }

  return {
    group,
    textures: [skyTexture, eveningTexture, cloudTexture],
    update: (elapsed) => {
      const partEase = smoothstep(0.05, 0.9, transition);
      cloudLayers.forEach((cloud, i) => {
        const bp = basePositions[i];
        // Gentle ambient drift + parting outward like curtains during day-to-night
        cloud.position.x =
          bp.x +
          Math.sin(elapsed * (0.08 + i * 0.015) + i * 1.3) * (1.2 + i * 0.25) +
          bp.dir * partEase * (14 + i * 2.5);
        cloud.position.y =
          bp.y +
          Math.cos(elapsed * 0.07 + i) * 0.25 +
          partEase * (i % 2 ? 1.4 : -1.0);
        const uniformScale = 1 + partEase * 0.14;
        cloud.scale.set(uniformScale, uniformScale, 1);
      });
    },
    setTransition: (progress) => {
      transition = Math.max(0, Math.min(1, progress));
      skyMaterial.opacity = 1 - smoothstep(0.02, 0.48, transition);
      eveningMaterial.opacity =
        smoothstep(0.02, 0.42, transition) * (1 - smoothstep(0.54, 0.96, transition));

      const goldenBlend = smoothstep(0.05, 0.34, transition);
      const duskBlend = smoothstep(0.32, 0.62, transition);
      const nightBlend = smoothstep(0.58, 0.88, transition);
      const fadeOut = 1 - smoothstep(0.36, 0.86, transition);

      cloudLayers.forEach((cloud, i) => {
        const material = cloud.material as ThreeTypes.MeshBasicMaterial;
        material.opacity = cloudBaseOpacity[i] * fadeOut;
        tempColor
          .setHex(0xffffff)
          .lerp(goldenCloudColor, goldenBlend)
          .lerp(duskCloudColor, duskBlend)
          .lerp(nightCloudColor, nightBlend);
        material.color.copy(tempColor);
      });
    },
    setBackdropVisible: (visible) => {
      skyPlane.visible = visible;
      eveningPlane.visible = visible;
    },
  };
}

/** Continuous day -> golden hour -> sunset -> twilight -> pitch-black solar-space night shader. */
export function createSunsetSky(THREE: ThreeModule): {
  mesh: ThreeTypes.Mesh;
  material: ThreeTypes.ShaderMaterial;
} {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1, 1) },
    },
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      uniform float uTime;
      uniform vec2 uResolution;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
        float p = clamp(uProgress, 0.0, 1.0);

        float golden = smoothstep(0.02, 0.36, p);
        float dusk = smoothstep(0.28, 0.66, p);
        float night = smoothstep(0.56, 0.96, p);

        vec3 day = mix(vec3(0.88, 0.85, 0.78), vec3(0.45, 0.65, 0.78), smoothstep(0.0, 1.0, uv.y));
        vec3 goldenSky = mix(vec3(0.95, 0.68, 0.44), vec3(0.28, 0.38, 0.56), smoothstep(0.0, 1.0, uv.y));
        vec3 evening = mix(vec3(0.76, 0.38, 0.36), vec3(0.09, 0.10, 0.18), smoothstep(0.02, 0.95, uv.y));
        evening += vec3(0.14, 0.05, 0.02) * exp(-pow((uv.y - 0.18) * 5.0, 2.0));

        // Pitch-black solar space at full night
        vec3 midnight = mix(vec3(0.012, 0.014, 0.022), vec3(0.0, 0.0, 0.0), smoothstep(0.0, 0.8, uv.y));

        vec3 color = mix(day, goldenSky, golden);
        color = mix(color, evening, dusk);
        color = mix(color, midnight, night);

        // Setting sun descending smoothly behind the horizon with a soft atmospheric corona.
        float sunY = mix(0.62, 0.04, smoothstep(0.0, 0.74, p));
        vec2 sunOffset = (uv - vec2(0.62, sunY)) * vec2(uResolution.x / uResolution.y, 1.0);
        float sunDistance = length(sunOffset);
        float sunVisible = 1.0 - smoothstep(0.42, 0.80, p);
        float halo = exp(-sunDistance * 5.2) * sunVisible;
        float wideGlow = exp(-sunDistance * 1.8) * sunVisible * 0.34;
        float disc = 1.0 - smoothstep(0.018, 0.062, sunDistance);
        float rim = smoothstep(0.01, 0.05, sunDistance) * (1.0 - smoothstep(0.05, 0.08, sunDistance));
        color += vec3(0.28, 0.12, 0.035) * (halo + wideGlow);
        color += vec3(1.0, 0.38, 0.08) * rim * sunVisible * 0.16;
        color = mix(color, vec3(1.0, 0.93, 0.74), disc * sunVisible * 0.72);

        // Warm horizon afterglow band
        float afterglow = exp(-pow((uv.y - 0.12) * 4.5, 2.0)) * dusk * (1.0 - night);
        color += vec3(0.08, 0.03, 0.02) * afterglow;

        // Subtle emerging shining-silver stars in the upper sky as night deepens
        vec2 starGrid = floor(uv * vec2(90.0, 56.0));
        float starSeed = hash21(starGrid);
        if (starSeed > 0.985) {
          vec2 cellUv = fract(uv * vec2(90.0, 56.0)) - 0.5;
          float d = length(cellUv);
          float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + starSeed * 60.0);
          float starAlpha = smoothstep(0.32, 0.04, d) * smoothstep(0.25, 0.75, uv.y) * night * twinkle;
          color += vec3(0.85, 0.90, 0.98) * starAlpha * 0.75;
        }

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(360, 220), material);
  mesh.position.z = -71;
  mesh.frustumCulled = false;
  return { mesh, material };
}
