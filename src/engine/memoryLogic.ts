/**
 * Pure decoupled logic for Chapter 7: A Memory Forever.
 * Covers live days-of-friendship ticking math, letter signature deduplication,
 * heading letter splitting, polaroid clothesline layout, and wish-back copy text.
 */

export interface FriendshipDuration {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

/**
 * Parses a YYYY-MM-DD date string at local midnight without UTC timezone drift
 * and computes live elapsed days, hours, minutes, and seconds since friendsSince.
 */
export function getFriendshipCounter(
  friendsSince: string,
  nowMs: number = Date.now()
): FriendshipDuration {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(friendsSince.trim());
  const startMs = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 0, 0, 0, 0).getTime()
    : Date.parse(friendsSince);

  if (!Number.isFinite(startMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0 };
  }

  const elapsedMs = Math.max(0, nowMs - startMs);
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const remAfterDays = totalSeconds % 86400;
  const hours = Math.floor(remAfterDays / 3600);
  const remAfterHours = remAfterDays % 3600;
  const minutes = Math.floor(remAfterHours / 60);
  const seconds = remAfterHours % 60;

  return { days, hours, minutes, seconds, totalSeconds };
}

/**
 * Strips a trailing duplicate "— {myName}" or "- {myName}" signature from finalLetter
 * so the stylized signature line at the bottom of the letter never duplicates the name.
 */
export function formatFinalLetterBody(finalLetter: string, myName: string): string {
  const trimmed = finalLetter.trim();
  const cleanName = myName.trim();
  if (!cleanName) return trimmed;

  const escaped = cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sigRegex = new RegExp(`\\s*[—–-]\\s*${escaped}\\s*$`, 'i');
  return trimmed.replace(sigRegex, '').trim();
}

export interface ClotheslineSlot {
  index: number;
  row: number;
  col: number;
  sagPx: number;
  baseTiltDeg: number;
  swingAmpDeg: number;
  swingDuration: number;
}

/**
 * Computes natural catenary sag and pendulum swing parameters for hanging polaroids
 * across 2 rows of 4 on compact/mobile viewports or 1 sweeping line on wide screens.
 */
export function getClotheslineSlots(photoCount: number, isCompact: boolean): ClotheslineSlot[] {
  const slots: ClotheslineSlot[] = [];
  const perRow = isCompact ? 4 : Math.max(1, photoCount);

  for (let i = 0; i < photoCount; i++) {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const rowLen = Math.min(perRow, photoCount - row * perRow);
    const norm = rowLen <= 1 ? 0 : (col / (rowLen - 1)) * 2 - 1; // -1..+1 across line
    // Parabolic catenary droop: deepest in center (norm = 0), higher at ends (|norm| = 1)
    const maxSag = isCompact ? 14 : 22;
    const sagPx = Math.round((1 - norm * norm) * maxSag);
    const baseTiltDeg = Number((((i % 2 === 0 ? -1 : 1) * (2.2 + (i % 3) * 1.1)) + norm * 2.0).toFixed(1));

    slots.push({
      index: i,
      row,
      col,
      sagPx,
      baseTiltDeg,
      swingAmpDeg: 2.6 + (i % 3) * 0.7,
      swingDuration: 2.3 + (i % 4) * 0.35,
    });
  }

  return slots;
}

/**
 * Splits a celebration heading into word arrays of individual characters
 * so GSAP can animate every letter while preserving clean responsive word wrapping.
 */
export function splitHeadingIntoWordLetters(heading: string): string[][] {
  return heading
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => Array.from(word));
}

/**
 * Builds a friendly default reply message for the "Send a wish back" copyable box.
 */
export function buildWishBackTemplate(myName: string, friendName: string): string {
  const sender = friendName.trim() || 'Me';
  const recipient = myName.trim() || 'friend';
  return `Hey ${recipient}! Just finished the birthday universe you made for me — officially the coolest surprise ever. Next snack run is on me! — ${sender}`;
}
