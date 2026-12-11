// Поиск пути по клеткам квартиры: человечек обходит мебель и стены, а не идёт сквозь них.
// Модуль ничего не знает про Phaser — только клетки, поэтому его легко проверить отдельно.

export type Cell = readonly [number, number];

export interface Grid {
  w: number;
  h: number;
  /** 1 — по клетке можно ходить */
  free: Uint8Array;
}

export const makeGrid = (rows: readonly string[], open = '.'): Grid => {
  const h = rows.length, w = rows[0]?.length ?? 0, free = new Uint8Array(w * h);
  rows.forEach((row, y) => { for (let x = 0; x < w; x++) free[y * w + x] = row[x] === open ? 1 : 0; });
  return { w, h, free };
};

export const isFree = (g: Grid, x: number, y: number): boolean => x >= 0 && y >= 0 && x < g.w && y < g.h && g.free[y * g.w + x] === 1;

// восемь направлений; по диагонали — только если обе соседние клетки свободны, иначе человечек срезал бы угол шкафа
const STEPS: readonly (readonly [number, number, number])[] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];
const canStep = (g: Grid, x: number, y: number, dx: number, dy: number): boolean =>
  isFree(g, x + dx, y + dy) && (dx === 0 || dy === 0 || (isFree(g, x + dx, y) && isFree(g, x, y + dy)));

/** Путь от клетки до клетки (A*): клетки по порядку, без начальной. null — дойти нельзя; пустой список — уже на месте. */
export function findPath(g: Grid, from: Cell, to: Cell): Cell[] | null {
  if (!isFree(g, to[0], to[1]) || !isFree(g, from[0], from[1])) return null;
  const n = g.w * g.h, start = from[1] * g.w + from[0], goal = to[1] * g.w + to[0];
  if (start === goal) return [];
  const cost = new Float32Array(n).fill(Infinity), score = new Float32Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n), open: number[] = [start];
  const guess = (i: number): number => {   // расстояние «по королю»: прямые шаги плюс диагональные
    const dx = Math.abs(i % g.w - to[0]), dy = Math.abs(Math.floor(i / g.w) - to[1]);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  cost[start] = 0;
  score[start] = guess(start);
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (score[open[i]] < score[open[best]]) best = i;
    const cur = open[best];
    open[best] = open[open.length - 1];
    open.pop();
    if (cur === goal) break;
    if (done[cur]) continue;
    done[cur] = 1;
    const x = cur % g.w, y = Math.floor(cur / g.w);
    for (const [dx, dy, len] of STEPS) {
      if (!canStep(g, x, y, dx, dy)) continue;
      const next = (y + dy) * g.w + x + dx, c = cost[cur] + len;
      if (c >= cost[next] - 1e-6) continue;
      cost[next] = c;
      score[next] = c + guess(next);
      prev[next] = cur;
      open.push(next);
    }
  }
  if (prev[goal] < 0) return null;
  const path: Cell[] = [];
  for (let i = goal; i !== start; i = prev[i]) path.push([i % g.w, Math.floor(i / g.w)]);
  return path.reverse();
}

/** Все клетки, до которых можно дойти из данной (1 — можно). */
export function reachFrom(g: Grid, from: Cell): Uint8Array {
  const seen = new Uint8Array(g.w * g.h);
  if (!isFree(g, from[0], from[1])) return seen;
  const queue: number[] = [from[1] * g.w + from[0]];
  seen[queue[0]] = 1;
  for (let head = 0; head < queue.length; head++) {
    const x = queue[head] % g.w, y = Math.floor(queue[head] / g.w);
    for (const [dx, dy] of STEPS) {
      const i = (y + dy) * g.w + x + dx;
      if (!canStep(g, x, y, dx, dy) || seen[i]) continue;
      seen[i] = 1;
      queue.push(i);
    }
  }
  return seen;
}

/** Ближайшая к точке (в долях клетки) клетка, куда можно дойти: нажали на шкаф — идём к шкафу. reach — куда вообще можно попасть. */
export function nearestFree(g: Grid, px: number, py: number, reach: Uint8Array, maxDist = 3.5): Cell | null {
  let best: Cell | null = null, bestD = maxDist * maxDist;
  const x0 = Math.floor(px - maxDist), x1 = Math.ceil(px + maxDist), y0 = Math.floor(py - maxDist), y1 = Math.ceil(py + maxDist);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!isFree(g, x, y) || !reach[y * g.w + x]) continue;
      const d = (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2;
      if (d < bestD) { bestD = d; best = [x, y]; }
    }
  }
  return best;
}
