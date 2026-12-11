# Собирает нашу квартиру «вид сверху» из готовых пиксельных наборов (art/packs/, оба — CC0):
#   комната и мебель — «Zelda-like tilesets and sprites» (ArMM1998), человечки, кот и облачка — «Ninja Adventure» (Pixel-Boy и AAA).
# Что получается:
#   src/assets/home/home.png       — вся квартира уже со светом ламп и камина (одна картинка)
#   src/assets/home/home-over.png  — вещи, за которые можно зайти (спинки стульев, одеяло): рисуются поверх человечков
#   src/game/home/home.json        — сетка «где можно ходить», места (кровать, компьютер…), свет для подкраски человечков
# Самих человечков, кота и облачка делает соседний tools/chibi_build.py.
# Запуск: python tools/home_build.py [папка для проверочных картинок]
import json
import math
import os
import random
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKS = os.path.join(ROOT, 'art', 'packs')
OUT_ART = os.path.join(ROOT, 'src', 'assets', 'home')
OUT_JSON = os.path.join(ROOT, 'src', 'game', 'home', 'home.json')
DEBUG = sys.argv[1] if len(sys.argv) > 1 else None

T = 16                      # клетка
COLS, ROWS = 24, 12         # пол: клетки, по которым ходят (и на которых стоит мебель)
FACE = 48                   # высота «лица» дальней стены: за высокий шкаф её должно хватать
OX, OY = 16, 24 + FACE      # где на картинке начинается пол
W, H = OX + COLS * T + 16, OY + ROWS * T + 16
VOID = (0x20, 0x17, 0x29)   # темнота за стенами — самый тёмный цвет набора
WALLS = (7, 16)             # столбцы-перегородки между комнатами
DOORS = range(5, 9)         # строки, где в перегородках проём

rnd = random.Random(7)
inner = Image.open(os.path.join(PACKS, 'armm1998-interior', 'Inner.png')).convert('RGBA')


def cut(x, y, w, h, sheet=inner):
    """Вещь с листа; пустые поля обрезаются."""
    part = sheet.crop((x, y, x + w, y + h))
    return part.crop(part.getbbox())


def recolor(img, table):
    """Замена цветов по таблице {(r, g, b): (r, g, b)}; прозрачность сохраняется."""
    px = img.load()
    for y in range(img.size[1]):
        for x in range(img.size[0]):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in table:
                px[x, y] = (*table[(r, g, b)], a)
    return img


def rgb(text):
    return tuple(int(text[i:i + 2], 16) for i in (1, 3, 5))


SPRITES = {
    'bed': (320, 16, 32, 47), 'table': (160, 16, 48, 50), 'table_cloth': (208, 16, 48, 50),
    'window': (147, 72, 26, 18), 'pic_stars': (226, 0, 28, 15), 'pic_land': (258, 0, 28, 15), 'pic_small': (145, 8, 14, 13),
    'pic_fall': (177, 69, 14, 19), 'pic_girl': (33, 169, 14, 13), 'pic_food': (49, 169, 14, 13), 'pic_map': (65, 169, 14, 13),
    'chair_front': (241, 71, 15, 33), 'chair_right': (257, 71, 15, 33), 'chair_back': (273, 77, 15, 27), 'chair_left': (289, 71, 15, 33),
    'rug': (1, 113, 46, 47), 'cupboard': (97, 146, 47, 46), 'sideboard': (161, 113, 47, 45), 'bench': (225, 144, 46, 16),
    'oven': (193, 160, 30, 47), 'shelves': (1, 194, 47, 46), 'bookshelf': (49, 192, 47, 32), 'wardrobe': (96, 195, 32, 56),
    'plant_tall': (128, 195, 15, 29), 'plant': (178, 177, 13, 15), 'pot': (162, 180, 13, 12), 'flower': (180, 161, 9, 13), 'flower_blue': (148, 194, 9, 12),
    'plates': (131, 130, 11, 12), 'teaset': (145, 133, 14, 9), 'dishes': (148, 147, 10, 11), 'book': (212, 149, 9, 7), 'bottles': (163, 100, 11, 11),
    'bottles2': (148, 167, 8, 8), 'cups': (164, 170, 9, 4), 'plate': (178, 101, 12, 9), 'sink': (194, 98, 12, 14), 'bowl': (226, 101, 12, 9),
    'candle_bowl': (148, 182, 10, 8), 'door': (65, 32, 14, 16),
    'floor_top': (0, 48, 16, 16), 'floor': (0, 64, 16, 16), 'floor_bot': (0, 80, 16, 16), 'checker': (0, 0, 16, 16), 'brick': (0, 16, 16, 16),
}
S = {name: cut(*rect) for name, rect in SPRITES.items()}
S['floor_top'], S['floor'], S['floor_bot'], S['checker'], S['brick'] = (inner.crop((x, y, x + 16, y + 16)) for x, y in ((0, 48), (0, 64), (0, 80), (0, 0), (0, 16)))

