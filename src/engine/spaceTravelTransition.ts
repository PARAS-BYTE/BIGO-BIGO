/**
 * Full-screen dissolve & hyperspace star-flight transition between chapters.
 * Pitch-black solar space veil with shining-silver & solar-gold warp streaks.
 */
export function startSpaceTravelTransition(duration = 1250): () => void {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:90;pointer-events:none;';
  document.body.appendChild(canvas);
  const context = canvas.getContext('2d');
  if (!context) {
    canvas.remove();
    return () => {};
  }

  let width = 1;
  let height = 1;
  let frame = 0;
  let active = true;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const starCount = width < 640 ? 120 : 190;
  const stars = Array.from({ length: starCount }, (_, index) => ({
    angle: index * 2.399963 + (Math.random() - 0.5) * 0.28,
    depth: Math.random(),
    speed: 0.9 + Math.random() * 1.15,
    size: 0.7 + Math.random() * 1.4,
    isGold: index % 5 === 0,
  }));

  const started = performance.now();

  const stop = () => {
    if (!active) return;
    active = false;
    window.cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    canvas.remove();
  };

  const draw = (now: number) => {
    if (!active) return;
    const progress = Math.min(1, (now - started) / duration);
    // Smooth bell curve: peaks in the middle during scene swap, fades cleanly at both ends
    const veil = Math.pow(Math.sin(Math.PI * progress), 0.75);
    const warpIntensity = Math.pow(Math.sin(Math.PI * progress), 1.1);

    context.clearRect(0, 0, width, height);

    // Pitch-black solar space backdrop veil
    context.fillStyle = `rgba(0, 0, 0, ${veil * 0.88})`;
    context.fillRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxRadius = Math.hypot(width, height) * 0.68;

    // Subtle central starlight core flare
    const coreGlow = context.createRadialGradient(cx, cy, 0, cx, cy, Math.min(width, height) * 0.32);
    coreGlow.addColorStop(0, `rgba(226, 232, 240, ${warpIntensity * 0.22})`);
    coreGlow.addColorStop(0.45, `rgba(244, 201, 122, ${warpIntensity * 0.09})`);
    coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = coreGlow;
    context.fillRect(0, 0, width, height);

    // Radial shining-silver & solar-gold hyperspace streaks
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      const travel = (star.depth + progress * star.speed * 1.85) % 1;
      const radius = Math.pow(travel, 1.85) * maxRadius;
      const dx = Math.cos(star.angle);
      const dy = Math.sin(star.angle);
      const x = cx + dx * radius;
      const y = cy + dy * radius;
      const length = (8 + travel * 92) * (0.2 + warpIntensity * 0.95);
      const alpha = (0.25 + warpIntensity * 0.75) * (0.3 + travel * 0.7);

      context.beginPath();
      context.moveTo(x - dx * length, y - dy * length);
      context.lineTo(x, y);
      context.lineWidth = star.size * (0.7 + travel * 1.35);
      context.lineCap = 'round';
      context.strokeStyle = star.isGold
        ? `rgba(244, 201, 122, ${alpha})`
        : `rgba(226, 232, 240, ${alpha})`;
      context.stroke();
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
