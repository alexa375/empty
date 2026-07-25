import type { ImageCrop } from '../types';

type LegacyCrop = {
  zoom?: number;
  offsetXPercent?: number;
  offsetYPercent?: number;
};

/**
 * Normalizes any persisted crop into the current schema. Migrates the legacy
 * {zoom, offsetXPercent, offsetYPercent} format into the new {x, y, width, height}
 * one. Returns undefined when input is missing or unrecognizable.
 */
export function normalizeCrop(input: unknown): ImageCrop | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const c = input as ImageCrop & LegacyCrop;
  if (
    typeof c.x === 'number' &&
    typeof c.y === 'number' &&
    typeof c.width === 'number' &&
    typeof c.height === 'number'
  ) {
    return {
      x: c.x,
      y: c.y,
      width: c.width,
      height: c.height,
      ...(typeof c.naturalWidth === 'number' ? { naturalWidth: c.naturalWidth } : {}),
      ...(typeof c.naturalHeight === 'number' ? { naturalHeight: c.naturalHeight } : {}),
    };
  }
  if (typeof c.zoom === 'number' && c.zoom > 0) {
    const width = 100 / c.zoom;
    const height = 100 / c.zoom;
    const offX = c.offsetXPercent ?? 50;
    const offY = c.offsetYPercent ?? 50;
    return {
      x: offX * (1 - 1 / c.zoom),
      y: offY * (1 - 1 / c.zoom),
      width,
      height,
    };
  }
  return undefined;
}

/**
 * Returns the aspect ratio (width/height) of the cropped region in pixel space.
 * Uses naturalWidth/Height when present, otherwise falls back to 1 (square).
 */
export function cropAspectRatio(crop: ImageCrop | undefined): number {
  if (!crop) return 1;
  const { naturalWidth, naturalHeight, width, height } = crop;
  if (
    typeof naturalWidth !== 'number' ||
    typeof naturalHeight !== 'number' ||
    width <= 0 ||
    height <= 0
  ) {
    return 1;
  }
  return (naturalWidth * width) / (naturalHeight * height);
}

/**
 * Translates a crop spec into CSS background-size + background-position values
 * to display only the cropped region within a target box.
 */
export function cropToBackground(
  crop: ImageCrop | undefined,
): { backgroundSize: string; backgroundPosition: string } {
  if (!crop) {
    return { backgroundSize: 'cover', backgroundPosition: '50% 50%' };
  }
  const w = clamp(crop.width, 1, 100);
  const h = clamp(crop.height, 1, 100);
  const sizeX = 10000 / w;
  const sizeY = 10000 / h;
  const posX = w >= 100 ? 50 : (100 * crop.x) / (100 - w);
  const posY = h >= 100 ? 50 : (100 * crop.y) / (100 - h);
  return {
    backgroundSize: `${sizeX}% ${sizeY}%`,
    backgroundPosition: `${posX}% ${posY}%`,
  };
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}
