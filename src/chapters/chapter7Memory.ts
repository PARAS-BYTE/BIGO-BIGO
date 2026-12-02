import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';
import { capPixelRatio, formatDateFriendly } from '../engine/chapterLogic';
import { setBirthdayWish } from '../engine/cakeLogic';
import {
  buildWishBackTemplate,
  formatFinalLetterBody,
  getClotheslineSlots,
  getFriendshipCounter,
  splitHeadingIntoWordLetters,
} from '../engine/memoryLogic';

interface AmbientStar {
  x: number;
  y: number;
  r: number;
  alpha: number;
  speed: number;
  phase: number;
  color: string;
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  angle: number;
  spin: number;
  wobble: number;
  wobbleSpeed: number;
  color: string;
}

const CELEBRATION_COLORS = ['#f4c97a', '#c4b5fd', '#ff9ebb', '#8be9fd', '#a8f0c6', '#ffe49e'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createBalloonSvg(fill: string, highlight: string): string {
  return `
    <svg viewBox="0 0 60 112" class="w-11 h-20 sm:w-14 sm:h-26 drop-shadow-[0_10px_18px_rgba(5,8,22,0.55)]" aria-hidden="true">
      <path d="M30 66 Q24 82 32 94 Q36 102 28 110" fill="none" stroke="rgba(248,246,240,0.45)" stroke-width="1.6" stroke-linecap="round" />
      <ellipse cx="30" cy="34" rx="23" ry="29" fill="${fill}" />
      <ellipse cx="22" cy="23" rx="6.5" ry="11" fill="${highlight}" opacity="0.45" transform="rotate(-18 22 23)" />
      <polygon points="26,62 34,62 30,68" fill="${fill}" />
    </svg>
  `;
}

/**
 * Chapter 7 — A MEMORY FOREVER (Grand Finale)
 * - Photos from CONFIG.photos fall one-by-one onto a gently curved clothesline as swinging polaroids;
 *   tapping any polaroid enlarges it in a lightbox.
 * - A wax-sealed starlight envelope appears and opens, typing out CONFIG.finalLetter signed by CONFIG.myName.
 * - Transitions into the celebration finale: letter-by-letter animated "Happy Birthday {friendName}!",
 *   bouncing balloons, 2D canvas fireworks & confetti, and a live ticking "days of friendship" counter.
 * - Includes "Replay the journey" (resets state & returns to Gate) and "Send a wish back" (copyable text box).
 * - Cleans up fireworks, confetti, timers, GSAP animations, and listeners completely in destroy().
 */
export function createChapter7Memory(ctx: ChapterContext): ChapterInstance {
  let canvas: HTMLCanvasElement | null = null;
  let canvas2d: CanvasRenderingContext2D | null = null;
  let rafId = 0;
  let loopRunning = false;
  let celebrationActive = false;
  let destroyed = false;

  let activeTimers: number[] = [];
  let activeIntervals: number[] = [];
  let activeTweens: Array<{ kill: () => void }> = [];
  let cleanupListeners: Array<() => void> = [];

  const stars: AmbientStar[] = [];
  const rockets: FireworkRocket[] = [];
  const sparks: FireworkSpark[] = [];
  const confetti: ConfettiPiece[] = [];

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    activeTimers.push(id);
    return id;
  };

  const scheduleInterval = (fn: () => void, ms: number) => {
    const id = window.setInterval(() => {
      if (!destroyed) fn();
    }, ms);
    activeIntervals.push(id);
    return id;
  };

  const init = () => {
    const { gsap } = ctx.libs;
    const { friendName, myName, friendsSince, photos, finalLetter } = ctx.config;

    const hostWidth = ctx.canvasHost.clientWidth || window.innerWidth;
    const hostHeight = ctx.canvasHost.clientHeight || window.innerHeight;
    let cw = hostWidth;
    let ch = hostHeight;
    const isCompact = hostWidth < 768;

    // -------------------------------------------------------------------------
    // 1. Dedicated 2D Canvas for Starlight Sky, Fireworks & Confetti
    // -------------------------------------------------------------------------
    canvas = document.createElement('canvas');
    canvas.setAttribute('data-testid', 'memory-canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    ctx.canvasHost.innerHTML = '';
    ctx.canvasHost.appendChild(canvas);
    canvas2d = canvas.getContext('2d');

    const resizeCanvas = () => {
      if (!canvas || !canvas2d) return;
      cw = ctx.canvasHost.clientWidth || window.innerWidth;
      ch = ctx.canvasHost.clientHeight || window.innerHeight;
      const dpr = capPixelRatio(window.devicePixelRatio || 1, false);
      canvas.width = Math.max(1, Math.floor(cw * dpr));
      canvas.height = Math.max(1, Math.floor(ch * dpr));
      canvas2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    cleanupListeners.push(() => window.removeEventListener('resize', resizeCanvas));

    // Seed gentle background stars
    const starTotal = isCompact ? 55 : 95;
    for (let i = 0; i < starTotal; i++) {
      stars.push({
        x: Math.random() * cw,
        y: Math.random() * ch,
        r: 0.7 + Math.random() * 1.5,
        alpha: 0.3 + Math.random() * 0.65,
        speed: 0.9 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#f4c97a' : i % 3 === 1 ? '#c4b5fd' : '#fff9ec',
      });
    }

    const spawnFireworkRocket = () => {
      if (!celebrationActive || rockets.length >= 4) return;
      const startX = cw * (0.14 + Math.random() * 0.72);
      const targetY = ch * (0.14 + Math.random() * 0.34);
      const color = CELEBRATION_COLORS[Math.floor(Math.random() * CELEBRATION_COLORS.length)];
      rockets.push({
        x: startX,
        y: ch + 12,
        vx: (Math.random() - 0.5) * 45,
        vy: -(380 + Math.random() * 180),
        targetY,
        color,
        trail: [],
      });
    };

    const explodeRocket = (rx: number, ry: number, primaryColor: string) => {
      const sparkBudget = isCompact ? 26 : 38;
      const secondaryColor =
        CELEBRATION_COLORS[Math.floor(Math.random() * CELEBRATION_COLORS.length)];
      for (let i = 0; i < sparkBudget; i++) {
        const angle = (i / sparkBudget) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
        const speed = 55 + Math.random() * 145;
        sparks.push({
          x: rx,
          y: ry,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.85 + Math.random() * 0.55,
          color: i % 3 === 0 ? secondaryColor : primaryColor,
          size: 1.6 + Math.random() * 1.8,
        });
      }
    };

    const seedConfetti = () => {
      confetti.length = 0;
      const count = isCompact ? 42 : 68;
      for (let i = 0; i < count; i++) {
        confetti.push({
          x: Math.random() * cw,
          y: -Math.random() * ch,
          vx: (Math.random() - 0.5) * 28,
          vy: 42 + Math.random() * 68,
          w: 6 + Math.random() * 5,
          h: 3.5 + Math.random() * 3.5,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 4.5,
          wobble: Math.random() * Math.PI * 2,
          wobbleSpeed: 2.2 + Math.random() * 2.5,
          color: CELEBRATION_COLORS[i % CELEBRATION_COLORS.length],
        });
      }
    };

    let lastFrameTime = performance.now();
    let rocketCooldown = 0.25;

    const renderCanvasFrame = (now: number) => {
      if (!loopRunning || !canvas2d || destroyed) return;
      const dt = Math.min(Math.max((now - lastFrameTime) * 0.001, 0.008), 0.08);
      lastFrameTime = now;
      const elapsed = now * 0.001;

      canvas2d.clearRect(0, 0, cw, ch);

      // Twinkling night sky stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = 0.45 + 0.55 * Math.sin(elapsed * s.speed + s.phase);
        canvas2d.globalAlpha = s.alpha * twinkle;
        canvas2d.fillStyle = s.color;
        canvas2d.beginPath();
        canvas2d.arc(s.x % cw, s.y % ch, s.r, 0, Math.PI * 2);
        canvas2d.fill();
      }

      if (celebrationActive) {
        rocketCooldown -= dt;
        if (rocketCooldown <= 0) {
          spawnFireworkRocket();
          rocketCooldown = isCompact ? 1.15 + Math.random() * 0.7 : 0.78 + Math.random() * 0.6;
        }

        // Update & draw firework rockets
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 7) r.trail.shift();

          r.x += r.vx * dt;
          r.y += r.vy * dt;
          r.vy += 170 * dt;

          // Draw trail
          for (let t = 0; t < r.trail.length; t++) {
            const pt = r.trail[t];
            canvas2d.globalAlpha = ((t + 1) / r.trail.length) * 0.65;
            canvas2d.fillStyle = r.color;
            canvas2d.beginPath();
            canvas2d.arc(pt.x, pt.y, 1.8, 0, Math.PI * 2);
            canvas2d.fill();
          }

          // Burst at target altitude or apex
          if (r.y <= r.targetY || r.vy >= -20) {
            explodeRocket(r.x, r.y, r.color);
            rockets.splice(i, 1);
          }
        }

        // Update & draw firework sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            sparks.splice(i, 1);
            continue;
          }
          sp.vx *= 0.975;
          sp.vy = sp.vy * 0.975 + 95 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;

          const ratio = 1 - sp.life / sp.maxLife;
          canvas2d.globalAlpha = ratio;
          canvas2d.fillStyle = sp.color;
          canvas2d.beginPath();
          canvas2d.arc(sp.x, sp.y, sp.size * (0.45 + ratio * 0.55), 0, Math.PI * 2);
          canvas2d.fill();
        }

        // Update & draw fluttering confetti
        for (let i = 0; i < confetti.length; i++) {
          const c = confetti[i];
          c.wobble += c.wobbleSpeed * dt;
          c.x += (c.vx + Math.sin(c.wobble) * 26) * dt;
          c.y += c.vy * dt;
          c.angle += c.spin * dt;

          if (c.y > ch + 18) {
            c.y = -14;
            c.x = Math.random() * cw;
          }
          if (c.x < -20) c.x = cw + 14;
          if (c.x > cw + 20) c.x = -14;

          canvas2d.save();
          canvas2d.translate(c.x, c.y);
          canvas2d.rotate(c.angle);
          canvas2d.globalAlpha = 0.85;
          canvas2d.fillStyle = c.color;
          const flipW = Math.max(1.5, Math.abs(Math.cos(c.wobble)) * c.w);
          canvas2d.fillRect(-flipW / 2, -c.h / 2, flipW, c.h);
          canvas2d.restore();
        }
      }

      canvas2d.globalAlpha = 1;
      rafId = window.requestAnimationFrame(renderCanvasFrame);
    };

    loopRunning = true;
    rafId = window.requestAnimationFrame(renderCanvasFrame);

    // -------------------------------------------------------------------------
    // 2. Semantic Scroll-Safe Finale Container
    // -------------------------------------------------------------------------
    const root = document.createElement('section');
    root.className =
      'relative w-full h-full overflow-y-auto overflow-x-hidden px-3 sm:px-6 pt-14 sm:pt-16 pb-20 flex flex-col items-center';
    root.setAttribute('aria-label', 'A Memory Forever');
    ctx.overlayHost.appendChild(root);

    // Floating decorative bouncing balloons layer (shown during finale)
    const balloonLayer = document.createElement('div');
    balloonLayer.setAttribute('data-testid', 'finale-balloons');
    balloonLayer.className =
      'fixed inset-0 pointer-events-none z-0 overflow-hidden opacity-0';
    const balloonConfigs = [
      { left: '2%', bottom: '16%', fill: '#f4c97a', hi: '#fff4d4', delay: 0 },
      { left: '7%', bottom: '46%', fill: '#c4b5fd', hi: '#ede9fe', delay: 0.35 },
      { left: '4%', bottom: '72%', fill: '#ff9ebb', hi: '#ffe4ec', delay: 0.7 },
      { right: '2%', bottom: '18%', fill: '#8be9fd', hi: '#e0fbff', delay: 0.2 },
      { right: '7%', bottom: '48%', fill: '#f4c97a', hi: '#fff4d4', delay: 0.55 },
      { right: '4%', bottom: '74%', fill: '#a8f0c6', hi: '#e6fff0', delay: 0.85 },
    ];
    const balloonEls: HTMLElement[] = [];
    balloonConfigs.forEach((b) => {
      const el = document.createElement('div');
      el.className = 'absolute';
      if (b.left) el.style.left = b.left;
      if (b.right) el.style.right = b.right;
      el.style.bottom = b.bottom;
      el.innerHTML = createBalloonSvg(b.fill, b.hi);
      balloonLayer.appendChild(el);
      balloonEls.push(el);
    });
    root.appendChild(balloonLayer);

    // Inner content stack above balloons
    const contentStack = document.createElement('div');
    contentStack.className =
      'relative z-10 w-full max-w-[980px] flex flex-col items-center gap-4 sm:gap-5';
    root.appendChild(contentStack);

    // -------------------------------------------------------------------------
    // 3. Clothesline with 8 Swinging Polaroids (CONFIG.photos)
    // -------------------------------------------------------------------------
    const clotheslineWrap = document.createElement('div');
    clotheslineWrap.setAttribute('data-testid', 'photo-clothesline');
    clotheslineWrap.className = 'w-full flex flex-col items-center gap-2 sm:gap-3';

    const lineTitle = document.createElement('p');
    lineTitle.className =
      'text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#f4c97a]/95 text-center px-12 sm:px-0';
    lineTitle.textContent = 'A Memory Forever · Tap any photo';
    clotheslineWrap.appendChild(lineTitle);

    const slots = getClotheslineSlots(photos.length, isCompact);
    const rowCount = isCompact ? 2 : 1;
    const polaroidEls: HTMLButtonElement[] = [];

    for (let r = 0; r < rowCount; r++) {
      const rowSlots = slots.filter((s) => s.row === r);
      const rowBlock = document.createElement('div');
      rowBlock.className = 'relative w-full pt-3 pb-2';

      // Curved twine rope + tiny warm fairy lights along the arc
      const ropeSvg = document.createElement('div');
      ropeSvg.className = 'absolute left-0 right-0 top-1.5 h-8 pointer-events-none';
      ropeSvg.innerHTML = `
        <svg viewBox="0 0 1000 44" preserveAspectRatio="none" class="w-full h-full overflow-visible" aria-hidden="true">
          <path d="M 0 6 Q 500 38 1000 6" fill="none" stroke="rgba(244,201,122,0.52)" stroke-width="2.2" />
          <circle cx="140" cy="14" r="3.2" fill="#ffe6a3" opacity="0.85" />
          <circle cx="360" cy="20" r="3.2" fill="#c4b5fd" opacity="0.85" />
          <circle cx="500" cy="22" r="3.6" fill="#ffe6a3" opacity="0.95" />
          <circle cx="640" cy="20" r="3.2" fill="#ff9ebb" opacity="0.85" />
          <circle cx="860" cy="14" r="3.2" fill="#ffe6a3" opacity="0.85" />
        </svg>
      `;
      rowBlock.appendChild(ropeSvg);

      const grid = document.createElement('div');
      grid.className = isCompact
        ? 'relative z-10 grid grid-cols-4 gap-2 px-1 items-start'
        : 'relative z-10 grid grid-cols-8 gap-3 px-2 items-start';

      rowSlots.forEach((slot) => {
        const photo = photos[slot.index];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('data-testid', `polaroid-btn-${slot.index}`);
        btn.setAttribute('aria-label', `Enlarge photo ${slot.index + 1}: ${photo.caption}`);
        btn.className =
          'group relative mx-auto w-full max-w-[84px] sm:max-w-[104px] bg-[#faf6ee] p-1 pb-3.5 rounded-[3px] shadow-[0_10px_22px_rgba(3,6,20,0.58)] cursor-pointer opacity-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4c97a] transition-shadow hover:shadow-[0_12px_28px_rgba(244,201,122,0.35)]';
        btn.style.transformOrigin = '50% 0%';

        // Tiny wooden clothespin clipping polaroid onto rope
        const pin = document.createElement('span');
        pin.setAttribute('aria-hidden', 'true');
        pin.className =
          'absolute -top-2.5 left-1/2 -translate-x-1/2 w-2 h-4 rounded-[2px] bg-gradient-to-b from-[#d8a76b] to-[#9b6a37] shadow-sm border border-[#f5d6a7]/40';
        btn.appendChild(pin);

        // Photo frame with gradient fallback underneath
        const frame = document.createElement('div');
        frame.className = 'relative w-full aspect-[4/5] rounded-[2px] overflow-hidden';
        frame.style.background = photo.fallbackGradient;

        const img = document.createElement('img');
        img.src = photo.url;
        img.alt = photo.caption;
        img.loading = 'eager';
        img.decoding = 'async';
        img.className = 'w-full h-full object-cover transition-transform duration-300 group-hover:scale-105';
        img.onerror = () => {
          img.style.display = 'none';
          const fallbackMark = document.createElement('div');
          fallbackMark.className =
            'absolute inset-0 flex items-center justify-center p-1 text-center font-display text-[10px] font-semibold text-[#f8f6f0]/90';
          fallbackMark.textContent = `#${slot.index + 1}`;
          frame.appendChild(fallbackMark);
        };
        frame.appendChild(img);
        btn.appendChild(frame);

        // Subtle polaroid bottom line label
        const miniLabel = document.createElement('span');
        miniLabel.className =
          'block mt-1 text-[9px] leading-tight text-[#2b2440]/80 font-display truncate px-0.5 text-center';
        miniLabel.textContent = `#${slot.index + 1}`;
        btn.appendChild(miniLabel);

        grid.appendChild(btn);
        polaroidEls.push(btn);
      });

      rowBlock.appendChild(grid);
      clotheslineWrap.appendChild(rowBlock);
    }

    contentStack.appendChild(clotheslineWrap);

    // -------------------------------------------------------------------------
    // 4. Center Stage: Envelope -> Typewriter Letter -> Grand Birthday Finale
    // -------------------------------------------------------------------------
    const stageArea = document.createElement('div');
    stageArea.className = 'w-full max-w-[540px] flex flex-col items-center justify-center mt-1';
    contentStack.appendChild(stageArea);

    // 4A. Wax-sealed Envelope
    const envelopeWrap = document.createElement('button');
    envelopeWrap.type = 'button';
    envelopeWrap.setAttribute('data-testid', 'letter-envelope');
    envelopeWrap.setAttribute('aria-label', 'Open birthday letter envelope');
    envelopeWrap.className =
      'relative w-[228px] sm:w-[264px] h-[146px] sm:h-[164px] cursor-pointer opacity-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f4c97a]';
    envelopeWrap.style.display = 'none';
    envelopeWrap.innerHTML = `
      <div class="relative w-full h-full rounded-2xl bg-gradient-to-br from-[#231f4c] via-[#1a1840] to-[#121130] border border-[#f4c97a]/45 shadow-[0_18px_42px_rgba(3,5,20,0.68)] overflow-hidden">
        <div data-envelope-flap class="absolute inset-x-0 top-0 h-[62%] origin-top z-20" style="clip-path: polygon(0 0, 100% 0, 50% 100%); background: linear-gradient(180deg, #332c6b 0%, #231f4c 100%); border-bottom: 1px solid rgba(244,201,122,0.35);"></div>
        <div class="absolute inset-0 z-10 pointer-events-none" style="clip-path: polygon(0 100%, 50% 46%, 100% 100%); background: linear-gradient(0deg, #1b1842 0%, #252154 100%);"></div>
        <div data-wax-seal class="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-gradient-to-br from-[#f9df9d] to-[#d4963f] shadow-[0_4px_14px_rgba(244,201,122,0.55)] flex items-center justify-center font-display text-xs font-bold text-[#141028]">
          ★
        </div>
        <p class="absolute bottom-3 inset-x-0 text-center z-20 font-display text-xs text-[#f4c97a]">For ${escapeHtml(friendName)} · Tap to open</p>
      </div>
    `;
    stageArea.appendChild(envelopeWrap);

    // 4B. Typewriter Final Letter Card
    const letterCard = document.createElement('div');
    letterCard.setAttribute('data-testid', 'final-letter-card');
    letterCard.className =
      'glass-card w-full rounded-3xl px-5 py-5 sm:px-7 sm:py-6 text-left flex flex-col gap-3 opacity-0';
    letterCard.style.display = 'none';

    const letterTopRow = document.createElement('div');
    letterTopRow.className = 'flex items-center justify-between gap-2';
    const letterKicker = document.createElement('p');
    letterKicker.className = 'text-xs font-semibold tracking-wide text-[#f4c97a]';
    letterKicker.textContent = `A Final Note for ${friendName}`;
    const skipTypeBtn = document.createElement('button');
    skipTypeBtn.type = 'button';
    skipTypeBtn.className =
      'text-xs font-medium text-[#c4b5fd] hover:text-[#f4c97a] cursor-pointer px-2 py-1 rounded-md focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
    skipTypeBtn.textContent = 'Finish typing';
    letterTopRow.append(letterKicker, skipTypeBtn);

    const letterBodyP = document.createElement('p');
    letterBodyP.setAttribute('data-testid', 'letter-typewriter-text');
    letterBodyP.className = 'text-sm sm:text-base leading-relaxed text-[#f1f2fa] min-h-[104px]';
    const letterTextSpan = document.createElement('span');
    const letterCursor = document.createElement('span');
    letterCursor.className = 'typing-cursor';
    letterBodyP.append(letterTextSpan, letterCursor);

    const letterSigRow = document.createElement('div');
    letterSigRow.className = 'flex items-center justify-between gap-3 pt-1';

    const celebrateBtn = document.createElement('button');
    celebrateBtn.type = 'button';
    celebrateBtn.className =
      'gold-cta min-h-[42px] px-5 py-1.5 rounded-full font-display font-semibold text-xs sm:text-sm cursor-pointer opacity-0 pointer-events-none transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
    celebrateBtn.textContent = 'Celebrate!';

    const letterSig = document.createElement('p');
    letterSig.setAttribute('data-testid', 'letter-signature');
    letterSig.className =
      'font-display text-base sm:text-lg font-semibold text-[#f4c97a] text-right opacity-0 ml-auto';
    letterSig.textContent = `— ${myName}`;

    letterSigRow.append(celebrateBtn, letterSig);
    letterCard.append(letterTopRow, letterBodyP, letterSigRow);
    stageArea.appendChild(letterCard);

    // 4C. Grand Celebration Finale Card (Heading + Live Counter + Buttons)
    const finaleCard = document.createElement('div');
    finaleCard.setAttribute('data-testid', 'birthday-finale-card');
    finaleCard.className =
      'glass-card w-full rounded-3xl px-5 py-6 sm:px-8 sm:py-7 text-center flex flex-col items-center gap-4 opacity-0';
    finaleCard.style.display = 'none';

    // Animated letter-by-letter heading: "Happy Birthday {friendName}!"
    const headingEl = document.createElement('h1');
    headingEl.setAttribute('data-testid', 'finale-heading');
    headingEl.className =
      'font-display text-3xl sm:text-5xl font-bold leading-tight tracking-tight text-[#f8f6f0] [text-shadow:0_0_28px_rgba(244,201,122,0.45)] flex flex-wrap justify-center gap-x-2.5 gap-y-1';
    const wordLetters = splitHeadingIntoWordLetters(`Happy Birthday ${friendName}!`);
    const headingLetterSpans: HTMLSpanElement[] = [];
    wordLetters.forEach((letters, wIdx) => {
      const wordWrap = document.createElement('span');
      wordWrap.className = 'inline-flex whitespace-nowrap';
      letters.forEach((ch) => {
        const span = document.createElement('span');
        span.className =
          wIdx === wordLetters.length - 1
            ? 'inline-block text-[#f4c97a] opacity-0'
            : 'inline-block opacity-0';
        span.textContent = ch;
        wordWrap.appendChild(span);
        headingLetterSpans.push(span);
      });
      headingEl.appendChild(wordWrap);
    });
    finaleCard.appendChild(headingEl);

    // Live Ticking "Days of Friendship" Counter
    const counterBox = document.createElement('div');
    counterBox.setAttribute('data-testid', 'friendship-counter');
    counterBox.className =
      'w-full max-w-[380px] rounded-2xl border border-[#c4b5fd]/25 bg-[#090d26]/65 px-4 py-3.5 flex flex-col items-center gap-1';

    const daysRow = document.createElement('div');
    daysRow.className = 'flex items-baseline justify-center gap-2 flex-wrap';
    const daysNumEl = document.createElement('span');
    daysNumEl.setAttribute('data-testid', 'friendship-days-count');
    daysNumEl.className = 'font-display text-2xl sm:text-3xl font-bold text-[#f4c97a] tabular-nums';
    const daysLabelEl = document.createElement('span');
    daysLabelEl.className = 'font-display text-sm sm:text-base font-medium text-[#f8f6f0]';
    daysLabelEl.textContent = 'days of friendship';
    daysRow.append(daysNumEl, daysLabelEl);

    const liveClockEl = document.createElement('p');
    liveClockEl.setAttribute('data-testid', 'friendship-live-clock');
    liveClockEl.className = 'text-xs sm:text-sm text-[#c4b5fd] tabular-nums';

    counterBox.append(daysRow, liveClockEl);
    finaleCard.appendChild(counterBox);

    const friendlySince = formatDateFriendly(friendsSince);
    const updateFriendshipCounter = () => {
      const dur = getFriendshipCounter(friendsSince, Date.now());
      daysNumEl.textContent = dur.days.toLocaleString();
      liveClockEl.textContent = `${pad2(dur.hours)}h ${pad2(dur.minutes)}m ${pad2(dur.seconds)}s · friends since ${friendlySince}`;
    };
    updateFriendshipCounter();
    scheduleInterval(updateFriendshipCounter, 1000);

    // Primary & Secondary Buttons
    const actionsRow = document.createElement('div');
    actionsRow.className = 'w-full flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1';

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className =
      'gold-cta w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-full font-display font-semibold text-sm sm:text-base whitespace-nowrap cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f4c97a]';
    replayBtn.textContent = 'Replay the journey';

    const wishBackBtn = document.createElement('button');
    wishBackBtn.type = 'button';
    wishBackBtn.className =
      'glass-button-secondary w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-full font-display font-medium text-sm sm:text-base text-[#f8f6f0] hover:border-[#f4c97a]/55 whitespace-nowrap cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#c4b5fd]';
    wishBackBtn.textContent = 'Send a wish back';

    actionsRow.append(replayBtn, wishBackBtn);
    finaleCard.appendChild(actionsRow);

    const rereadLetterBtn = document.createElement('button');
    rereadLetterBtn.type = 'button';
    rereadLetterBtn.className =
      'text-xs sm:text-sm font-medium text-[#c4b5fd] hover:text-[#f4c97a] underline underline-offset-4 cursor-pointer min-h-[36px] px-3 focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
    rereadLetterBtn.textContent = `Re-read ${myName}’s letter`;
    finaleCard.appendChild(rereadLetterBtn);

    stageArea.appendChild(finaleCard);

    // -------------------------------------------------------------------------
    // 5. Enlarged Polaroid Lightbox Modal
    // -------------------------------------------------------------------------
    const lightboxBackdrop = document.createElement('div');
    lightboxBackdrop.setAttribute('data-testid', 'polaroid-lightbox');
    lightboxBackdrop.className =
      'fixed inset-0 z-40 flex items-center justify-center px-5 py-10 bg-[#040717]/80';
    lightboxBackdrop.style.display = 'none';

    const lightboxPolaroid = document.createElement('div');
    lightboxPolaroid.className =
      'w-full max-w-[330px] sm:max-w-[390px] bg-[#faf6ee] p-3 pb-5 rounded-md shadow-[0_24px_60px_rgba(0,0,0,0.75)] flex flex-col items-center gap-3';

    const lightboxImgBox = document.createElement('div');
    lightboxImgBox.className = 'relative w-full aspect-[4/5] rounded-[3px] overflow-hidden';

    const lightboxImg = document.createElement('img');
    lightboxImg.className = 'w-full h-full object-cover';
    lightboxImgBox.appendChild(lightboxImg);

    const lightboxFallback = document.createElement('div');
    lightboxFallback.className =
      'absolute inset-0 flex items-center justify-center p-6 text-center font-display text-lg font-semibold text-[#f8f6f0]';
    lightboxFallback.style.display = 'none';
    lightboxImgBox.appendChild(lightboxFallback);

    const lightboxCaption = document.createElement('p');
    lightboxCaption.className =
      'font-display text-sm sm:text-base leading-snug text-[#1f1a33] text-center px-1';

    const lightboxFooter = document.createElement('div');
    lightboxFooter.className = 'w-full flex items-center justify-between pt-1 px-1';
    const lightboxMeta = document.createElement('span');
    lightboxMeta.className = 'text-xs font-semibold text-[#5a4e7a]';
    const lightboxCloseBtn = document.createElement('button');
    lightboxCloseBtn.type = 'button';
    lightboxCloseBtn.className =
      'min-h-[40px] px-5 py-1.5 rounded-full bg-[#1a1638] text-[#f8f6f0] font-display text-xs sm:text-sm font-semibold cursor-pointer hover:bg-[#2a2356] focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
    lightboxCloseBtn.textContent = 'Close';
    lightboxFooter.append(lightboxMeta, lightboxCloseBtn);

    lightboxPolaroid.append(lightboxImgBox, lightboxCaption, lightboxFooter);
    lightboxBackdrop.appendChild(lightboxPolaroid);
    ctx.overlayHost.appendChild(lightboxBackdrop);

    const openLightbox = (photoIdx: number) => {
      const photo = photos[photoIdx];
      if (!photo) return;
      lightboxImgBox.style.background = photo.fallbackGradient;
      lightboxFallback.style.display = 'none';
      lightboxImg.style.display = 'block';
      lightboxImg.alt = photo.caption;
      lightboxImg.onerror = () => {
        lightboxImg.style.display = 'none';
        lightboxFallback.textContent = `Memory #${photoIdx + 1}`;
        lightboxFallback.style.display = 'flex';
      };
      lightboxImg.src = photo.url;
      lightboxCaption.textContent = photo.caption;
      lightboxMeta.textContent = `Photo ${photoIdx + 1} of ${photos.length}`;

      lightboxBackdrop.style.display = 'flex';
      const tl = gsap.timeline();
      tl.fromTo(
        lightboxPolaroid,
        { opacity: 0, scale: 0.88, rotate: -3 },
        { opacity: 1, scale: 1, rotate: 0, duration: 0.34, ease: 'back.out(1.4)' }
      );
      activeTweens.push(tl);
    };

    const closeLightbox = () => {
      if (lightboxBackdrop.style.display === 'none') return;
      const tl = gsap.timeline({
        onComplete: () => {
          lightboxBackdrop.style.display = 'none';
        },
      });
      tl.to(lightboxPolaroid, { opacity: 0, scale: 0.92, duration: 0.2, ease: 'power2.in' });
      activeTweens.push(tl);
    };

    // -------------------------------------------------------------------------
    // 6. "Send a wish back" Copyable Text Box Modal
    // -------------------------------------------------------------------------
    const wishBackBackdrop = document.createElement('div');
    wishBackBackdrop.setAttribute('data-testid', 'wish-back-modal');
    wishBackBackdrop.className =
      'fixed inset-0 z-40 flex items-center justify-center px-5 py-10 bg-[#040717]/75';
    wishBackBackdrop.style.display = 'none';

    const wishBackCard = document.createElement('div');
    wishBackCard.className =
      'glass-card w-full max-w-[360px] sm:max-w-[440px] rounded-3xl px-6 py-6 text-center flex flex-col items-center gap-3.5';

    const wbTitle = document.createElement('h2');
    wbTitle.className = 'font-display text-xl font-semibold text-[#f8f6f0]';
    wbTitle.textContent = `Send a wish back to ${myName}`;

    const wbDesc = document.createElement('p');
    wbDesc.className = 'text-xs sm:text-sm text-[#c4b5fd]';
    wbDesc.textContent = 'Edit your reply below and copy it to paste in chat!';

    const wbTextarea = document.createElement('textarea');
    wbTextarea.setAttribute('data-testid', 'wish-back-textarea');
    wbTextarea.setAttribute('aria-label', 'Message to copy');
    wbTextarea.rows = 4;
    wbTextarea.value = buildWishBackTemplate(myName, friendName);
    wbTextarea.className =
      'w-full rounded-2xl border border-[#c4b5fd]/35 bg-[#080d24]/85 px-4 py-3 text-sm text-[#f8f6f0] leading-relaxed resize-none focus:outline-none focus:border-[#f4c97a]';

    const wbActions = document.createElement('div');
    wbActions.className = 'w-full flex items-center justify-center gap-2.5 pt-1';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className =
      'gold-cta flex-1 min-h-[44px] px-5 py-2 rounded-full font-display font-semibold text-sm cursor-pointer transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
    copyBtn.textContent = 'Copy message';

    const wbCloseBtn = document.createElement('button');
    wbCloseBtn.type = 'button';
    wbCloseBtn.className =
      'glass-button-secondary min-h-[44px] px-5 py-2 rounded-full font-display text-sm font-medium text-[#f8f6f0] hover:border-[#f4c97a]/55 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c4b5fd]';
    wbCloseBtn.textContent = 'Close';

    wbActions.append(copyBtn, wbCloseBtn);
    wishBackCard.append(wbTitle, wbDesc, wbTextarea, wbActions);
    wishBackBackdrop.appendChild(wishBackCard);
    ctx.overlayHost.appendChild(wishBackBackdrop);

    const openWishBackModal = () => {
      copyBtn.textContent = 'Copy message';
      wishBackBackdrop.style.display = 'flex';
      const tl = gsap.timeline();
      tl.fromTo(
        wishBackCard,
        { opacity: 0, y: 14, scale: 0.94 },
        { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'back.out(1.4)' }
      );
      activeTweens.push(tl);
    };

    const closeWishBackModal = () => {
      if (wishBackBackdrop.style.display === 'none') return;
      const tl = gsap.timeline({
        onComplete: () => {
          wishBackBackdrop.style.display = 'none';
        },
      });
      tl.to(wishBackCard, { opacity: 0, y: 8, scale: 0.96, duration: 0.2, ease: 'power2.in' });
      activeTweens.push(tl);
    };

    const copyWishBackText = async () => {
      const text = wbTextarea.value;
      let copied = false;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied) {
        wbTextarea.focus();
        wbTextarea.select();
        try {
          document.execCommand('copy');
          copied = true;
        } catch {
          copied = false;
        }
      }
      copyBtn.textContent = copied ? 'Copied!' : 'Selected — press Copy';
      scheduleTimer(() => {
        copyBtn.textContent = 'Copy message';
      }, 2200);
    };

    // -------------------------------------------------------------------------
    // 7. Re-read Letter Modal (so the user can revisit the letter anytime during Finale)
    // -------------------------------------------------------------------------
    const rereadBackdrop = document.createElement('div');
    rereadBackdrop.setAttribute('data-testid', 'reread-letter-modal');
    rereadBackdrop.className =
      'fixed inset-0 z-40 flex items-center justify-center px-5 py-10 bg-[#040717]/75';
    rereadBackdrop.style.display = 'none';

    const cleanLetterBody = formatFinalLetterBody(finalLetter, myName);
    const rereadCard = document.createElement('div');
    rereadCard.className =
      'glass-card w-full max-w-[370px] sm:max-w-[480px] rounded-3xl px-6 py-6 text-left flex flex-col gap-3.5';
    rereadCard.innerHTML = `
      <p class="text-xs font-semibold tracking-wide text-[#f4c97a]">A Final Note for ${escapeHtml(friendName)}</p>
      <p class="text-sm sm:text-base leading-relaxed text-[#f1f2fa]">${escapeHtml(cleanLetterBody)}</p>
      <p class="font-display text-base sm:text-lg font-semibold text-[#f4c97a] text-right">— ${escapeHtml(myName)}</p>
    `;
    const rereadCloseBtn = document.createElement('button');
    rereadCloseBtn.type = 'button';
    rereadCloseBtn.className =
      'gold-cta self-center mt-1 min-h-[44px] px-6 py-2 rounded-full font-display font-semibold text-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f4c97a]';
    rereadCloseBtn.textContent = 'Close';
    rereadCard.appendChild(rereadCloseBtn);
    rereadBackdrop.appendChild(rereadCard);
    ctx.overlayHost.appendChild(rereadBackdrop);

    // -------------------------------------------------------------------------
    // 8. Story Choreography: Polaroids -> Envelope & Typewriter -> Grand Finale
    // -------------------------------------------------------------------------
    let envelopeOpened = false;
    let letterDone = false;
    let finaleStarted = false;
    let typeTimerId = 0;

    const launchGrandFinale = () => {
      if (finaleStarted || destroyed) return;
      finaleStarted = true;
      ctx.setPhase('finale');

      // Activate canvas fireworks + confetti
      celebrationActive = true;
      seedConfetti();
      spawnFireworkRocket();
      scheduleTimer(() => spawnFireworkRocket(), 420);

      // Reveal & bounce balloons along left/right framing edges
      const bReveal = gsap.to(balloonLayer, { opacity: 1, duration: 0.85, ease: 'power2.out' });
      activeTweens.push(bReveal);
      balloonEls.forEach((el, idx) => {
        const bFloat = gsap.fromTo(
          el,
          { y: 18, rotation: idx % 2 === 0 ? -4 : 4 },
          {
            y: -22,
            rotation: idx % 2 === 0 ? 4 : -4,
            duration: 2.2 + (idx % 3) * 0.45,
            delay: idx * 0.14,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          }
        );
        activeTweens.push(bFloat);
      });

      // Transition smoothly from letter card into the grand celebration card
      const tl = gsap.timeline();
      tl.to(letterCard, {
        opacity: 0,
        y: -12,
        scale: 0.96,
        duration: 0.4,
        ease: 'power2.in',
        onComplete: () => {
          letterCard.style.display = 'none';
          finaleCard.style.display = 'flex';
        },
      });
      tl.fromTo(
        finaleCard,
        { opacity: 0, y: 18, scale: 0.95 },
        { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'power3.out' }
      );
      tl.fromTo(
        headingLetterSpans,
        { opacity: 0, y: 24, scale: 0.65 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.48,
          stagger: 0.036,
          ease: 'back.out(1.9)',
        },
        '-=0.2'
      );
      activeTweens.push(tl);
    };

    const finishLetterTyping = () => {
      if (letterDone || destroyed) return;
      letterDone = true;
      if (typeTimerId) {
        window.clearTimeout(typeTimerId);
        typeTimerId = 0;
      }
      letterTextSpan.textContent = cleanLetterBody;
      letterCursor.classList.add('hidden');
      skipTypeBtn.style.display = 'none';

      const sigTween = gsap.to(letterSig, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' });
      activeTweens.push(sigTween);

      celebrateBtn.classList.remove('pointer-events-none');
      const celTween = gsap.to(celebrateBtn, { opacity: 1, duration: 0.45, ease: 'power2.out' });
      activeTweens.push(celTween);

      scheduleTimer(() => launchGrandFinale(), 2600);
    };

    const startLetterTypewriter = () => {
      if (destroyed) return;
      ctx.setPhase('letter');
      letterCard.style.display = 'flex';

      const revealTl = gsap.timeline();
      revealTl.fromTo(
        letterCard,
        { opacity: 0, y: 20, scale: 0.95 },
        { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'power3.out' }
      );
      activeTweens.push(revealTl);

      let charIdx = 0;
      const stepType = () => {
        if (destroyed || letterDone) return;
        // Type 2 characters per gentle pulse for crisp ~4.2s pacing on mobile
        charIdx = Math.min(cleanLetterBody.length, charIdx + 2);
        letterTextSpan.textContent = cleanLetterBody.slice(0, charIdx);
        if (charIdx >= cleanLetterBody.length) {
          finishLetterTyping();
          return;
        }
        typeTimerId = window.setTimeout(stepType, 22);
        activeTimers.push(typeTimerId);
      };
      typeTimerId = window.setTimeout(stepType, 260);
      activeTimers.push(typeTimerId);
    };

    const openEnvelope = () => {
      if (envelopeOpened || destroyed) return;
      envelopeOpened = true;
      const flap = envelopeWrap.querySelector('[data-envelope-flap]');
      const seal = envelopeWrap.querySelector('[data-wax-seal]');

      const openTl = gsap.timeline({
        onComplete: () => {
          envelopeWrap.style.display = 'none';
          startLetterTypewriter();
        },
      });
      if (seal) {
        openTl.to(seal, { scale: 0, opacity: 0, duration: 0.25, ease: 'power2.in' }, 0);
      }
      if (flap) {
        openTl.to(flap, { scaleY: -0.92, duration: 0.42, ease: 'power2.inOut' }, 0.12);
      }
      openTl.to(envelopeWrap, { opacity: 0, y: -16, scale: 0.92, duration: 0.35, ease: 'power2.in' }, 0.48);
      activeTweens.push(openTl);
    };

    // Kick off Phase 1: Drop Polaroids one-by-one onto clothesline & start pendulum swing
    ctx.setPhase('polaroids');
    polaroidEls.forEach((el, idx) => {
      const slot = slots[idx];
      const dropTl = gsap.timeline({ delay: 0.12 + idx * 0.15 });
      dropTl.fromTo(
        el,
        { opacity: 0, y: -56, scale: 0.86, rotation: slot.baseTiltDeg - 6 },
        {
          opacity: 1,
          y: slot.sagPx,
          scale: 1,
          rotation: slot.baseTiltDeg,
          duration: 0.48,
          ease: 'back.out(1.35)',
        }
      );
      dropTl.call(() => {
        if (destroyed) return;
        const swing = gsap.to(el, {
          rotation: slot.baseTiltDeg + (idx % 2 === 0 ? slot.swingAmpDeg : -slot.swingAmpDeg),
          duration: slot.swingDuration,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        activeTweens.push(swing);
      });
      activeTweens.push(dropTl);
    });

    // Show the wax-sealed envelope shortly after polaroids land, then open it
    scheduleTimer(() => {
      if (destroyed) return;
      ctx.setPhase('envelope');
      envelopeWrap.style.display = 'block';
      const envIn = gsap.fromTo(
        envelopeWrap,
        { opacity: 0, y: 24, scale: 0.9 },
        { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'back.out(1.4)' }
      );
      activeTweens.push(envIn);

      scheduleTimer(() => {
        if (!envelopeOpened) openEnvelope();
      }, 950);
    }, 1450);

    // -------------------------------------------------------------------------
    // 9. Event Listeners (tracked for complete cleanup)
    // -------------------------------------------------------------------------
    polaroidEls.forEach((btn, idx) => {
      const onTap = () => openLightbox(idx);
      btn.addEventListener('click', onTap);
      cleanupListeners.push(() => btn.removeEventListener('click', onTap));
    });

    const onEnvelopeTap = () => openEnvelope();
    envelopeWrap.addEventListener('click', onEnvelopeTap);
    cleanupListeners.push(() => envelopeWrap.removeEventListener('click', onEnvelopeTap));

    const onSkipType = () => finishLetterTyping();
    skipTypeBtn.addEventListener('click', onSkipType);
    cleanupListeners.push(() => skipTypeBtn.removeEventListener('click', onSkipType));

    const onCelebrateClick = () => launchGrandFinale();
    celebrateBtn.addEventListener('click', onCelebrateClick);
    cleanupListeners.push(() => celebrateBtn.removeEventListener('click', onCelebrateClick));

    const onReplayClick = () => {
      // Properly reset runtime state (wish memory, etc.) before returning to Gate
      setBirthdayWish('');
      ctx.goToChapter(0);
    };
    replayBtn.addEventListener('click', onReplayClick);
    cleanupListeners.push(() => replayBtn.removeEventListener('click', onReplayClick));

    const onWishBackClick = () => openWishBackModal();
    wishBackBtn.addEventListener('click', onWishBackClick);
    cleanupListeners.push(() => wishBackBtn.removeEventListener('click', onWishBackClick));

    const onCopyClick = () => {
      copyWishBackText();
    };
    copyBtn.addEventListener('click', onCopyClick);
    cleanupListeners.push(() => copyBtn.removeEventListener('click', onCopyClick));

    const onWbClose = () => closeWishBackModal();
    wbCloseBtn.addEventListener('click', onWbClose);
    cleanupListeners.push(() => wbCloseBtn.removeEventListener('click', onWbClose));

    const onWbBackdrop = (e: MouseEvent) => {
      if (e.target === wishBackBackdrop) closeWishBackModal();
    };
    wishBackBackdrop.addEventListener('click', onWbBackdrop);
    cleanupListeners.push(() => wishBackBackdrop.removeEventListener('click', onWbBackdrop));

    const onLightboxClose = () => closeLightbox();
    lightboxCloseBtn.addEventListener('click', onLightboxClose);
    cleanupListeners.push(() => lightboxCloseBtn.removeEventListener('click', onLightboxClose));

    const onLightboxBackdrop = (e: MouseEvent) => {
      if (e.target === lightboxBackdrop) closeLightbox();
    };
    lightboxBackdrop.addEventListener('click', onLightboxBackdrop);
    cleanupListeners.push(() => lightboxBackdrop.removeEventListener('click', onLightboxBackdrop));

    const onRereadOpen = () => {
      rereadBackdrop.style.display = 'flex';
      const tl = gsap.fromTo(
        rereadCard,
        { opacity: 0, y: 12, scale: 0.95 },
        { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'power2.out' }
      );
      activeTweens.push(tl);
    };
    rereadLetterBtn.addEventListener('click', onRereadOpen);
    cleanupListeners.push(() => rereadLetterBtn.removeEventListener('click', onRereadOpen));

    const onRereadClose = () => {
      rereadBackdrop.style.display = 'none';
    };
    rereadCloseBtn.addEventListener('click', onRereadClose);
    cleanupListeners.push(() => rereadCloseBtn.removeEventListener('click', onRereadClose));

    const onRereadBackdrop = (e: MouseEvent) => {
      if (e.target === rereadBackdrop) rereadBackdrop.style.display = 'none';
    };
    rereadBackdrop.addEventListener('click', onRereadBackdrop);
    cleanupListeners.push(() => rereadBackdrop.removeEventListener('click', onRereadBackdrop));
  };

  const destroy = () => {
    destroyed = true;
    celebrationActive = false;
    loopRunning = false;

    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    for (const id of activeTimers) {
      window.clearTimeout(id);
    }
    activeTimers = [];

    for (const id of activeIntervals) {
      window.clearInterval(id);
    }
    activeIntervals = [];

    for (const tw of activeTweens) {
      tw.kill();
    }
    activeTweens = [];

    for (const off of cleanupListeners) {
      off();
    }
    cleanupListeners = [];

    stars.length = 0;
    rockets.length = 0;
    sparks.length = 0;
    confetti.length = 0;

    if (canvas2d && canvas) {
      canvas2d.clearRect(0, 0, canvas.width, canvas.height);
    }
    if (canvas && canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
    canvas = null;
    canvas2d = null;
  };

  return { init, destroy };
}
