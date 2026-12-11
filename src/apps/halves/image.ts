// Картинки: открыть фото с телефона, вырезать из него половинку 3:4 и склеить две половинки в одну.

/** Размер половинки. Две такие встают рядом в картинку 1440×960. */
export const HALF_W = 720, HALF_H = 960;
/** Длиннее этого по большей стороне фото не держим: на половинке 720×960 разницы не видно, а телефон начинает тормозить. */
const MAX_SIDE = 2000;

export type Turn = 0 | 90 | 180 | 270;
/** Как фото лежит в рамке. Всё — в координатах половинки 720×960: так рамка на экране и готовая картинка считаются одной формулой. */
export interface Crop {
  /** поворот по часовой стрелке */
  turn: Turn;
  /** отражено слева направо (после поворота, то есть так, как видно на экране) */
  flip: boolean;
  /** сколько пикселей половинки приходится на пиксель фото */
  scale: number;
  /** где в рамке центр фото */
  cx: number;
  cy: number;
}
interface Size { width: number; height: number }

/** Картинка из адреса (data: или blob:), когда она готова к рисованию. */
export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error('image did not load'));
    img.src = url;
  });
}

/** Фото из файла → холст не больше MAX_SIDE по длинной стороне, уже повёрнутый так, как снимали. */
export async function loadPhoto(file: Blob): Promise<HTMLCanvasElement> {
  let source: ImageBitmap | HTMLImageElement;
  try {
    // телефон пишет снимок «боком» и помечает в EXIF, как его повернуть; from-image просит учесть пометку
    source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // старые браузеры этой настройки не знают (а HEIC не знает и новый Chrome); <img> поворачивает по EXIF сам
    const url = URL.createObjectURL(file);
    try { source = await loadImage(url); } finally { URL.revokeObjectURL(url); }
  }
  try {
    const width = 'naturalWidth' in source ? source.naturalWidth : source.width;
    const height = 'naturalHeight' in source ? source.naturalHeight : source.height;
    if (!width || !height) throw new Error('empty image');
    const k = Math.min(1, MAX_SIDE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * k));
    canvas.height = Math.max(1, Math.round(height * k));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    if ('close' in source) source.close();
  }
}

/** Холст больше не нужен: Safari держит память холстов до сборки мусора и быстро упирается в свой потолок, поэтому отпускаем сами. */
export function freeCanvas(canvas: HTMLCanvasElement | null): void {
  if (canvas) canvas.width = canvas.height = 0;
}

// повороты на четверть оборота — точными числами: с синусами по краю рамки набегала бы дробная полоска
const TURNS: Record<Turn, readonly [number, number, number, number]> = {
  0: [1, 0, 0, 1], 90: [0, 1, -1, 0], 180: [-1, 0, 0, -1], 270: [0, -1, 1, 0],
};

/** Размер фото после поворота. */
export const turned = (photo: Size, turn: Turn): [width: number, height: number] =>
  turn % 180 ? [photo.height, photo.width] : [photo.width, photo.height];

/** Наименьший масштаб, при котором фото закрывает рамку целиком — с запасом в полпикселя с каждой стороны, чтобы на стыке половинок не просвечивал фон. */
export function coverScale(photo: Size, turn: Turn): number {
  const [width, height] = turned(photo, turn);
  return Math.max((HALF_W + 1) / width, (HALF_H + 1) / height);
}

/** Возвращает фото в рамку: масштаб в допустимых пределах, пустых полей нет. */
export function clampCrop(crop: Crop, photo: Size, maxZoom: number): void {
  const base = coverScale(photo, crop.turn), [width, height] = turned(photo, crop.turn);
  crop.scale = Math.min(Math.max(crop.scale, base), base * maxZoom);
  const reachX = width * crop.scale / 2 - .5, reachY = height * crop.scale / 2 - .5;
  crop.cx = Math.min(Math.max(crop.cx, HALF_W - reachX), reachX);
  crop.cy = Math.min(Math.max(crop.cy, HALF_H - reachY), reachY);
}

/** Рисует фото на весь холст так, как оно лежит в рамке. Холст может быть любого размера — рамка на экране и готовая половинка рисуются одинаково. */
export function drawCrop(ctx: CanvasRenderingContext2D, photo: HTMLCanvasElement, crop: Crop): void {
  const { width, height } = ctx.canvas, [a, b, c, d] = TURNS[crop.turn];
  const sx = crop.flip ? -crop.scale : crop.scale, sy = crop.scale;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff'; // под прозрачными местами (PNG) — белое, как будет в JPEG
  ctx.fillRect(0, 0, width, height);
  ctx.setTransform(width / HALF_W, 0, 0, height / HALF_H, 0, 0);
  ctx.transform(sx * a, sy * b, sx * c, sy * d, crop.cx, crop.cy); // поворот → зеркало и масштаб → на место
  ctx.drawImage(photo, -photo.width / 2, -photo.height / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Готовая половинка: JPEG 720×960 в виде data URL. */
export function renderHalf(photo: HTMLCanvasElement, crop: Crop): string {
  const canvas = document.createElement('canvas');
  canvas.width = HALF_W;
  canvas.height = HALF_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  ctx.imageSmoothingQuality = 'high';
  drawCrop(ctx, photo, crop);
  const url = canvas.toDataURL('image/jpeg', .85);
  freeCanvas(canvas);
  if (!url.startsWith('data:image/jpeg')) throw new Error('jpeg encoding failed');
  return url;
}

/** Две половинки рядом на холсте 1440×960: левая — его, правая — её. */
export function joinHalves(left: HTMLImageElement, right: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = HALF_W * 2;
  canvas.height = HALF_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  [left, right].forEach((img, i) => {
    // половинки и так 720×960; если в базе окажется другая — берём из неё середину нужных пропорций
    const k = Math.min(img.naturalWidth / HALF_W, img.naturalHeight / HALF_H), w = HALF_W * k, h = HALF_H * k;
    ctx.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, i * HALF_W, 0, HALF_W, HALF_H);
  });
  return canvas;
}

export const toJpeg = (canvas: HTMLCanvasElement, quality: number): Promise<Blob> =>
  new Promise((ok, fail) => canvas.toBlob(blob => (blob ? ok(blob) : fail(new Error('jpeg encoding failed'))), 'image/jpeg', quality));

/** Картинки из базы показываем, только если это действительно картинка, записанная нами, а не чужой адрес. */
export const isPicture = (url: string | null): url is string => !!url && url.startsWith('data:image/');
