# Общий конструктор мест, где мы ходим человечками: загородный домик (tools/home_build.py) и городская квартира
# (tools/city_build.py) собираются одинаково — комнаты в ряд, мебель по клеткам, свет ламп, места «на двоих».
# Что получается для места <имя>:
#   src/assets/home/<имя>.png       — всё место уже со светом (одна картинка)
#   src/assets/home/<имя>-over.png  — вещи, за которые можно зайти, и кадры того, что движется (огонь, вода, экран)
#   src/game/home/places/<имя>.json — сетка «где можно ходить», места на двоих, свет для подкраски человечков
import json
import math
import os
import random

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKS = os.path.join(ROOT, 'art', 'packs')
OUT_ART = os.path.join(ROOT, 'src', 'assets', 'home')
OUT_DATA = os.path.join(ROOT, 'src', 'game', 'home', 'places')

T = 16                       # клетка
INK = (0x20, 0x17, 0x29)     # самый тёмный цвет: контуры и темнота за стенами
DOWN, UP, LEFT, RIGHT = 0, 1, 2, 3   # куда смотрит человечек — как в src/game/home/data.ts


def rgb(text):
    return tuple(int(text[i:i + 2], 16) for i in (1, 3, 5))


def cut(sheet, x, y, w, h, trim=True):
    """Вещь с листа; пустые поля обрезаются."""
    part = sheet.crop((x, y, x + w, y + h))
    return part.crop(part.getbbox()) if trim and part.getbbox() else part


def recolor(img, table):
    """Замена цветов по таблице {(r, g, b): (r, g, b)}; прозрачность сохраняется."""
    out = img.copy()
    px = out.load()
    for y in range(out.size[1]):
        for x in range(out.size[0]):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in table:
                px[x, y] = (*table[(r, g, b)], a)
    return out


def pixels(art, colors):
    """Картинка из строк: буква — цвет из таблицы, точка — пусто, s — мягкая тень под вещью."""
    img = Image.new('RGBA', (len(art[0]), len(art)), (0, 0, 0, 0))
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            if ch == 's':
                img.putpixel((x, y), (*INK, 81))
            elif ch != '.':
                img.putpixel((x, y), (*colors[ch], 255))
    return img


