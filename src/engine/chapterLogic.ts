import type { PhotoItem } from '../config';

export interface ParticleBudget {
  gateStars: number;
  openingStars: number;
  universeTunnelStars: number;
  universeTextStars: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Caps renderer pixel ratio at 2 on GPUs (and 1 on software WebGL)
 * to keep phone batteries and headless browsers smooth.
 */
export function capPixelRatio(devicePixelRatio: number, isSoftwareGl: boolean): number {
  if (isSoftwareGl) return 1;
  if (!Number.isFinite(devicePixelRatio) || devicePixelRatio <= 1) return 1;
  return Math.min(devicePixelRatio, 2);
}

/**
 * Phone-friendly particle counts scaled by viewport width.
 * Notice: `isSoftwareGl` does NOT alter scene content or counts (only rendering cost).
 */
export function getParticleBudget(viewportWidth: number): ParticleBudget {
  const isCompactMobile = viewportWidth < 640;
  return {
    gateStars: isCompactMobile ? 280 : 420,
    openingStars: isCompactMobile ? 360 : 540,
    universeTunnelStars: isCompactMobile ? 480 : 740,
    universeTextStars: isCompactMobile ? 1080 : 1420,
  };
}

/**
 * Clamps a requested chapter index into [0, totalChapters - 1].
 */
export function clampChapterIndex(index: number, totalChapters: number): number {
  if (totalChapters <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(Math.floor(index), totalChapters - 1));
}

/**
 * Resolves initial chapter from URL search params for direct testing/bookmarking:
 * - `?chapter=2` opens chapter 2 directly
 * - `?autostart=1` skips Gate (0) and starts at Opening Lines (1)
 */
export function getInitialChapterFromSearch(search: string, totalChapters: number): number {
  if (!search) return 0;
  const params = new URLSearchParams(search);
  const chapterParam = params.get('chapter');
  if (chapterParam !== null && chapterParam.trim() !== '') {
    const parsed = Number.parseInt(chapterParam, 10);
    if (!Number.isNaN(parsed)) {
      return clampChapterIndex(parsed, totalChapters);
    }
  }
  if (params.get('autostart') === '1') {
    return clampChapterIndex(1, totalChapters);
  }
  return 0;
}

/**
 * Formats ISO YYYY-MM-DD dates safely without timezone drift (e.g. "2000-01-01" -> "January 1, 2000").
 * Non-ISO custom strings are returned verbatim.
 */
export function formatDateFriendly(dateStr: string): string {
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return trimmed;

  const year = Number.parseInt(match[1], 10);
  const monthIdx = Number.parseInt(match[2], 10) - 1;
  const day = Number.parseInt(match[3], 10);

  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) {
    return trimmed;
  }

  return `${MONTH_NAMES[monthIdx]} ${day}, ${year}`;
}

/**
 * Builds the exact Chapter 2 subtitle.
 */
export function formatBirthdaySubtitle(birthdayDate: string): string {
  return `A star was born on ${formatDateFriendly(birthdayDate)}`;
}

/**
 * Calculates whole years of friendship from an ISO date string.
 */
export function getYearsOfFriendship(friendsSince: string, now: Date = new Date()): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(friendsSince.trim());
  if (!match) return 0;
  const startYear = Number.parseInt(match[1], 10);
  const startMonth = Number.parseInt(match[2], 10);
  const startDay = Number.parseInt(match[3], 10);

  let years = now.getUTCFullYear() - startYear;
  const currentMonth = now.getUTCMonth() + 1;
  const currentDay = now.getUTCDate();
  if (currentMonth < startMonth || (currentMonth === startMonth && currentDay < startDay)) {
    years -= 1;
  }
  return Math.max(0, years);
}

/**
 * Deterministically normalizes and resamples 2D text mask pixels into centered 3D world points.
 * Preserves aspect ratio so names never stretch on narrow mobile screens or wide desktops.
 */
export function normalizeSampledPoints(
  rawPoints: Point2D[],
  targetCount: number,
  maxWorldWidth: number,
  maxWorldHeight: number
): Point3D[] {
  if (rawPoints.length === 0 || targetCount <= 0) {
    return [];
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < rawPoints.length; i++) {
    const p = rawPoints[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;

  const scale = Math.min(maxWorldWidth / spanX, maxWorldHeight / spanY);
  const output: Point3D[] = new Array(targetCount);

  // Golden-ratio modular stride picks an evenly distributed subset across the glyph
  const stride = rawPoints.length / targetCount;

  for (let i = 0; i < targetCount; i++) {
    const srcIdx = Math.floor((i * stride) % rawPoints.length);
    const p = rawPoints[srcIdx];
    // Deterministic micro-depth scatter (-0.35 .. +0.35) so text feels dimensional in 3D
    const hash = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    const zJitter = ((hash - Math.floor(hash)) - 0.5) * 0.7;

    output[i] = {
      x: (p.x - centerX) * scale,
      y: -(p.y - centerY) * scale, // Flip 2D canvas Y-down to 3D Three.js Y-up
      z: zJitter,
    };
  }

  return output;
}

/**
 * Helper for future photo gallery chapters: returns a safe gradient fallback style
 * whenever an external image URL fails to load.
 */
export function getPhotoFallbackStyle(photo: PhotoItem): string {
  return photo.fallbackGradient || 'linear-gradient(135deg, #000000 0%, #141418 60%, #d49b42 100%)';
}
