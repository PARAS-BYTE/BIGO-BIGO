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

/**
 * Clean 2.4s deep-space hyperspace star-flight transition between chapters.
 * Pitch-black deep space veil with fine pinprick stars and crisp silver & gold warp streaks.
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

  // 1. Hyperspace star streaks
  const starCount = isNarrow ? 160 : 260;
  const stars: DeepStar[] = Array.from({ length: starCount }, (_, index) => ({
    angle: index * 2.399963 + (Math.random() - 0.5) * 0.28,
    depth: Math.random(),
    speed: 0.75 + Math.random() * 1.15,
    size: 0.55 + Math.random() * 1.15,
    isGold: index % 5 === 0,
  }));

  // 2. Subtle deep-space background stars
  const pinCount = isNarrow ? 110 : 190;
  const pins = Array.from({ length: pinCount }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.4 + Math.random() * 0.85,
    a: 0.25 + Math.random() * 0.65,
  }));

  const onPointerMove = (e: PointerEvent) => {
    targetSteerX = ((e.clientX / Math.max(width, 1)) - 0.5) * 65;
    targetSteerY = ((e.clientY / Math.max(height, 1)) - 0.5) * 50;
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
    const flightProgress = progress * progress * (3 - 2 * progress);
    if (progress > 0.8) {
      container.style.pointerEvents = 'none';
    }

    const veil = Math.pow(Math.sin(Math.PI * progress), 0.72);
    const warpIntensity = Math.pow(Math.sin(Math.PI * flightProgress), 1.08);

    steerX += (targetSteerX - steerX) * Math.min(1, dt * 6);
    steerY += (targetSteerY - steerY) * Math.min(1, dt * 6);

    const cx = width * 0.5 - steerX * 0.45;
    const cy = height * 0.5 - steerY * 0.45;
    const maxRadius = Math.hypot(width, height) * 0.7;

    context.clearRect(0, 0, width, height);

    // Pitch-black deep space backdrop veil
    context.fillStyle = `rgba(0, 0, 0, ${veil * 0.92})`;
    context.fillRect(0, 0, width, height);

    // Fine distant stars
    for (let i = 0; i < pins.length; i++) {
      const p = pins[i];
      context.fillStyle = `rgba(235, 240, 250, ${p.a * veil * 0.75})`;
      context.beginPath();
      context.arc(p.x * width - steerX * 0.08, p.y * height - steerY * 0.08, p.r, 0, Math.PI * 2);
      context.fill();
    }

    // Subtle central starlight flare
    const coreGlow = context.createRadialGradient(
      cx,
      cy,
      0,
      cx,
      cy,
      Math.min(width, height) * 0.28
    );
    coreGlow.addColorStop(0, `rgba(255, 248, 229, ${warpIntensity * 0.22})`);
    coreGlow.addColorStop(0.18, `rgba(226, 232, 240, ${warpIntensity * 0.13})`);
    coreGlow.addColorStop(0.52, `rgba(244, 201, 122, ${warpIntensity * 0.08})`);
    coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = coreGlow;
    context.fillRect(0, 0, width, height);

    // A restrained lens flare makes the tunnel feel like a camera move, not a flat wipe.
    if (warpIntensity > 0.02) {
      context.save();
      context.globalAlpha = warpIntensity * 0.26;
      context.strokeStyle = '#fff1cf';
      context.lineWidth = 1.2 + warpIntensity * 2.2;
      context.beginPath();
      context.moveTo(cx - maxRadius * 0.18, cy);
      context.lineTo(cx + maxRadius * 0.18, cy);
      context.moveTo(cx, cy - maxRadius * 0.11);
      context.lineTo(cx, cy + maxRadius * 0.11);
      context.stroke();
      context.restore();
    }

    // Crisp silver & gold hyperspace streaks
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      const travel = (star.depth + flightProgress * star.speed * (boosted ? 2.6 : 2.15)) % 1;
      const radius = Math.pow(travel, 1.75) * maxRadius;
      const dx = Math.cos(star.angle);
      const dy = Math.sin(star.angle);
      const x = cx + dx * radius;
      const y = cy + dy * radius;
      const length = (5 + travel * 92) * (0.16 + warpIntensity * 0.98);
      const alpha = (0.22 + warpIntensity * 0.78) * (0.26 + travel * 0.74);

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

    const vignette = context.createRadialGradient(cx, cy, maxRadius * 0.18, cx, cy, maxRadius * 1.08);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.74, 'rgba(0, 0, 0, 0.08)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    context.fillStyle = vignette;
    context.fillRect(0, 0, width, height);

    if (progress < 1) {
      frame = window.requestAnimationFrame(draw);
    } else {
      stop();
    }
  };

  frame = window.requestAnimationFrame(draw);
  return stop;
}
