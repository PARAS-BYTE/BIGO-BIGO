/**
 * Pure decoupled logic for Chapter 6: Garden of Happiness.
 * Handles wish fallback, rolling hill height math, flower placements,
 * moon easter-egg tap counter, and reveal condition for "One last thing".
 */

export const DEFAULT_GARDEN_WISH =
  'May every orbit ahead bring loud laughs, late-night snacks, and zero Monday energy.';

/**
 * Returns the user's typed wish if present, otherwise a warm friendly default wish.
 */
export function resolveDisplayWish(typedWish: string): string {
  const trimmed = typedWish.trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_GARDEN_WISH;
}

/**
 * Smooth mathematical height field for the rolling night-garden hills.
 * Shared by terrain vertices, grass blades, and flower bases so everything stays grounded flush.
 */
export function gardenGroundHeight(x: number, z: number): number {
  const gentleRoll = Math.sin(x * 0.28) * 0.42 + Math.cos(z * 0.34) * 0.36;
  const ridge = Math.sin((x + z) * 0.16) * 0.28;
  // Slightly rise in the back (-Z) so distant flowers and hills frame cleanly above foreground
  const backLift = Math.max(0, -z) * 0.14;
  return gentleRoll + ridge + backLift - 0.65;
}

export interface GardenFlowerPlacement {
  index: number;
  x: number;
  y: number;
  z: number;
  stemHeight: number;
  petalColorHex: number;
  glowColorHex: number;
}

const FLOWER_PALETTES: Array<{ petal: number; glow: number }> = [
  { petal: 0xf4c97a, glow: 0xffe49e }, // soft gold
  { petal: 0xc9b3ff, glow: 0xdfd1ff }, // lavender
  { petal: 0xffb3c6, glow: 0xffd1de }, // warm rose-peach
  { petal: 0x9be7ff, glow: 0xc7f2ff }, // starlight sky
  { petal: 0xa8f0c6, glow: 0xd0fae0 }, // moonlit mint
  { petal: 0xffc896, glow: 0xffe0c2 }, // apricot amber
  { petal: 0xe0b3ff, glow: 0xf0d6ff }, // orchid lilac
];

/**
 * Computes well-spaced, grounded 3D positions for 7 blooming flowers (or N reasons)
 * across the rolling hills, keeping every flower clearly visible and tappable on phones & desktop.
 */
export function getGardenFlowerPositions(
  count: number,
  isPortrait: boolean
): GardenFlowerPlacement[] {
  const spreadX = isPortrait ? 0.54 : 1.0;

  // Curated organic two-row meadow arc (front 3 + back 4) for zero overlap on narrow phones
  const presets: Array<{ x: number; z: number; h: number }> = [
    { x: -2.4, z: 1.45, h: 1.15 },
    { x: 0.0, z: 1.95, h: 1.24 },
    { x: 2.35, z: 1.4, h: 1.12 },
    { x: -3.2, z: -0.95, h: 1.32 },
    { x: -1.1, z: -1.55, h: 1.42 },
    { x: 1.15, z: -1.45, h: 1.38 },
    { x: 3.15, z: -0.85, h: 1.28 },
  ];

  const results: GardenFlowerPlacement[] = [];
  for (let i = 0; i < count; i++) {
    const preset =
      i < presets.length
        ? presets[i]
        : {
            x: ((i % 4) - 1.5) * 2.1,
            z: -2.4 - Math.floor(i / 4) * 1.4,
            h: 1.25,
          };

    const x = preset.x * spreadX;
    const z = preset.z;
    const y = gardenGroundHeight(x, z);
    const colors = FLOWER_PALETTES[i % FLOWER_PALETTES.length];

    results.push({
      index: i,
      x,
      y,
      z,
      stemHeight: preset.h,
      petalColorHex: colors.petal,
      glowColorHex: colors.glow,
    });
  }

  return results;
}

/**
 * Tracks taps on the moon easter egg (unlocks on the 5th tap).
 */
export function advanceMoonTapCount(
  currentTaps: number,
  requiredTaps = 5
): { nextCount: number; unlocked: boolean } {
  const nextCount = Math.max(0, Math.floor(currentTaps)) + 1;
  return {
    nextCount,
    unlocked: nextCount >= requiredTaps,
  };
}

/**
 * Determines when to reveal the "One last thing" button:
 * after at least 4 distinct flowers have been opened OR 25 seconds have elapsed.
 */
export function shouldRevealFinalButton(
  openedFlowerCount: number,
  elapsedSeconds: number
): boolean {
  return openedFlowerCount >= 4 || elapsedSeconds >= 25;
}