class Place:
    """Одно место: рисунок, сетка клеток, свет и всё, что с ним можно делать."""

    def __init__(self, name, cols, rows, face=48, void=INK, ambient=(0.53, 0.54, 0.76), seed=7):
        self.name, self.cols, self.rows, self.face, self.void = name, cols, rows, face, void
        self.ox, self.oy = 16, 24 + face                      # где на картинке начинается пол
        self.w, self.h = self.ox + cols * T + 16, self.oy + rows * T + 16
        self.wall_y = self.oy - face
        self.ambient = np.array(ambient)
        self.rnd = random.Random(seed)
        self.base = Image.new('RGBA', (self.w, self.h), (*void, 255))
        self.room = np.zeros((self.h, self.w), bool)          # где комната (пол и стена), а где темнота за стенами
        self.solid = [[True] * cols for _ in range(rows)]     # вне комнат ходить негде
        self.overlays, self.lights, self.glows, self.shining, self.anims, self.spots = [], [], [], [], [], []
        self.dist = None
        self.extra = {}

    # ---------- комнаты ----------
    def cell(self, col, row):
        return self.ox + col * T, self.oy + row * T

    def feet(self, col, row):
        """Где стоят ноги человечка в клетке — так же считает игра."""
        return self.ox + col * T + T // 2, self.oy + row * T + T - 2

    def block(self, col, row, w=1, h=1, solid=True):
        for y in range(row, row + h):
            for x in range(col, col + w):
                if 0 <= x < self.cols and 0 <= y < self.rows:
                    self.solid[y][x] = solid

    def add_room(self, cols, floor, wall):
        """Комната во всю глубину места. floor(col, row) -> плитка 16×16; wall — картинка «лица» дальней стены шириной в комнату."""
        x0, x1 = self.ox + cols.start * T, self.ox + cols.stop * T
        self.base.paste(wall, (x0, self.wall_y))
        for col in cols:
            for row in range(self.rows):
                self.base.paste(floor(col, row), self.cell(col, row))
                self.solid[row][col] = False
        self.room[self.wall_y:self.oy + self.rows * T, x0:x1] = True

    def door(self, col, rows, floor):
        """Проём в перегородке между комнатами: пол идёт насквозь."""
        for row in rows:
            self.solid[row][col] = False
            self.base.paste(floor(col, row), self.cell(col, row))
            x, y = self.cell(col, row)
            self.room[y:y + T, x:x + T] = True

    def frame(self, colors):
        """Рамка вокруг комнат: линии на заданном расстоянии от них, {расстояние: цвет}."""
        H, W, room = self.h, self.w, self.room
        dist = np.full((H, W), 99, int)
        for d in range(1, max(colors) + 1):
            grown = np.zeros_like(room)
            for dy in range(-d, d + 1):
                for dx in range(-d, d + 1):
                    ys, xs = slice(max(0, dy), H + min(0, dy)), slice(max(0, dx), W + min(0, dx))
                    yt, xt = slice(max(0, -dy), H + min(0, -dy)), slice(max(0, -dx), W + min(0, -dx))
                    grown[yt, xt] |= room[ys, xs]
            dist[(dist == 99) & grown & ~room] = d
        for d, color in colors.items():
            ys, xs = np.nonzero(dist == d)
            for y, x in zip(ys, xs):
                self.base.putpixel((int(x), int(y)), (*rgb(color), 255))
        self.dist = dist

    # ---------- вещи ----------
    def put(self, img, col, row, w=1, h=1, dx=0, dy=0, walk=False, over=False, key=None, base=None):
        """Поставить вещь: её низ — на нижнем краю занятых клеток. over — за неё можно зайти, она рисуется поверх человечков,
        пока те стоят выше её низа (base — сдвиг этой границы в точках)."""
        x = self.ox + col * T + (w * T - img.size[0]) // 2 + dx
        y = self.oy + (row + h) * T - img.size[1] + dy
        self.base.alpha_composite(img, (x, y))
        if not walk:
            self.block(col, row, w, h)
        if over:
            self.over(key or f'thing-{col}-{row}', img, x, y, self.oy + (row + h) * T - 2 + (base or 0))
        return x, y

    def over(self, key, img, x, y, base):
        """Картинка поверх человечков: рисуется над теми, чьи ноги выше base."""
        assert all(o['key'] != key for o in self.overlays), f'два предмета с одним именем: {key}'
        self.overlays.append({'key': key, 'img': img, 'x': x, 'y': y, 'base': base})

    def hang(self, img, x, y, shine=False):
        """Повесить на стену или поставить на мебель: x, y — левый верхний угол. shine — светится само, тень на него не ложится."""
        self.base.alpha_composite(img, (x, y))
        if shine:
            self.shining.append((img, x, y))

    def light(self, x, y, color, power, radius, flicker=0.0, kind='lamp', glow=True):
        self.lights.append({'x': x, 'y': y, 'color': color, 'power': power, 'radius': radius})
        if glow:
            tint = '#%02x%02x%02x' % tuple(int(min(1, c) * 255) for c in color)
            self.glows.append({'x': x, 'y': y, 'r': radius, 'tint': tint, 'flicker': flicker, 'kind': kind})

    def anim(self, key, x, y, frames, ms, depth, when=None, lit=False):
        """То, что движется: кадры сменяются каждые ms. when — только пока кто-то занят этим делом (имя места на двоих).
        lit — кадры освещаются, как их место; иначе светятся сами (огонь, экран)."""
        self.anims.append({'key': key, 'x': x, 'y': y, 'frames': frames, 'ms': ms, 'depth': depth, 'when': when, 'lit': lit})

    def spot(self, key, kind, rect, seats, **more):
        """Место, где можно побыть (и побыть вдвоём): кровать, диван, стол. seats — где оказывается каждый:
        {'a': {'from': клетка, откуда садятся, 'x', 'y': ноги на картинке, 'dir': куда смотрит, 'z': поправка «кто поверх кого»}, 'b': …}."""
        for who in ('a', 'b'):
            c, r = seats[who]['from']
            assert not self.solid[r][c], f'{key}: клетка, откуда садится {who}, занята: {c}, {r}'
        self.spots.append({'key': key, 'kind': kind, 'rect': list(rect), 'seats': seats, **more})

    # ---------- сборка ----------
    def finish(self, spawn, wander, debug=None, out=None, **extra):
        """out — папка для черновика: тогда картинки и данные пишутся туда, а не в сам сайт."""
        W, H = self.w, self.h
        art_dir, data_dir = out or OUT_ART, out or OUT_DATA
        assert self.dist is not None, 'сначала frame(): рамка вокруг комнат'
        yy, xx = np.mgrid[0:H, 0:W].astype(float)
        lum = np.ones((H, W, 3)) * self.ambient
        for l in self.lights:
            d = np.hypot(xx - l['x'], (yy - l['y']) * 1.15) / l['radius']
            fall = np.clip(1 - d * d, 0, 1) ** 2
            lum += fall[..., None] * np.array(l['color']) * l['power']
        lum = np.clip(lum, 0, 1.28)

        def lit(img, x0, y0):
            """Картинка, освещённая так, как освещено её место."""
            arr = np.asarray(img).astype(float)
            part = lum[y0:y0 + img.size[1], x0:x0 + img.size[0]]
            arr[..., :3] = np.clip(arr[..., :3] * part, 0, 255)
            return Image.fromarray(arr.astype(np.uint8))

        shade = np.asarray(self.base).astype(float)
        inside = (self.room | (self.dist <= 3))[..., None]
        shade[..., :3] = np.where(inside, np.clip(shade[..., :3] * lum, 0, 255), shade[..., :3])
        home = Image.fromarray(shade.astype(np.uint8))
        for img, x, y in self.shining:          # то, что светится само, рисуется уже после света
            home.alpha_composite(img, (x, y))
        os.makedirs(art_dir, exist_ok=True)
        home.convert('RGB').save(os.path.join(art_dir, f'{self.name}.png'), optimize=True)

        # вещи поверх человечков и кадры движения: один лист, картинки друг под другом
        parts = []
        for o in self.overlays:
            img = lit(o['img'], o['x'], o['y'])
            for glow, gx, gy in self.shining:   # светящееся остаётся светящимся и на «верхней» копии вещи
                if gx >= o['x'] and gy >= o['y'] and gx + glow.size[0] <= o['x'] + img.size[0] and gy + glow.size[1] <= o['y'] + img.size[1]:
                    img.alpha_composite(glow, (gx - o['x'], gy - o['y']))
            parts.append(img)
        over_n = len(parts)
        for a in self.anims:
            parts += [lit(f, a['x'], a['y']) if a['lit'] else f for f in a['frames']]
        atlas = Image.new('RGBA', (max(p.size[0] for p in parts), sum(p.size[1] + 1 for p in parts)), (0, 0, 0, 0))
        rects, y = [], 0
        for p in parts:
            atlas.paste(p, (0, y))
            rects.append([0, y, p.size[0], p.size[1]])
            y += p.size[1] + 1
        atlas.save(os.path.join(art_dir, f'{self.name}-over.png'), optimize=True)
        over_json = [{'key': o['key'], 'frame': rects[i], 'x': o['x'], 'y': o['y'], 'base': o['base']} for i, o in enumerate(self.overlays)]
        anim_json, at = [], over_n
        for a in self.anims:
            item = {'key': a['key'], 'x': a['x'], 'y': a['y'], 'ms': a['ms'], 'depth': a['depth'], 'frames': rects[at:at + len(a['frames'])]}
            if a['when']:
                item['when'] = a['when']
            anim_json.append(item)
            at += len(a['frames'])

        grid = [''.join('#' if self.solid[r][c] else '.' for c in range(self.cols)) for r in range(self.rows)]
        for c, r in list(wander) + list(spawn.values()):
            assert not self.solid[r][c], f'место занято мебелью: {c}, {r}'
        step = 8
        tint = [[int(min(255, v * 255)) for v in lum[min(H - 1, y + step // 2), min(W - 1, x + step // 2)]] for y in range(0, H, step) for x in range(0, W, step)]
        data = {
            'id': self.name, 'width': W, 'height': H, 'tile': T, 'origin': [self.ox, self.oy], 'cols': self.cols, 'rows': self.rows,
            'void': '#%02x%02x%02x' % self.void,
            'grid': grid,
            'over': over_json,
            'anims': anim_json,
            'glows': self.glows,
            'light': {'step': step, 'cols': math.ceil(W / step), 'rows': math.ceil(H / step), 'rgb': [(r << 16) | (g << 8) | b for r, g, b in tint]},
            'spots': self.spots,
            'spawn': spawn,
            'wander': [list(c) for c in wander],
            **extra,
        }
        os.makedirs(data_dir, exist_ok=True)
        with open(os.path.join(data_dir, f'{self.name}.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(data, f, separators=(',', ':'), ensure_ascii=False)
            f.write('\n')
        print(self.name, home.size, 'overlays', len(self.overlays), 'anims', len(self.anims), 'lights', len(self.lights), 'spots', [s['key'] for s in self.spots])
        print('\n'.join(grid))
        if debug:
            os.makedirs(debug, exist_ok=True)
            k = 3
            self.base.convert('RGB').resize((W * k, H * k), Image.NEAREST).save(os.path.join(debug, f'{self.name}_unlit.png'))
            view = home.copy()
            for o, r in zip(self.overlays, rects):   # как выглядит целиком: с вещами, которые рисуются поверх
                view.alpha_composite(atlas.crop((r[0], r[1], r[0] + r[2], r[1] + r[3])), (o['x'], o['y']))
            view.convert('RGB').resize((W * k, H * k), Image.NEAREST).save(os.path.join(debug, f'{self.name}_lit.png'))
            marks = view.convert('RGB').resize((W * k, H * k), Image.NEAREST)
            from PIL import ImageDraw
            d = ImageDraw.Draw(marks)
            for r in range(self.rows):
                for c in range(self.cols):
                    x, y = self.cell(c, r)
                    if self.solid[r][c]:
                        d.rectangle([x * k + 2, y * k + 2, (x + T) * k - 3, (y + T) * k - 3], outline=(255, 60, 60))
                    if r == 0 or c == 0:
                        d.text((x * k + 3, y * k + 3), str(c if r == 0 else r), fill=(255, 255, 0))
            for s in self.spots:
                x, y, w, h = s['rect']
                d.rectangle([x * k, y * k, (x + w) * k, (y + h) * k], outline=(80, 255, 120))
                for who, seat in s['seats'].items():
                    d.ellipse([seat['x'] * k - 4, seat['y'] * k - 4, seat['x'] * k + 4, seat['y'] * k + 4], outline=(255, 255, 255), fill=(90, 160, 255) if who == 'a' else (255, 120, 190))
            marks.save(os.path.join(debug, f'{self.name}_grid.png'))
        return home
