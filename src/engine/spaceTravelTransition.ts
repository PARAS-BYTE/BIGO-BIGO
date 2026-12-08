export interface SpaceTransitionOptions {
  duration?: number;
  onBoost?: () => void;
}

interface DeepStar {
  angle: number;
  depth: number;
  speed: number;
  size: number;
  isGold: boolean;
}

interface CraterDetail {
  x: number;
  y: number;
  r: number;
}

interface AsteroidRock {
  angle: number;
  depth: number;
  speed: number;
  baseRadius: number;
  rot: number;
  spin: number;
  points: Array<{ a: number; r: number }>;
  craters: CraterDetail[];
  shade: string;
}

/**
 * Full-screen dissolve & hyperspace star-flight transition between chapters (~2.4s).
 * Pitch-black deep space veil with fine stars, silver/gold warp streaks, and passing rocky asteroids.
 */
export function startSpaceTravelTransition(
  durationOrOpts: number | SpaceTransitionOptions = 2400
): () => void {
  const opts: SpaceTransitionOptions =
    typeof durationOrOpts === 'number' ? { duration: durationOrOpts } : durationOrOpts;

  const duration = opts.duration ?? 2400;

  const container = document.createElement('div');
  container.className = 'warp-portal-layer fixed inset-0 z-[90] select-none';
  container.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;z-index:90;touch-action:none;pointer-events:auto;';

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  container.appendChild(canvas);
  document.body.appendChild(container);

  const context = canvas.getContext('2d');
  if (!context) {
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
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const isNarrow = width < 640;

  // 1. Fine hyperspace stars & streaks
  const starCount = isNarrow ? 150 : 240;
  const stars: DeepStar[] = Array.from({ length: starCount }, (_, index) => ({
    angle: index * 2.399963 + (Math.random() - 0.5) * 0.28,
    depth: Math.random(),
    speed: 0.75 + Math.random() * 1.15,
    size: 0.55 + Math.random() * 1.15,
    isGold: index % 5 === 0,
  }));

  // 2. Fine ambient pinprick stars drifting slowly behind the warp streaks
  const pinCount = isNarrow ? 90 : 160;
  const pins = Array.from({ length: pinCount }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.4 + Math.random() * 0.85,
    a: 0.25 + Math.random() * 0.65,
  }));

  // 3. Passing rocky asteroids (subtle dark mineral tones with sunlit rim & tiny craters)
  const asteroidCount = isNarrow ? 8 : 13;
  const rockShades = ['#463d3f', '#3c3944', '#50433c', '#35343c'];
  const asteroids: AsteroidRock[] = Array.from({ length: asteroidCount }, (_, i) => {
    const vertCount = 8 + (i % 4);
    const points = Array.from({ length: vertCount }, (__, v) => ({
      a: (v / vertCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.14,
      r: 0.76 + Math.random() * 0.34,
    }));
    const craters: CraterDetail[] = [
      { x: -0.22 + Math.random() * 0.16, y: -0.18 + Math.random() * 0.18, r: 0.18 },
      { x: 0.18 + Math.random() * 0.16, y: 0.12 + Math.random() * 0.16, r: 0.12 },
    ];
    return {
      angle: (i / asteroidCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35,
      depth: 0.08 + (i / asteroidCount) * 0.85,
      speed: 0.42 + Math.random() * 0.45,
      baseRadius: 7 + Math.random() * 12,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.1,
      points,
      craters,
      shade: rockShades[i % rockShades.length],
    };
  });

  const onPointerMove = (e: PointerEvent) => {
    targetSteerX = ((e.clientX / Math.max(width, 1)) - 0.5) * 70;
    targetSteerY = ((e.clientY / Math.max(height, 1)) - 0.5) * 54;
  };

  const onPointerDown = () => {
    if (!boosted) {
      boosted = true;
      speedScale = 1.35;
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

  const draw = (now: number) => {
    if (!active) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt * 1000 * speedScale;

    const progress = Math.min(1, elapsed / duration);
    if (progress > 0.8) {
      container.style.pointerEvents = 'none';
    }

    // Smooth bell curve across ~2.4s: gentle acceleration into cruise, soft deceleration on arrival
    const veil = Math.pow(Math.sin(Math.PI * progress), 0.72);
    const warpIntensity = Math.pow(Math.sin(Math.PI * progress), 1.08);

    steerX += (targetSteerX - steerX) * Math.min(1, dt * 6);
    steerY += (targetSteerY - steerY) * Math.min(1, dt * 6);

    const cx = width * 0.5 - steerX * 0.5;
    const cy = height * 0.5 - steerY * 0.5;
    const maxRadius = Math.hypot(width, height) * 0.7;

    context.clearRect(0, 0, width, height);

    // Pitch-black deep space backdrop veil
    context.fillStyle = `rgba(0, 0, 0, ${veil * 0.92})`;
    context.fillRect(0, 0, width, height);

    // Subtle deep-space pinprick stars
    for (let i = 0; i < pins.length; i++) {
      const p = pins[i];
      context.fillStyle = `rgba(235, 240, 250, ${p.a * veil * 0.72})`;
      context.beginPath();
      context.arc(p.x * width - steerX * 0.08, p.y * height - steerY * 0.08, p.r, 0, Math.PI * 2);
      context.fill();
    }

    // Subtle central starlight core glow
    const coreGlow = context.createRadialGradient(
      cx,
      cy,
      0,
      cx,
      cy,
      Math.min(width, height) * 0.28
    );
    coreGlow.addColorStop(0, `rgba(226, 232, 240, ${warpIntensity * 0.16})`);
    coreGlow.addColorStop(0.5, `rgba(244, 201, 122, ${warpIntensity * 0.07})`);
    coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = coreGlow;
    context.fillRect(0, 0, width, height);

    // Radial small stars & crisp hyperspace streaks
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      const travel = (star.depth + progress * star.speed * (boosted ? 2.6 : 2.1)) % 1;
      const radius = Math.pow(travel, 1.9) * maxRadius;
      const dx = Math.cos(star.angle);
      const dy = Math.sin(star.angle);
      const x = cx + dx * radius;
      const y = cy + dy * radius;
      const length = (5 + travel * 78) * (0.18 + warpIntensity * 0.9);
      const alpha = (0.24 + warpIntensity * 0.76) * (0.28 + travel * 0.72);

      context.beginPath();
      context.moveTo(x - dx * length, y - dy * length);
      context.lineTo(x, y);
      context.lineWidth = star.size * (0.65 + travel * 1.15);
      context.lineCap = 'round';
      context.strokeStyle = star.isGold
        ? `rgba(244, 201, 122, ${alpha})`
        : `rgba(226, 232, 240, ${alpha})`;
      context.stroke();
    }

    // Passing rocky asteroids moving smoothly outward in perspective
    for (let i = 0; i < asteroids.length; i++) {
      const a = asteroids[i];
      const travel = (a.depth + progress * a.speed * (boosted ? 1.8 : 1.45)) % 1;
      const radiusFromCenter = (0.12 + Math.pow(travel, 2.0)) * maxRadius * 0.92;
      const sx = cx + Math.cos(a.angle) * radiusFromCenter;
      const sy = cy + Math.sin(a.angle) * radiusFromCenter;
      const rockR = a.baseRadius * (0.28 + Math.pow(travel, 1.45) * 1.65);

      if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40 || rockR < 1.5) continue;

      const fadeEdge =
        Math.min(1, travel / 0.22) *
        Math.min(1, (1 - travel) / 0.14) *
        veil;
      if (fadeEdge <= 0.02) continue;

      a.rot += a.spin * dt;

      context.save();
      context.globalAlpha = fadeEdge;
      context.translate(sx, sy);
      context.rotate(a.rot);

      context.beginPath();
      a.points.forEach((pt, idx) => {
        const px = Math.cos(pt.a) * pt.r * rockR;
        const py = Math.sin(pt.a) * pt.r * rockR;
        if (idx === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      });
      context.closePath();

      const rockGrad = context.createLinearGradient(-rockR, -rockR, rockR, rockR);
      rockGrad.addColorStop(0, '#9c8c80');
      rockGrad.addColorStop(0.32, a.shade);
      rockGrad.addColorStop(1, '#09090d');
      context.fillStyle = rockGrad;
      context.fill();

      // Subtle mineral crater shadows on face
      for (const c of a.craters) {
        context.beginPath();
        context.arc(c.x * rockR, c.y * rockR, Math.max(0.8, c.r * rockR), 0, Math.PI * 2);
        context.fillStyle = 'rgba(10, 8, 12, 0.42)';
        context.fill();
      }

      context.restore();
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
