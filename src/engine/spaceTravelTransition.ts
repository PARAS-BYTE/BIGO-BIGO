export interface SpaceTransitionOptions {
  duration?: number;
  onBoost?: () => void;
}

interface DeepStar {
  x: number;
  y: number;
  z: number;
  size: number;
  tint: string;
}

interface Asteroid {
  x: number;
  y: number;
  z: number;
  radius: number;
  angle: number;
  spin: number;
  vertices: Array<{ a: number; r: number }>;
  tone: string;
  rim: string;
}

interface PlanetSpec {
  x: number;
  y: number;
  z: number;
  radius: number;
  baseColor: string;
  midColor: string;
  shadowColor: string;
  glowColor: string;
  hasRings: boolean;
  ringTilt: number;
  ringColor: string;
  hasMoon?: boolean;
}

interface StardustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

function buildAsteroidVertices(count: number): Array<{ a: number; r: number }> {
  return Array.from({ length: count }, (_, i) => ({
    a: (i / count) * Math.PI * 2,
    r: 0.72 + Math.random() * 0.42,
  }));
}

/**
 * Smooth 3D-projected deep-space travel transition between chapters:
 * Glides through nebula mist, passing 3D planets (including ringed worlds & moons),
 * tumbling lit asteroids, and depth-layered stars before easing cleanly into the next sky.
 */
