/**
 * Pure decoupled logic for Chapter 4: Cake Ceremony (Wish & Candles).
 * Keeps the birthday wish strictly in JS memory (no localStorage) and provides
 * deterministic math for microphone blow detection and candle layout/lighting.
 */

let storedBirthdayWish = '';

export function setBirthdayWish(wish: string): string {
  storedBirthdayWish = wish.trim();
  return storedBirthdayWish;
}

export function getBirthdayWish(): string {
  return storedBirthdayWish;
}

export function validateWishInput(rawWish: string): { valid: boolean; value: string; error?: string } {
  const value = rawWish.trim();
  if (!value) {
    return {
      valid: false,
      value: '',
      error: 'Type your wish first before locking it in.',
    };
  }
  return { valid: true, value };
}

/**
 * Computes normalized RMS loudness (0..1) from Web Audio AnalyserNode byte time-domain samples
 * (where 128 represents silence).
 */
export function computeAudioRms(timeDomainBytes: Uint8Array): number {
  if (timeDomainBytes.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < timeDomainBytes.length; i++) {
    const centered = (timeDomainBytes[i] - 128) / 128;
    sumSq += centered * centered;
  }
  return Math.sqrt(sumSq / timeDomainBytes.length);
}

/**
 * Determines whether current microphone loudness exceeds the candle-blowing threshold.
 */
export function isBlowDetected(rms: number, threshold = 0.14): boolean {
  return Number.isFinite(rms) && rms >= threshold;
}

/**
 * Scales the warm candle PointLight intensity smoothly as candles go out one by one.
 */
export function getCandleLightIntensity(
  litCount: number,
  totalCandles: number,
  flickerOffset: number,
  baseIntensity = 2.6
): number {
  if (litCount <= 0 || totalCandles <= 0) return 0;
  const ratio = Math.max(0, Math.min(1, litCount / totalCandles));
  return Math.max(0, baseIntensity * ratio + flickerOffset * ratio);
}

export interface CandleSlot {
  x: number;
  y: number;
  z: number;
  colorHex: number;
}

const CANDLE_COLORS = [0xff8fab, 0x9be7ff, 0xffe082, 0xc9b6ff, 0xa8f0c6];

/**
 * Arranges candles evenly in a circle on top of the upper cake tier.
 */
export function getCandlePositions(count: number, radius: number, topY: number): CandleSlot[] {
  const slots: CandleSlot[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    slots.push({
      x: Math.cos(angle) * radius,
      y: topY,
      z: Math.sin(angle) * radius,
      colorHex: CANDLE_COLORS[i % CANDLE_COLORS.length],
    });
  }
  return slots;
}

/**
 * Computes normalized horizontal drag/swipe progress (0..1) across a guide rect
 * and determines whether the swipe reached the cut threshold.
 */
export function computeSwipeProgress(
  clientX: number,
  rectLeft: number,
  rectWidth: number
): number {
  if (!Number.isFinite(rectWidth) || rectWidth <= 0) return 0;
  return Math.max(0, Math.min(1, (clientX - rectLeft) / rectWidth));
}

export function isSwipeCutComplete(progress: number, threshold = 0.78): boolean {
  return Number.isFinite(progress) && progress >= threshold;
}

export interface PlatePlacement {
  id: string;
  label: string;
  x: number;
  z: number;
  angle: number;
  isHero: boolean;
  scale: number;
  messageIndex: number;
}

/**
 * Computes deterministic non-overlapping table positions for Chapter 5 Cake Distribution:
 * - Friend plates sit evenly along the upper/side arc around the round table.
 * - The birthday friend's bigger golden plate sits prominently in front (+Z).
 */
export function getDistributionPlatePositions(
  friendNames: string[],
  heroName: string,
  radius = 2.55,
  heroZ = 2.45
): PlatePlacement[] {
  const placements: PlatePlacement[] = [];
  const count = friendNames.length;

  // Distribute friends along an inviting 230-degree horseshoe arc from left-front around the back to right-front
  const startAngle = Math.PI * 0.88; // front-left
  const endAngle = Math.PI * 2.12; // front-right (going through 1.5*PI = back)

  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const angle = startAngle + (endAngle - startAngle) * t;
    placements.push({
      id: `friend-${i}`,
      label: friendNames[i],
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      angle,
      isHero: false,
      scale: 0.92,
      messageIndex: i,
    });
  }

  // Hero's biggest slice on a golden plate right in front
  placements.push({
    id: 'hero-slice',
    label: `Yours, ${heroName}`,
    x: 0,
    z: heroZ,
    angle: Math.PI / 2,
    isHero: true,
    scale: 1.28,
    messageIndex: -1,
  });

  return placements;
}

