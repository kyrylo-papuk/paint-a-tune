// Квартира в числах. Всё это собирает tools/home_build.py (и tools/chibi_build.py — мелочи); здесь только типы
// и переводы «клетка ↔ точка картинки».
import type { Who } from '@/core/session';
import rawBits from './bits.json';
import raw from './home.json';
import type { Cell } from './path';

/** Куда смотрит человечек — это же номер строки на его листе кадров. */
export type Dir = 0 | 1 | 2 | 3;
export const DOWN: Dir = 0, UP: Dir = 1, LEFT: Dir = 2, RIGHT: Dir = 3;

export type Rect = [number, number, number, number];

export interface HomeData {
  width: number;
  height: number;
  tile: number;
  origin: [number, number];
  cols: number;
  rows: number;
  /** цвет темноты за стенами */
  void: string;
  /** «.» — можно ходить, «#» — мебель или стена */
  grid: string[];
  /** вещи, за которые можно зайти: рисуются поверх человечка, если он стоит выше их низа (base) */
  over: { key: string; frame: Rect; x: number; y: number; base: number }[];
  glows: { x: number; y: number; r: number; tint: string; flicker: number; kind: string }[];
  /** свет по квартире, сеткой с шагом step: им подкрашиваются человечки и кот */
  light: { step: number; cols: number; rows: number; rgb: number[] };
  bed: { rect: Rect; slots: Record<Who, [number, number]>; from: Record<Who, [number, number]> };
  desk: { rect: Rect; stand: [number, number] };
  fire: { frames: Rect[]; x: number; y: number; rect: Rect; stand: [number, number] };
  cat: { x: number; y: number; cell: [number, number]; from: [number, number] };
  spawn: Record<Who, [number, number]>;
  wander: [number, number][];
}

export const home = raw as unknown as HomeData;
export const bits = rawBits as unknown as Record<string, Rect>;

export const T = home.tile;
const [OX, OY] = home.origin;

/** Где стоят ноги человечка, когда он в клетке: середина клетки по ширине, чуть выше её низа. */
export const feet = (cell: Cell): [number, number] => [OX + cell[0] * T + T / 2, OY + cell[1] * T + T - 2];
export const cellOf = (x: number, y: number): Cell => [Math.floor((x - OX) / T), Math.floor((y - OY) / T)];
/** Точка картинки в долях клетки — так её понимает поиск ближайшей свободной клетки. */
export const inCells = (x: number, y: number): [number, number] => [(x - OX) / T, (y - OY) / T];

export const inRect = (r: Rect, x: number, y: number, slack = 0): boolean =>
  x >= r[0] - slack && x <= r[0] + r[2] + slack && y >= r[1] - slack && y <= r[1] + r[3] + slack;

/** Свет в точке квартиры — цвет, на который умножается картинка человечка: у камина он тёплый, в тёмном углу синеватый. */
export function lightAt(x: number, y: number): number {
  const { step, cols, rows, rgb } = home.light;
  // между узлами сетки свет меняется плавно, иначе человечек «мигал» бы на каждом шаге
  const gx = Math.min(cols - 1, Math.max(0, x / step - 0.5)), gy = Math.min(rows - 1, Math.max(0, y / step - 0.5));
  const x0 = Math.floor(gx), y0 = Math.floor(gy), x1 = Math.min(cols - 1, x0 + 1), y1 = Math.min(rows - 1, y0 + 1);
  const fx = gx - x0, fy = gy - y0;
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const at = (cx: number, cy: number): number => (rgb[cy * cols + cx] >> shift) & 255;
    const top = at(x0, y0) + (at(x1, y0) - at(x0, y0)) * fx, bottom = at(x0, y1) + (at(x1, y1) - at(x0, y1)) * fx;
    out |= Math.round(top + (bottom - top) * fy) << shift;
  }
  return out;
}
