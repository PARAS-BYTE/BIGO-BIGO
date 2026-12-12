import { normalizeSampledPoints, type Point3D, type Point2D } from './chapterLogic';
export function sampleNameTo3DPoints(
  text: string,
  targetCount: number,
  maxWorldWidth: number,
  maxWorldHeight: number,
): Point3D[] {
  const cleanText = (text || 'Friend').trim() || 'Friend';
  const canvas = document.createElement('canvas');
  const width = 960;
  const height = 300;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Auto-fit font size for both short ("Alex") and longer names
  let fontSize = 188;
  ctx.font = `600 ${fontSize}px "Cormorant Garamond", serif`;
  const measured = ctx.measureText(cleanText).width;
  if (measured > width * 0.84) {
    fontSize = Math.max(68, Math.floor((fontSize * (width * 0.84)) / measured));
    ctx.font = `600 ${fontSize}px "Cormorant Garamond", serif`;
  }

  ctx.fillText(cleanText, width / 2, height / 2);

  const imageData = ctx.getImageData(0, 0, width, height).data;
  const rawPoints: Point2D[] = [];
  const step = 2;

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const alpha = imageData[(y * width + x) * 4 + 3];
      if (alpha > 110) {
        rawPoints.push({ x, y });
      }
    }
  }

  return normalizeSampledPoints(rawPoints, targetCount, maxWorldWidth, maxWorldHeight);
}