# ---------- то, чего в наборах нет: рисуем в тех же цветах ----------

def night_window():
    """Окно из набора, но за стеклом ночь: тёмно-синее небо, звёзды, отблеск луны."""
    win = S['window'].copy()
    px = win.load()
    glass = {(0xc7, 0xd1, 0xdb), (0xeb, 0xed, 0xef), (0xff, 0xff, 0xff), (0xe0, 0xca, 0xca), (0xc8, 0xb8, 0xb8), (0xd5, 0xd5, 0xd5), (0xa3, 0xaf, 0xbc)}
    for y in range(win.size[1]):
        for x in range(win.size[0]):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in glass:
                glare = (r, g, b) in {(0xff, 0xff, 0xff), (0xeb, 0xed, 0xef)}
                px[x, y] = (0x5f, 0x74, 0xc4, 255) if glare else (0x2a, 0x31, 0x6e, 255)
    return win


def laptop():
    """Ноутбук с сердечком на экране — как на большой картинке комнаты."""
    art = [
        '.kkkkkkkkkk.',
        '.kssssssssk.',
        '.ksspspsssk.',
        '.kssppppssk.',
        '.ksssppsssk.',
        '.kssssssssk.',
        '.kkkkkkkkkk.',
        'kggggggggggk',
        'kgdgdgdgdgdk',
        'kkkkkkkkkkkk',
    ]
    colors = {'k': rgb('#201729'), 's': rgb('#3a4a8c'), 'p': rgb('#ff8fb8'), 'g': rgb('#707888'), 'd': rgb('#505060')}
    img = Image.new('RGBA', (12, 10), (0, 0, 0, 0))
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            if ch != '.':
                img.putpixel((x, y), (*colors[ch], 255))
    return img


def lamp():
    """Настольная лампа с тёплым абажуром."""
    art = [
        '..kkkk..',
        '.kyyyyk.',
        'kyywwyyk',
        'kyyyyyyk',
        '.kkkkkk.',
        '...kk...',
        '...kk...',
        '..kbbk..',
        '.kbbbbk.',
    ]
    colors = {'k': rgb('#201729'), 'y': rgb('#ffd98a'), 'w': rgb('#fff4cf'), 'b': rgb('#885040')}
    img = Image.new('RGBA', (8, 9), (0, 0, 0, 0))
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            if ch != '.':
                img.putpixel((x, y), (*colors[ch], 255))
    return img


def sconce():
    """Свеча на стене: подставка и огонёк."""
    art = [
        '..f..',
        '.fyf.',
        '.fyf.',
        '..w..',
        '..w..',
        'kbbbk',
        '.kbk.',
    ]
    colors = {'k': rgb('#201729'), 'f': rgb('#ffb347'), 'y': rgb('#fff1b0'), 'w': rgb('#ebedef'), 'b': rgb('#885040')}
    img = Image.new('RGBA', (5, 7), (0, 0, 0, 0))
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            if ch != '.':
                img.putpixel((x, y), (*colors[ch], 255))
    return img


