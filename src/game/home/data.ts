// Места, где мы ходим человечками, — в числах: загородный домик и городская квартира. Всё это собирают tools/home_build.py,
// tools/city_build.py (и tools/chibi_build.py — мелочи); здесь только типы и переводы «клетка ↔ точка картинки».
import type { Who } from '@/core/session';
import rawBits from './bits.json';
import type { Cell } from './path';
import rawCity from './places/city.json';
import rawVillage from './places/village.json';

/** Куда смотрит человечек — это же номер строки на его листе кадров. */
export type Dir = 0 | 1 | 2 | 3;
export const DOWN: Dir = 0, UP: Dir = 1, LEFT: Dir = 2, RIGHT: Dir = 3;

export type Rect = [number, number, number, number];

export type PlaceId = 'village' | 'city';
export const PLACE_IDS: readonly PlaceId[] = ['village', 'city'];

/**
 * Как ведут себя в месте «на двоих»:
 * lie — лежат под одеялом; couch — лежат на диване друг на друге; sit — сидят лицом к нам; work — сидят за столом, спиной к нам;
 * wash — стоят под душем; hug — стоят обнявшись; peek — выглядывает из-под стола, за которым сидит второй.
 */
export type SpotKind = 'lie' | 'couch' | 'sit' | 'work' | 'wash' | 'hug' | 'peek';

/** Где оказывается человечек, когда занял своё место. */
export interface Seat {
  /** клетка, с которой туда забираются (и куда встают обратно) */
  from: [number, number];
  /** ноги, в точках картинки */
  x: number;
  y: number;
  dir: Dir;
  /** на сколько точек «утоплен»: сидит на полу, ноги поджаты */
  sink?: number;
  /** лежит на боку: на сколько градусов повёрнут */
  turn?: number;
  /** сколько строк рисунка видно сверху (выглядывает из-под стола) */
  show?: number;
  /** поправка к «кто поверх кого» */
  z?: number;
}

export interface Spot {
  key: string;
  kind: SpotKind;
  /** куда нажимать */
  rect: Rect;
  /** у каждого своя зона нажатия — вместо общей rect */
  zone?: Record<Who, Rect>;
  /** сюда можно, только пока второй занят вот этим */
  needs?: string;
  seats: Record<Who, Seat>;
  /** что открыть на сайте, когда сел: компьютер на столе открывает рабочий стол */
  open?: string;
  /** здесь сидят в обнимку: вдвоём прижимаются и закрывают глаза (коврик у огня) */
  snug?: boolean;
}

export interface PlaceData {
  id: PlaceId;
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
  /** то, что движется: огонь, вода в душе, экран. when — только пока кто-то занят этим делом */
  anims: { key: string; x: number; y: number; ms: number; depth: number; frames: Rect[]; when?: string }[];
  glows: { x: number; y: number; r: number; tint: string; flicker: number; kind: string }[];
  /** свет по месту, сеткой с шагом step: им подкрашиваются человечки и кот */
  light: { step: number; cols: number; rows: number; rgb: number[] };
  /** по порядку: какое первым подходит под нажатие, то и выбирается */
  spots: Spot[];
  spawn: Record<Who, [number, number]>;
  wander: [number, number][];
  /** кот: где сидит сам, откуда его гладят и к кому на колени идёт (dy — на сколько ниже ног сидящего он устраивается) */
  cat?: { x: number; y: number; from: [number, number]; lap: { spot: string; dy: number } };
}

/** Одно место и переводы между его клетками и точками картинки. */
export class Place {
  readonly id: PlaceId;
  readonly T: number;
  private readonly ox: number;
  private readonly oy: number;
  private readonly byKey = new Map<string, Spot>();

  constructor(readonly d: PlaceData) {
    this.id = d.id;
    this.T = d.tile;
    [this.ox, this.oy] = d.origin;
    for (const spot of d.spots) this.byKey.set(spot.key, spot);
  }

  /** Где стоят ноги человечка, когда он в клетке: середина клетки по ширине, чуть выше её низа. */
  feet(cell: Cell): [number, number] { return [this.ox + cell[0] * this.T + this.T / 2, this.oy + cell[1] * this.T + this.T - 2]; }
  cellOf(x: number, y: number): Cell { return [Math.floor((x - this.ox) / this.T), Math.floor((y - this.oy) / this.T)]; }
  /** Точка картинки в долях клетки — так её понимает поиск ближайшей свободной клетки. */
  inCells(x: number, y: number): [number, number] { return [(x - this.ox) / this.T, (y - this.oy) / this.T]; }
  /** Место «на двоих» по имени занятия; у «стоит» (и у занятий из другого места) его нет. */
  spot(act: string): Spot | undefined { return this.byKey.get(act); }

  /** Свет в точке — цвет, на который умножается картинка человечка: у камина он тёплый, в тёмном углу синеватый. */
  lightAt(x: number, y: number): number {
    const { step, cols, rows, rgb } = this.d.light;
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
}

export const places: Record<PlaceId, Place> = {
  village: new Place(rawVillage as unknown as PlaceData),
  city: new Place(rawCity as unknown as PlaceData),
};
export const isPlaceId = (v: unknown): v is PlaceId => v === 'village' || v === 'city';
export const bits = rawBits as unknown as Record<string, Rect>;

export const inRect = (r: Rect, x: number, y: number, slack = 0): boolean =>
  x >= r[0] - slack && x <= r[0] + r[2] + slack && y >= r[1] - slack && y <= r[1] + r[3] + slack;
