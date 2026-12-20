import { hasSignature, MAX_FILE_BYTES } from './uploads.ts';

export const MAX_PHOTO_PIXELS = 16_000_000;
export const MAX_PHOTO_EDGE = 8192;
export type PhotoSize = { width: number; height: number };
export type Point = { x: number; y: number };
export type Mask = PhotoSize & Point;
export type MaskFields = Record<keyof Mask, string>;
export type PhotoIssue = 'format' | 'large' | 'dimensions' | 'unreadable';

export function usableDimensions({ width, height }: PhotoSize): boolean {
  return (
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width > 0 &&
    height > 0 &&
    width <= MAX_PHOTO_EDGE &&
    height <= MAX_PHOTO_EDGE &&
    width * height <= MAX_PHOTO_PIXELS
  );
}

// PNG starts with its signature and a 13-byte IHDR. The browser still has to
// decode the image. Reject animated files to avoid ambiguous frame selection.
function pngSize(view: DataView): PhotoSize | null {
  if (view.byteLength < 33 || view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) return null;
  const size = { width: view.getUint32(16), height: view.getUint32(20) };
  for (let offset = 33; offset + 12 <= view.byteLength;) {
    const length = view.getUint32(offset);
    const type = view.getUint32(offset + 4);
    if (offset + 12 + length > view.byteLength || type === 0x6163544c /* acTL */) return null;
    if (type === 0x49444154 /* IDAT */) return size;
    offset += 12 + length;
  }
  return null;
}

// Read the dimensions in a JPEG frame header, skipping metadata by its
// declared length. Never allocate a bitmap based on unverified dimensions.
function jpegSize(view: DataView): PhotoSize | null {
  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    if (view.getUint8(offset++) !== 0xff) return null;
    while (offset < view.byteLength && view.getUint8(offset) === 0xff) offset++;
    if (offset + 3 > view.byteLength) return null;
    const marker = view.getUint8(offset++);
    if (marker === 0xda || marker === 0xd9) return null;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > view.byteLength) return null;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      if (length < 8 || length !== 8 + 3 * view.getUint8(offset + 7)) return null;
      return { width: view.getUint16(offset + 5), height: view.getUint16(offset + 3) };
    }
    offset += length;
  }
  return null;
}

/** Parse dimensions before any browser decoder sees a potentially large reference. */
export async function inspectPhoto(file: File): Promise<PhotoSize | PhotoIssue> {
  if (file.type !== 'image/jpeg' && file.type !== 'image/png') return 'format';
  if (file.size > MAX_FILE_BYTES) return 'large';
  if (!file.size) return 'unreadable';
  try {
    const bytes = await file.arrayBuffer();
    if (!hasSignature(file.type, new Uint8Array(bytes))) return 'format';
    const view = new DataView(bytes);
    const size = file.type === 'image/png' ? pngSize(view) : jpegSize(view);
    if (!size) return 'unreadable';
    return usableDimensions(size) ? size : 'dimensions';
  } catch {
    return 'unreadable';
  }
}

export async function photoIssue(file: File): Promise<PhotoIssue | null> {
  const result = await inspectPhoto(file);
  return typeof result === 'string' ? result : null;
}

export function imagePoint(
  point: Point,
  bounds: PhotoSize & { left: number; top: number },
  image: PhotoSize,
): Point {
  return {
    x: Math.min(image.width, Math.max(0, ((point.x - bounds.left) * image.width) / bounds.width)),
    y: Math.min(image.height, Math.max(0, ((point.y - bounds.top) * image.height) / bounds.height)),
  };
}

/** Round outwards so a fractional edge never leaves a partially covered pixel. */
export function maskBetween(a: Point, b: Point): Mask | null {
  if (a.x === b.x || a.y === b.y || ![a.x, a.y, b.x, b.y].every(Number.isFinite)) return null;
  const x = Math.floor(Math.min(a.x, b.x));
  const y = Math.floor(Math.min(a.y, b.y));
  return { x, y, width: Math.ceil(Math.max(a.x, b.x)) - x, height: Math.ceil(Math.max(a.y, b.y)) - y };
}

export function maskFromPercent(fields: MaskFields, size: PhotoSize): Mask | null {
  if (!Object.values(fields).every((value) => /^\d{1,3}$/u.test(value))) return null;
  const x = Number(fields.x);
  const y = Number(fields.y);
  const width = Number(fields.width);
  const height = Number(fields.height);
  if (!width || !height || x + width > 100 || y + height > 100) return null;
  return maskBetween(
    { x: (x * size.width) / 100, y: (y * size.height) / 100 },
    { x: ((x + width) * size.width) / 100, y: ((y + height) * size.height) / 100 },
  );
}

/** The preview and exported PNG use the same flattened, full-size pixels. */
export function paintPhoto(canvas: HTMLCanvasElement, image: ImageBitmap, masks: readonly Mask[]) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx || canvas.width !== image.width || canvas.height !== image.height) {
    throw new Error('Cannot prepare image surface');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, image.width, image.height);
  ctx.drawImage(image, 0, 0);
  ctx.fillStyle = '#000000';
  for (const { x, y, width, height } of masks) ctx.fillRect(x, y, width, height);
}
