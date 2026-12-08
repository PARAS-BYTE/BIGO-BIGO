export interface SpaceTransitionOptions {
  duration?: number;
  destinationLabel?: string;
  sectorIndex?: number;
  totalSectors?: number;
  onBoost?: () => void;
}

interface TrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  isGold: boolean;
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

/**
 * Interactive full-screen hyperspace star-flight & portal transition between chapters.
 * Steer the star vortex by moving your pointer/finger, or tap anywhere to fire a Hyper-Boost!
 */
export function startSpaceTravelTransition(
  durationOrOpts: number | SpaceTransitionOptions = 1450
): () => void {
  const opts: SpaceTransitionOptions =
    typeof durationOrOpts === 'number' ? { duration: durationOrOpts } : durationOrOpts;

  const baseDuration = opts.duration ?? 1450;
  const destinationLabel = opts.destinationLabel ?? 'Next Sector';
  const sectorText =
    typeof opts.sectorIndex === 'number' && typeof opts.totalSectors === 'number'
      ? `SECTOR ${String(opts.sectorIndex + 1).padStart(2, '0')} / ${String(opts.totalSectors).padStart(2, '0')}`
      : 'HYPERSPACE JUMP';

  const container = document.createElement('div');
  container.className = 'warp-portal-layer fixed inset-0 z-[90] select-none';
  container.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:90;touch-action:none;cursor:crosshair;';

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  container.appendChild(canvas);

  const hud = document.createElement('div');
  hud.className =
    'pointer-events-none absolute inset-0 flex flex-col items-center justify-end pb-12 sm:pb-16 px-4 text-center';
  hud.innerHTML = `
    <div class="warp-portal-pill pointer-events-auto flex flex-col items-center gap-1.5 rounded-2xl border border-[#f0bd78]/50 bg-[#0d0a0f]/82 px-5 py-3 shadow-[0_14px_40px_rgba(0,0,0,0.85)] backdrop-blur-md">
      <span class="text-[10px] tracking-[0.24em] uppercase text-[#f0bd78]">${sectorText}</span>
      <p class="warp-portal-title text-lg sm:text-2xl text-[#fff2de] m-0 leading-tight">${destinationLabel}</p>
      <button type="button" data-warp-boost class="mt-1 inline-flex items-center gap-1.5 rounded-full border border-[#f4c97a]/55 bg-[#f0bd78]/15 px-3.5 py-1 text-[11px] sm:text-xs font-display text-[#ffe4b5] transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer">
        <span>⚡ Tap anywhere to Hyper-Boost</span>
        <span class="text-[#f4c97a]">+15 XP</span>
      </button>
    </div>
  `;
  container.appendChild(hud);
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

  let centerX = window.innerWidth * 0.5;
  let centerY = window.innerHeight * 0.5;
  let targetX = centerX;
  let targetY = centerY;

  let speedMultiplier = 1;
  let boosted = false;
  let virtualElapsed = 0;
  let lastNow = performance.now();

  const sparks: TrailSpark[] = [];
  const rings: ShockRing[] = [];

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const spawnSparks = (x: number, y: number, count: number, radialSpeed = 1.6) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 1.4) * radialSpeed;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd * 60,
        vy: Math.sin(a) * spd * 60,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
        size: 1.3 + Math.random() * 2.2,
        isGold: i % 3 !== 0,
      });
    }
  };

  const triggerBoost = (bx: number, by: number) => {
    if (!active) return;
    targetX = bx;
    targetY = by;
    rings.push({ x: bx, y: by, radius: 10, alpha: 1 });
    spawnSparks(bx, by, 22, 2.8);
    if (!boosted) {
      boosted = true;
      speedMultiplier = 1.75;
      const boostBtn = hud.querySelector('[data-warp-boost]');
      if (boostBtn) {
        boostBtn.innerHTML = '<span>✨ HYPER-BOOST ENGAGED · +15 XP</span>';
      }
      opts.onBoost?.();
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    targetX = width * 0.5 + (e.clientX - width * 0.5) * 0.45;
    targetY = height * 0.5 + (e.clientY - height * 0.5) * 0.45;
    if (Math.random() < 0.55) {
      spawnSparks(e.clientX, e.clientY, 2, 0.7);
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    triggerBoost(e.clientX, e.clientY);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Enter') {
      triggerBoost(centerX, centerY);
    }
  };

  window.addEventListener('resize', resize);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);

  const starCount = width < 640 ? 130 : 210;
  const stars = Array.from({ length: starCount }, (_, index) => ({
    angle: index * 2.399963 + (Math.random() - 0.5) * 0.28,
    depth: Math.random(),
    speed: 0.95 + Math.random() * 1.25,
    size: 0.8 + Math.random() * 1.5,
    isGold: index % 4 === 0,
  }));

  const stop = () => {
    if (!active) return;
    active = false;
    window.cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('keydown', onKeyDown);
    container.remove();
  };

  const draw = (now: number) => {
    if (!active) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    virtualElapsed += dt * 1000 * speedMultiplier;

    const progress = Math.min(1, virtualElapsed / baseDuration);
    const veil = Math.pow(Math.sin(Math.PI * progress), 0.72);
    const warpIntensity = Math.pow(Math.sin(Math.PI * progress), 1.05);

    centerX += (targetX - centerX) * Math.min(1, dt * 8.5);
    centerY += (targetY - centerY) * Math.min(1, dt * 8.5);

    context.clearRect(0, 0, width, height);

    context.fillStyle = `rgba(3, 3, 7, ${veil * 0.9})`;
    context.fillRect(0, 0, width, height);

    const maxRadius = Math.hypot(width, height) * 0.72;

    // Portal glow around dynamic steering center
    const coreGlow = context.createRadialGradient(
      centerX,
      centerY,
      0,
      centerX,
      centerY,
      Math.min(width, height) * (boosted ? 0.42 : 0.34)
    );
    coreGlow.addColorStop(0, `rgba(255, 240, 200, ${warpIntensity * (boosted ? 0.34 : 0.22)})`);
    coreGlow.addColorStop(0.45, `rgba(244, 201, 122, ${warpIntensity * 0.14})`);
    coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = coreGlow;
    context.fillRect(0, 0, width, height);

    // Subtle holographic reticle ring around warp focal point
    context.save();
    context.translate(centerX, centerY);
    context.rotate(progress * Math.PI * (boosted ? 2.4 : 1.1));
    context.strokeStyle = `rgba(240, 189, 120, ${warpIntensity * 0.42})`;
    context.lineWidth = 1.4;
    context.setLineDash([12, 10]);
    context.beginPath();
    context.arc(0, 0, 34 + warpIntensity * 34, 0, Math.PI * 2);
    context.stroke();
    context.restore();

    // Radial star streaks
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      const travel = (star.depth + progress * star.speed * (boosted ? 2.4 : 1.9)) % 1;
      const radius = Math.pow(travel, 1.8) * maxRadius;
      const dx = Math.cos(star.angle);
      const dy = Math.sin(star.angle);
      const x = centerX + dx * radius;
      const y = centerY + dy * radius;
      const length = (10 + travel * (boosted ? 128 : 96)) * (0.2 + warpIntensity * 0.95);
      const alpha = (0.28 + warpIntensity * 0.72) * (0.3 + travel * 0.7);

      context.beginPath();
      context.moveTo(x - dx * length, y - dy * length);
      context.lineTo(x, y);
      context.lineWidth = star.size * (0.75 + travel * 1.4);
      context.lineCap = 'round';
      context.strokeStyle = star.isGold
        ? `rgba(244, 201, 122, ${alpha})`
        : `rgba(226, 232, 240, ${alpha})`;
      context.stroke();
    }

    // Shockwave rings from boost taps
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.radius += dt * 680;
      r.alpha -= dt * 1.9;
      if (r.alpha <= 0) {
        rings.splice(i, 1);
        continue;
      }
      context.beginPath();
      context.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      context.strokeStyle = `rgba(248, 212, 151, ${r.alpha})`;
      context.lineWidth = 2.5;
      context.stroke();
    }

    // Interactive stardust pointer sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const a = 1 - s.life / s.maxLife;
      context.fillStyle = s.isGold
        ? `rgba(248, 212, 151, ${a})`
        : `rgba(255, 248, 231, ${a})`;
      context.beginPath();
      context.arc(s.x, s.y, s.size * a, 0, Math.PI * 2);
      context.fill();
    }

    hud.style.opacity = String(Math.min(1, warpIntensity * 1.35));

    if (progress < 1) {
      frame = window.requestAnimationFrame(draw);
    } else {
      stop();
    }
  };

  frame = window.requestAnimationFrame(draw);
  return stop;
}