export function startSpaceTravelTransition(
  durationOrOpts: number | SpaceTransitionOptions = 1750
): () => void {
  const opts: SpaceTransitionOptions =
    typeof durationOrOpts === 'number' ? { duration: durationOrOpts } : durationOrOpts;

  const duration = opts.duration ?? 1750;

  const container = document.createElement('div');
  container.className = 'warp-portal-layer fixed inset-0 z-[90] select-none';
  container.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;z-index:90;touch-action:none;pointer-events:auto;';

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  container.appendChild(canvas);
  document.body.appendChild(container);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    container.remove();
    return () => {};
  }

  let width = 1;
  let height = 1;
  let frame = 0;
  let active = true;

  let steerX = 0;
  let steerY = 0;
  let targetSteerX = 0;
  let targetSteerY = 0;

  let boosted = false;
  let speedScale = 1;
  let elapsed = 0;
  let lastNow = performance.now();

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const fov = 420;
  const isNarrow = width < 640;

  // 1. Deep-space starfield in 3D coordinates (x, y around camera corridor, z from 0.12..1.6)
  const starCount = isNarrow ? 150 : 240;
  const starTints = ['#ffffff', '#fff2de', '#f9dfb1', '#dbeafe', '#f4c97a'];
  const stars: DeepStar[] = Array.from({ length: starCount }, (_, i) => {
    const angle = i * 2.399963 + Math.random() * 0.4;
    const dist = 0.08 + Math.pow(Math.random(), 0.72) * 1.45;
    return {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist * 0.85,
      z: 0.14 + Math.random() * 1.45,
      size: 0.8 + Math.random() * 1.6,
      tint: starTints[i % starTints.length],
    };
  });

  // 2. Passing planets along opposite sides of the flight corridor
  const planets: PlanetSpec[] = [
    {
      // Warm ringed amber gas giant passing cleanly on the left/upper-left
      x: isNarrow ? -0.44 : -0.58,
      y: -0.22,
      z: 1.18,
      radius: isNarrow ? 54 : 78,
      baseColor: '#e9b36b',
      midColor: '#9c5a3c',
      shadowColor: '#1a0e16',
      glowColor: 'rgba(244, 201, 122, 0.34)',
      hasRings: true,
      ringTilt: -0.34,
      ringColor: 'rgba(248, 224, 178, 0.72)',
      hasMoon: true,
    },
    {
      // Deep twilight indigo/cyan world emerging on the right
      x: isNarrow ? 0.46 : 0.62,
      y: 0.24,
      z: 1.68,
      radius: isNarrow ? 44 : 64,
      baseColor: '#b7d4ff',
      midColor: '#4c5f94',
      shadowColor: '#0e101c',
      glowColor: 'rgba(165, 196, 255, 0.3)',
      hasRings: false,
      ringTilt: 0,
      ringColor: '',
    },
    {
      // Tiny golden dwarf moon further along left
      x: isNarrow ? -0.36 : -0.45,
      y: 0.32,
      z: 1.92,
      radius: isNarrow ? 22 : 30,
      baseColor: '#f6dec0',
      midColor: '#9f7d69',
      shadowColor: '#161018',
      glowColor: 'rgba(255, 224, 178, 0.24)',
      hasRings: false,
      ringTilt: 0,
      ringColor: '',
    },
  ];

  // 3. Tumbling 3D-lit rocky asteroids zooming past camera edges
  const asteroidCount = isNarrow ? 12 : 18;
  const asteroidTones = [
    { tone: '#6b5a58', rim: '#f4d2a8' },
    { tone: '#555264', rim: '#cbd5e1' },
    { tone: '#745e51', rim: '#f8d497' },
  ];
  const asteroids: Asteroid[] = Array.from({ length: asteroidCount }, (_, i) => {
    const angle = (i / asteroidCount) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 0.28 + Math.random() * 0.75;
    const palette = asteroidTones[i % asteroidTones.length];
    return {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist * 0.8,
      z: 0.32 + (i / asteroidCount) * 1.45,
      radius: 9 + Math.random() * 14,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.8,
      vertices: buildAsteroidVertices(7 + (i % 3)),
      tone: palette.tone,
      rim: palette.rim,
    };
  });

  const motes: StardustMote[] = [];

  const spawnMotes = (x: number, y: number, count: number, burstSpeed = 1) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (24 + Math.random() * 68) * burstSpeed;
      motes.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.32,
        size: 1.2 + Math.random() * 2.1,
      });
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    targetSteerX = ((e.clientX / Math.max(width, 1)) - 0.5) * 90;
    targetSteerY = ((e.clientY / Math.max(height, 1)) - 0.5) * 70;
    if (Math.random() < 0.5) spawnMotes(e.clientX, e.clientY, 2, 0.55);
  };

  const onPointerDown = (e: PointerEvent) => {
    spawnMotes(e.clientX, e.clientY, 16, 1.4);
    if (!boosted) {
      boosted = true;
      speedScale = 1.45;
      opts.onBoost?.();
    }
  };

  window.addEventListener('resize', resize);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerdown', onPointerDown);

  const stop = () => {
    if (!active) return;
    active = false;
    window.cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerdown', onPointerDown);
    container.remove();
  };

  const drawPlanet = (
    p: PlanetSpec,
    cx: number,
    cy: number,
    veil: number
  ) => {
    if (p.z <= 0.14 || p.z > 2.1) return;
    const scale = fov / (p.z * 320);
    const sx = cx + p.x * scale * 220;
    const sy = cy + p.y * scale * 220;
    const r = p.radius * scale;
    if (r < 2 || sx + r * 2.5 < 0 || sx - r * 2.5 > width || sy + r * 2.5 < 0 || sy - r * 2.5 > height) {
      return;
    }

    const distAlpha =
      Math.min(1, Math.max(0, (p.z - 0.14) / 0.25)) *
      Math.min(1, Math.max(0, (2.05 - p.z) / 0.45)) *
      veil;
    if (distAlpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = distAlpha;

    // Back ring half (drawn behind planet body)
    if (p.hasRings) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p.ringTilt);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.54, 0, Math.PI, Math.PI * 2);
      ctx.lineWidth = Math.max(2, r * 0.24);
      ctx.strokeStyle = p.ringColor;
      ctx.stroke();
      ctx.restore();
    }

    // Soft atmospheric halo
    const halo = ctx.createRadialGradient(sx - r * 0.28, sy - r * 0.28, r * 0.6, sx, sy, r * 1.55);
    halo.addColorStop(0, p.glowColor);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.55, 0, Math.PI * 2);
    ctx.fill();

    // Lit spherical gradient body
    const bodyGrad = ctx.createRadialGradient(sx - r * 0.36, sy - r * 0.34, r * 0.1, sx, sy, r * 1.04);
    bodyGrad.addColorStop(0, p.baseColor);
    bodyGrad.addColorStop(0.55, p.midColor);
    bodyGrad.addColorStop(1, p.shadowColor);

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();

    // Tiny orbiting moon beside the ringed planet
    if (p.hasMoon) {
      const mx = sx + r * 1.55;
      const my = sy - r * 0.65;
      const mr = Math.max(2, r * 0.18);
      const moonGrad = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
      moonGrad.addColorStop(0, '#fff7e6');
      moonGrad.addColorStop(1, '#3b2b34');
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Front ring half (drawn in front of planet body)
    if (p.hasRings) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p.ringTilt);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.54, 0, 0, Math.PI);
      ctx.lineWidth = Math.max(2, r * 0.24);
      ctx.strokeStyle = p.ringColor;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.72, r * 0.42, 0, 0, Math.PI);
      ctx.lineWidth = Math.max(1, r * 0.08);
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.5)';
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  };

  const draw = (now: number) => {
    if (!active) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt * 1000 * speedScale;

    const progress = Math.min(1, elapsed / duration);
    if (progress > 0.78) {
      container.style.pointerEvents = 'none';
    }

    // Smoothly eased envelope: rises softly, holds cosmos, dissolves cleanly at destination
    const veil = Math.pow(Math.sin(Math.PI * progress), 0.68);
    // Smooth acceleration -> cruise -> gentle arrival deceleration
    const travelSpeed = (0.38 + Math.sin(Math.PI * progress) * 1.05) * (boosted ? 1.25 : 1);

    steerX += (targetSteerX - steerX) * Math.min(1, dt * 6);
    steerY += (targetSteerY - steerY) * Math.min(1, dt * 6);

    const cx = width * 0.5 - steerX * 0.55;
    const cy = height * 0.5 - steerY * 0.55;

    ctx.clearRect(0, 0, width, height);

    // 1. Deep space backdrop veil + subtle cosmic nebula clouds
    ctx.fillStyle = `rgba(5, 4, 10, ${veil * 0.92})`;
    ctx.fillRect(0, 0, width, height);

    const nebulaWarm = ctx.createRadialGradient(
      cx - width * 0.16,
      cy - height * 0.12,
      10,
      cx - width * 0.1,
      cy - height * 0.08,
      Math.max(width, height) * 0.58
    );
    nebulaWarm.addColorStop(0, `rgba(240, 189, 120, ${veil * 0.13})`);
    nebulaWarm.addColorStop(0.55, `rgba(98, 49, 76, ${veil * 0.08})`);
    nebulaWarm.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = nebulaWarm;
    ctx.fillRect(0, 0, width, height);

    const nebulaCool = ctx.createRadialGradient(
      cx + width * 0.2,
      cy + height * 0.15,
      10,
      cx + width * 0.15,
      cy + height * 0.12,
      Math.max(width, height) * 0.55
    );
    nebulaCool.addColorStop(0, `rgba(120, 165, 240, ${veil * 0.11})`);
    nebulaCool.addColorStop(0.55, `rgba(42, 48, 92, ${veil * 0.07})`);
    nebulaCool.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = nebulaCool;
    ctx.fillRect(0, 0, width, height);

    // 2. Rush 3D stars smoothly toward the viewer
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const prevZ = s.z;
      s.z -= dt * travelSpeed * 0.95;
      if (s.z <= 0.1) {
        s.z = 1.55;
      }

      const scale = fov / (s.z * 320);
      const prevScale = fov / (Math.max(0.11, prevZ) * 320);
      const x = cx + s.x * scale * 220;
      const y = cy + s.y * scale * 220;
      const px = cx + s.x * prevScale * 220;
      const py = cy + s.y * prevScale * 220;

      if (x < -40 || x > width + 40 || y < -40 || y > height + 40) continue;

      const depthAlpha = Math.min(1, (1.6 - s.z) * 0.95) * veil;
      ctx.strokeStyle = s.tint;
      ctx.globalAlpha = depthAlpha * 0.9;
      ctx.lineWidth = Math.max(0.7, s.size * Math.min(1.8, scale * 0.65));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - (x - px) * (boosted ? 2.4 : 1.5), py - (y - py) * (boosted ? 2.4 : 1.5));
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 3. Passing 3D planets (sorted farthest first)
    for (let i = 0; i < planets.length; i++) {
      planets[i].z -= dt * travelSpeed * 0.62;
    }
    const sortedPlanets = [...planets].sort((a, b) => b.z - a.z);
    for (const p of sortedPlanets) {
      drawPlanet(p, cx, cy, veil);
    }

    // 4. Tumbling lit asteroids flying past foreground
    for (let i = 0; i < asteroids.length; i++) {
      const a = asteroids[i];
      a.z -= dt * travelSpeed * 0.85;
      a.angle += a.spin * dt;
      if (a.z <= 0.14) {
        a.z = 1.65;
      }

      const scale = fov / (a.z * 320);
      const sx = cx + a.x * scale * 220;
      const sy = cy + a.y * scale * 220;
      const r = a.radius * scale;
      if (sx < -60 || sx > width + 60 || sy < -60 || sy > height + 60) continue;

      const alpha = Math.min(1, (1.6 - a.z) * 0.9) * Math.min(1, (a.z - 0.14) / 0.18) * veil;
      if (alpha <= 0.02) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sx, sy);
      ctx.rotate(a.angle);

      ctx.beginPath();
      a.vertices.forEach((v, idx) => {
        const vx = Math.cos(v.a) * v.r * r;
        const vy = Math.sin(v.a) * v.r * r;
        if (idx === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      });
      ctx.closePath();

      const rockGrad = ctx.createLinearGradient(-r, -r, r, r);
      rockGrad.addColorStop(0, a.rim);
      rockGrad.addColorStop(0.35, a.tone);
      rockGrad.addColorStop(1, '#120e14');
      ctx.fillStyle = rockGrad;
      ctx.fill();

      ctx.lineWidth = Math.max(0.6, r * 0.06);
      ctx.strokeStyle = 'rgba(255, 240, 210, 0.28)';
      ctx.stroke();
      ctx.restore();
    }

    // 5. Soft stardust pointer motes
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.life += dt;
      if (m.life >= m.maxLife) {
        motes.splice(i, 1);
        continue;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const a = (1 - m.life / m.maxLife) * veil;
      ctx.fillStyle = `rgba(248, 216, 158, ${a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size * (1 - m.life / m.maxLife), 0, Math.PI * 2);
      ctx.fill();
    }

    if (progress < 1) {
      frame = window.requestAnimationFrame(draw);
    } else {
      stop();
    }
  };

  frame = window.requestAnimationFrame(draw);
  return stop;
}