def pixels(art, colors):
    """Картинка из строк: буква — цвет из таблицы, точка — пусто, s — мягкая тень под вещью (как у вещей набора)."""
    img = Image.new('RGBA', (len(art[0]), len(art)), (0, 0, 0, 0))
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            if ch == 's':
                img.putpixel((x, y), (*VOID, 81))
            elif ch != '.':
                img.putpixel((x, y), (*colors[ch], 255))
    return img


WOOD = {'a': rgb('#885040'), 'b': rgb('#a87848'), 'c': rgb('#603038'), 'k': rgb('#201729'), 'p': rgb('#563a3f'),
        'y': rgb('#ffd98a'), 'w': rgb('#fff4cf')}


def nightstand():
    """Тумбочка у кровати — в дереве самой кровати."""
    return pixels([
        '.cccccccccccc.',
        'cbbbbbbbbbbbbc',
        'cbbbbbbbbbbbbc',
        'cbbbbbbbbbbbbc',
        'caaaaaaaaaaaac',
        'cccccccccccccc',
        'caaaaaaaaaaaac',
        'cabbbbbbbbbbac',
        'cabbbbccbbbbac',
        'cabbbbbbbbbbac',
        'caaaaaaaaaaaac',
        'cabbbbbbbbbbac',
        'cabbbbccbbbbac',
        'cabbbbbbbbbbac',
        'caaaaaaaaaaaac',
        'cccccccccccccc',
        'cc.ssssssss.cc',
    ], WOOD)


def floor_lamp():
    """Торшер у дивана."""
    return pixels(['..kkkk..', '.kyyyyk.', 'kyywwyyk', 'kyyyyyyk', 'kyyyyyyk', 'kkkkkkkk'] + ['...pp...'] * 15
                  + ['..kaak..', '.kaaaak.', 'kkkkkkkk', '.ssssss.'], WOOD)


def fireplace():
    """Печь из набора с разожжённым огнём (в наборе это две картинки: печь и её топка с пламенем) — и второй кадр пламени."""
    lit = S['oven'].copy()
    box = inner.crop((161, 192, 191, 208))          # топка с огнём и отсветом на полу
    out = Image.new('RGBA', (30, 48), (0, 0, 0, 0))
    out.paste(lit, (0, 0))
    out.alpha_composite(box, (0, 32))
    flames = box.crop((0, 0, 30, 15))
    return out, [flames, flames.transpose(Image.FLIP_LEFT_RIGHT)]   # топка симметрична, поэтому зеркало — это «качнувшееся» пламя


