// Рисунок на сетке: размеры, цвета рядов, запись в короткую строку (так он лежит в базе и едет в ссылке) и встроенные примеры.
export const COLS = 32, ROWS = 16;

export type Grid = boolean[];

export const blank = (): Grid => new Array<boolean>(COLS * ROWS).fill(false);
export const rowColor = (r: number): string => `hsl(${270 - r * 18}, 70%, 62%)`; // сверху фиолетовый, снизу красный

// рисунок → короткая строка для ссылки (1 бит на плитку)
export function encode(g: Grid): string {
  let s = '';
  for (let i = 0; i < g.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) if (g[i + j]) b |= 1 << j;
    s += String.fromCharCode(b);
  }
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decode(code: string): Grid | null {
  try {
    const s = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    if (s.length !== COLS * ROWS / 8) return null;
    return blank().map((_, i) => (s.charCodeAt(i >> 3) >> (i & 7) & 1) === 1);
  } catch { return null; }
}

function fromArt(lines: string[]): Grid { // рисунок из строк, по центру сетки
  const g = blank();
  const ox = (COLS - lines[0].length) >> 1, oy = (ROWS - lines.length) >> 1;
  lines.forEach((line, r) => [...line].forEach((ch, c) => {
    if (ch === '#') g[(r + oy) * COLS + c + ox] = true;
  }));
  return g;
}

function fromLine(rowOf: (c: number) => number): Grid { // по одной ноте в каждой колонке
  const g = blank();
  for (let c = 0; c < COLS; c++) g[rowOf(c) * COLS + c] = true;
  return g;
}

/** Встроенные примеры. name — ключ словаря; у «UR CUTE» перевода нет, оно так и показывается. */
export const EXAMPLES: { name: string; code: string }[] = ([
  ['UR CUTE', fromArt([
    '....#.#.##.....',
    '....#.#.#.#....',
    '....#.#.##.....',
    '....#.#.#.#....',
    '....###.#.#....',
    '...............',
    '...............',
    '###.#.#.###.###',
    '#...#.#..#..#..',
    '#...#.#..#..##.',
    '#...#.#..#..#..',
    '###.###..#..###',
  ])],
  ['paintHeart', fromArt([
    '..###.....###..',
    '.#...#...#...#.',
    '#.....#.#.....#',
    '#......#......#',
    '#.............#',
    '.#...........#.',
    '..#.........#..',
    '...#.......#...',
    '....#.....#....',
    '.....#...#.....',
    '......#.#......',
    '.......#.......',
  ])],
  ['paintSmile', fromArt([
    '...#####...',
    '.##.....##.',
    '.#.......#.',
    '#..#...#..#',
    '#..#...#..#',
    '#.........#',
    '#.#.....#.#',
    '#..#####..#',
    '.#.......#.',
    '.##.....##.',
    '...#####...',
  ])],
  ['paintWave', fromLine(c => Math.round(7.5 - 6.5 * Math.sin(c / COLS * Math.PI * 4)))],
  ['paintStairs', fromLine(c => 15 - c % 16)],
] as [string, Grid][]).map(([name, g]) => ({ name, code: encode(g) }));