def plaster(width, tint):
    """Стена с побелкой и деревянными панелями понизу: один цвет штукатурки на комнату."""
    img = Image.new('RGBA', (width, FACE), (*tint, 255))
    px = img.load()
    dark = tuple(int(c * 0.9) for c in tint)
    for _ in range(width * FACE // 26):          # лёгкая неровность побелки
        px[rnd.randrange(width), rnd.randrange(2, FACE - 13)] = (*dark, 255)
    for x in range(width):
        px[x, 0] = (*rgb('#563a3f'), 255)        # карниз под потолком
        px[x, 1] = (*rgb('#79584f'), 255)
        px[x, FACE - 13] = (*rgb('#563a3f'), 255)  # рейка над панелями
        px[x, FACE - 12] = (*rgb('#a87848'), 255)
        for y in range(FACE - 11, FACE - 2):
            px[x, y] = (*rgb('#79584f' if x % 8 == 7 else '#94785c'), 255)
        px[x, FACE - 2] = (*rgb('#79584f'), 255)   # плинтус
        px[x, FACE - 1] = (*rgb('#563a3f'), 255)
    return img


# ---------- расстановка ----------
base = Image.new('RGBA', (W, H), (*VOID, 255))
room = np.zeros((H, W), bool)          # где комната (пол и стена), а где темнота за стенами
solid = [[False] * COLS for _ in range(ROWS)]
overlays, lights, glows, shining = [], [], [], []


def cell(col, row):
    return OX + col * T, OY + row * T


def block(col, row, w=1, h=1):
    for y in range(row, row + h):
        for x in range(col, col + w):
            if 0 <= x < COLS and 0 <= y < ROWS:
                solid[y][x] = True


# пол и стены трёх комнат: кухня, гостиная, спальня
ROOMS = [
    {'cols': range(0, 7), 'floor': 'checker', 'wall': 'brick'},
    {'cols': range(8, 16), 'floor': 'planks', 'wall': rgb('#cfb191')},
    {'cols': range(17, 24), 'floor': 'planks', 'wall': rgb('#c8b8c4')},
]
for r in ROOMS:
    x0, x1 = OX + r['cols'].start * T, OX + r['cols'].stop * T
    if r['wall'] == 'brick':
        for x in range(x0, x1, T):
            for y in range(OY - FACE, OY, T):
                base.paste(S['brick'], (x, y))
        for x in range(x0, x1):                 # плинтус и карниз, как у остальных стен
            base.putpixel((x, OY - FACE), (*rgb('#563a3f'), 255))
            base.putpixel((x, OY - 1), (*rgb('#563a3f'), 255))
    else:
        base.paste(plaster(x1 - x0, r['wall']), (x0, OY - FACE))
    for col in r['cols']:
        for row in range(ROWS):
            if r['floor'] == 'checker':
                tile = S['checker']
            else:
                tile = S['floor_top'] if row == 0 else S['floor_bot'] if row == ROWS - 1 else S['floor']
            base.paste(tile, cell(col, row))
    room[OY - FACE:OY + ROWS * T, x0:x1] = True
for col in WALLS:
    block(col, 0, 1, ROWS)
    for row in DOORS:                           # проём: пол идёт насквозь
        solid[row][col] = False
        base.paste(S['floor'], cell(col, row))
        x, y = cell(col, row)
        room[y:y + T, x:x + T] = True

# рамка вокруг комнат — тот же рисунок линий, что у стен в наборе
FRAME = {1: '#79584f', 2: '#94785c', 3: '#563a3f', 6: '#563a3f', 7: '#302c34'}
dist = np.full((H, W), 99, int)
for d in range(1, 8):
    grown = np.zeros_like(room)
    for dy in range(-d, d + 1):
        for dx in range(-d, d + 1):
            ys, xs = slice(max(0, dy), H + min(0, dy)), slice(max(0, dx), W + min(0, dx))
            yt, xt = slice(max(0, -dy), H + min(0, -dy)), slice(max(0, -dx), W + min(0, -dx))
            grown[yt, xt] |= room[ys, xs]
    dist[(dist == 99) & grown & ~room] = d
for d, color in FRAME.items():
    ys, xs = np.nonzero(dist == d)
    for y, x in zip(ys, xs):
        base.putpixel((int(x), int(y)), (*rgb(color), 255))


def put(name, col, row, w=1, h=1, dx=0, dy=0, img=None, walk=False, over=False, key=None):
    """Поставить вещь: её низ — на нижнем краю занятых клеток. over — за неё можно зайти, она рисуется поверх человечков."""
    img = img or S[name]
    x = OX + col * T + (w * T - img.size[0]) // 2 + dx
    y = OY + (row + h) * T - img.size[1] + dy
    base.alpha_composite(img, (x, y))
    if not walk:
        block(col, row, w, h)
    if over:
        overlays.append({'key': key or f'{name}-{col}-{row}', 'img': img, 'x': x, 'y': y, 'base': OY + (row + h) * T - 2})
    return x, y


def hang(name, x, y, img=None, shine=False):
    """Повесить на стену или поставить на мебель: x, y — левый верхний угол на картинке. shine — светится само, тень на него не ложится."""
    img = img or S[name]
    base.alpha_composite(img, (x, y))
    if shine:
        shining.append((img, x, y))


def light(x, y, color, power, radius, flicker=0.0, kind='lamp'):
    lights.append({'x': x, 'y': y, 'color': color, 'power': power, 'radius': radius})
    glows.append({'x': x, 'y': y, 'r': radius, 'tint': '#%02x%02x%02x' % tuple(int(min(1, c) * 255) for c in color), 'flicker': flicker, 'kind': kind})


def candle(x, y, power=0.6, radius=58):
    """Свеча на стене: x, y — огонёк."""
    hang('sconce', x - 2, y - 2, sconce(), shine=True)
    light(x, y, CANDLE, power, radius, 0.3, 'candle')


WARM, CANDLE, MOON, SCREEN = (1.0, 0.70, 0.40), (1.0, 0.74, 0.46), (0.50, 0.62, 1.0), (0.75, 0.62, 1.0)
wall_y = OY - FACE
top = OY - 20          # где стоит посуда на шкафах: их крышки на этой высоте

# --- кухня ---
kx = cell(0, 0)[0]
put('cupboard', 0, 0, 3)
put('sideboard', 3, 0, 3)
for name, dx in (('plates', 5), ('teaset', 22), ('bottles', 53), ('bowl', 68), ('flower', 84)):
    hang(name, kx + dx, top - S[name].size[1] - (3 if name == 'flower' else 0))
hang('pic_food', cell(6, 0)[0] + 1, wall_y + 7)
hang('dishes', cell(6, 0)[0] + 3, wall_y + 26)
put('pot', 6, 0, dy=-1)
candle(kx + 47, wall_y + 9, 0.5, 54)
put('table_cloth', 2, 4, 3, 3)
tx, ty = cell(2, 4)
for name, dx, dy in (('plate', 6, 9), ('bowl', 28, 7), ('teaset', 15, 20), ('bottles2', 34, 18), ('candle_bowl', 19, 7)):
    hang(name, tx + dx, ty + dy)
light(tx + 24, ty + 10, CANDLE, 0.78, 78, 0.25, 'candle')
put('chair_front', 3, 3, over=True)
put('chair_back', 3, 7, dy=-9)
put('chair_right', 1, 5, dy=2, over=True)
put('chair_left', 5, 5, dy=2, over=True)
put('plant', 0, 11, dy=-2, over=True)
put('flower_blue', 6, 11, dy=-2, over=True)

# --- гостиная ---
put('bookshelf', 8, 0, 3)
hang('pic_land', cell(8, 0)[0] + 3, wall_y + 9)
hang('pic_map', cell(10, 0)[0] - 1, wall_y + 10)
stove, flames = fireplace()
ox_, oy_ = put('oven', 11, 0, 2, img=stove, dy=1)     # камин; +1 — это отсвет на полу под топкой
fx, fy = ox_ + 15, oy_ + 40
put('table', 13, 0, 3, 3, dy=-2)                    # рабочий стол у окна
dx0, dy0 = cell(13, 0)
hang('window', dx0 + 11, wall_y + 8, night_window(), shine=True)
hang('laptop', dx0 + 17, dy0 + 2, laptop(), shine=True)
hang('book', dx0 + 5, dy0 + 6)
hang('cups', dx0 + 35, dy0 + 9)
hang('lamp', dx0 + 37, dy0 - 5, lamp(), shine=True)
put('rug', 10, 4, 3, 3, walk=True)
put('bench', 10, 8, 3, 1, dy=-3)
lx, ly = put('floor_lamp', 9, 8, img=floor_lamp(), dy=-1, over=True)
shining.append((floor_lamp().crop((0, 0, 8, 6)), lx, ly))
put('plant_tall', 15, 4, over=True)
put('flower_blue', 8, 11, dy=-2, over=True)
put('plant', 15, 11, dy=-2, over=True)
block(12, 1)                                       # здесь у огня сидит кот

# --- спальня ---
put('wardrobe', 17, 0, 2)
bx, by = put('bed', 20, 0, 2, 3, dy=-3)
stand = nightstand()
for col in (19, 22):
    nx, ny = put('nightstand', col, 0, img=stand)
    hang('lamp', nx + 3, ny - 6, lamp(), shine=True)
    light(nx + 7, ny - 3, WARM, 0.62, 60, 0.05, 'lamp')
put('plant_tall', 23, 0)
hang('pic_stars', bx + 2, wall_y + 12)
hang('pic_girl', cell(19, 0)[0] + 1, wall_y + 14)
hang('window', cell(22, 0)[0] + 3, wall_y + 8, night_window(), shine=True)
rug = recolor(S['rug'].copy(), {rgb('#799979'): rgb('#b79ac4'), rgb('#85a785'): rgb('#c7aed2'), rgb('#6b6852'): rgb('#8f7aa6')})
put('rug', 19, 4, 4, 3, img=rug, walk=True)
put('flower', 17, 11, dy=-2, over=True)
put('plant', 23, 11, dy=-2, over=True)

# одеяло: под ним лежат человечки, поэтому оно — отдельная картинка поверх них
bed = S['bed']
COVER_TOP = 18                       # с этой строки кровати начинается одеяло: голова лежит выше, на подушке
overlays.append({'key': 'bed-cover', 'img': bed.crop((0, COVER_TOP, bed.size[0], bed.size[1])), 'x': bx, 'y': by + COVER_TOP, 'base': by + 34})

# --- свет ---
light(fx, fy, WARM, 1.0, 120, 0.5, 'fire')
candle(cell(10, 0)[0] + 15, wall_y + 27, 0.5, 52)
light(lx + 4, ly + 4, WARM, 0.8, 76, 0.04, 'lamp')
light(dx0 + 41, dy0 - 2, WARM, 0.5, 48, 0.05, 'lamp')
light(dx0 + 23, dy0 + 6, SCREEN, 0.34, 30, 0.1, 'screen')
for wx in (dx0 + 24, cell(22, 0)[0] + 16):          # лунные пятна на полу под окнами
    lights.append({'x': wx, 'y': OY + 30, 'color': MOON, 'power': 0.34, 'radius': 50})

# ---------- свет: одна карта на всю квартиру ----------
AMBIENT = np.array([0.53, 0.54, 0.76])
yy, xx = np.mgrid[0:H, 0:W].astype(float)
lum = np.ones((H, W, 3)) * AMBIENT
for l in lights:
    d = np.hypot(xx - l['x'], (yy - l['y']) * 1.15) / l['radius']
    fall = np.clip(1 - d * d, 0, 1) ** 2
    lum += fall[..., None] * np.array(l['color']) * l['power']
lum = np.clip(lum, 0, 1.28)


def lit(img, x0, y0):
    """Картинка, освещённая так, как освещено её место в квартире."""
    arr = np.asarray(img).astype(float)
    part = lum[y0:y0 + img.size[1], x0:x0 + img.size[0]]
    arr[..., :3] = np.clip(arr[..., :3] * part, 0, 255)
    return Image.fromarray(arr.astype(np.uint8))


shade = np.asarray(base).astype(float)
inside = (room | (dist <= 3))[..., None]
shade[..., :3] = np.where(inside, np.clip(shade[..., :3] * lum, 0, 255), shade[..., :3])
home = Image.fromarray(shade.astype(np.uint8))

# то, что светится само (окна в ночь, экран, абажуры, огоньки свечей, пламя), рисуется уже после света
for img, x, y in shining:
    home.alpha_composite(img, (x, y))
home.alpha_composite(flames[0], (ox_, oy_ + 32))

os.makedirs(OUT_ART, exist_ok=True)
home.convert('RGB').save(os.path.join(OUT_ART, 'home.png'), optimize=True)

# ---------- вещи поверх человечков и кадры огня: один лист ----------
extra = [{'key': f'fire-{i}', 'img': img} for i, img in enumerate(flames)]
atlas_w = max(o['img'].size[0] for o in overlays + extra)
atlas_h = sum(o['img'].size[1] + 1 for o in overlays + extra)
atlas = Image.new('RGBA', (atlas_w, atlas_h), (0, 0, 0, 0))
over_json, fire_frames, y = [], [], 0
for o in overlays:
    img = lit(o['img'], o['x'], o['y'])
    if o['key'].startswith('floor_lamp'):
        img.alpha_composite(floor_lamp().crop((0, 0, 8, 6)), (0, 0))     # абажур светится и на «верхней» копии торшера
    atlas.paste(img, (0, y))
    over_json.append({'key': o['key'], 'frame': [0, y, img.size[0], img.size[1]], 'x': o['x'], 'y': o['y'], 'base': o['base']})
    y += img.size[1] + 1
for o in extra:
    atlas.paste(o['img'], (0, y))
    fire_frames.append([0, y, o['img'].size[0], o['img'].size[1]])
    y += o['img'].size[1] + 1
atlas.save(os.path.join(OUT_ART, 'home-over.png'), optimize=True)

# ---------- сетка и места ----------
grid = [''.join('#' if solid[r][c] else '.' for c in range(COLS)) for r in range(ROWS)]
# куда человечек ходит сам, когда им никто не управляет: у плиты, у стола, у книг, у огня, на коврах, у окна, у шкафа
WANDER = [[1, 1], [4, 2], [1, 8], [5, 9], [9, 1], [11, 2], [11, 5], [14, 3], [13, 7], [10, 10], [18, 2], [20, 5], [22, 8], [18, 9]]
for c, r in WANDER:
    assert not solid[r][c], f'место для прогулки занято: {c}, {r}'
step = 8
tint = [[int(min(255, v * 255)) for v in lum[min(H - 1, y + step // 2), min(W - 1, x + step // 2)]] for y in range(0, H, step) for x in range(0, W, step)]
cat_x, cat_y = cell(12, 1)
data = {
    'width': W, 'height': H, 'tile': T, 'origin': [OX, OY], 'cols': COLS, 'rows': ROWS, 'void': '#%02x%02x%02x' % VOID,
    'grid': grid,
    'over': over_json,
    'glows': glows,
    'light': {'step': step, 'cols': math.ceil(W / step), 'rows': math.ceil(H / step), 'rgb': [(r << 16) | (g << 8) | b for r, g, b in tint]},
    'bed': {
        'rect': [bx, by, bed.size[0], bed.size[1]],
        # где оказывается человечек, когда лежит (середина низа его картинки): голова на подушке, остальное под одеялом
        'slots': {'b': [bx + 8, by + 23], 'a': [bx + 24, by + 23]},
        # с какой клетки забираются в кровать: она — слева, он — справа
        'from': {'b': [19, 1], 'a': [22, 1]},
    },
    'desk': {'rect': [dx0, dy0 - 10, 48, 58], 'stand': [14, 3]},
    'fire': {'frames': fire_frames, 'x': ox_, 'y': oy_ + 32, 'rect': [ox_, oy_, 30, 47], 'stand': [11, 1]},
    'cat': {'x': cat_x + 8, 'y': cat_y + 15, 'cell': [12, 1], 'from': [11, 1]},
    'spawn': {'a': [22, 2], 'b': [19, 2]},
    'wander': WANDER,
    'rooms': [[r['cols'].start, r['cols'].stop - 1] for r in ROOMS],
}
with open(OUT_JSON, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(data, f, separators=(',', ':'))
    f.write('\n')

print('home', home.size, 'overlays', len(overlays), 'lights', len(lights))
print('\n'.join(grid))

if DEBUG:
    os.makedirs(DEBUG, exist_ok=True)
    base.convert('RGB').resize((W * 3, H * 3), Image.NEAREST).save(os.path.join(DEBUG, 'home_unlit.png'))
    home.convert('RGB').resize((W * 3, H * 3), Image.NEAREST).save(os.path.join(DEBUG, 'home_lit.png'))
