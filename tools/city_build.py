# Собирает городскую квартиру «вид сверху»: ночь, большой город за окнами, пять комнат в ряд —
#   ванная с душем | спальня с окном во всю стену | гостиная с большим телевизором | кухня | кабинет на двоих.
# Мебель — из набора «isaiah658's Pixel Pack #2» (art/packs/, CC0); чего в наборе нет (окна с городом, душевая кабина,
# диван «сверху», столы, под которые видно), дорисовано в его же цветах и с тем же контуром.
# Сам конструктор — в tools/homekit.py. Запуск: python tools/city_build.py [папка для проверочных картинок] [--draft]
#   --draft — картинки и данные пишутся в ту же папку, а не в сайт: так можно подбирать вид, не трогая то, что уже работает.
import os
import random
import sys

from PIL import Image, ImageDraw

from festive import garland, tree
from homekit import DOWN, INK, LEFT, PACKS, RIGHT, Place, T, pixels, recolor, rgb

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
DEBUG = ARGS[0] if ARGS else None
DRAFT = '--draft' in sys.argv
assert not DRAFT or DEBUG, 'для черновика нужна папка'

COLS, ROWS = 38, 12
BATH, BEDROOM, LIVING, KITCHEN, OFFICE = range(0, 5), range(6, 14), range(15, 23), range(24, 30), range(31, 38)
WALLS = (5, 14, 23, 30)     # столбцы-перегородки между комнатами
DOORS = range(5, 9)         # строки, где в перегородках проём

sheet = Image.open(os.path.join(PACKS, 'isaiah658-pixel-pack-2', 'Tileset.png')).convert('RGBA')
p = Place('city', COLS, ROWS, ambient=(0.55, 0.55, 0.74))
FACE, OX, OY = p.face, p.ox, p.oy
wall_y = p.wall_y

K = rgb('#3d3d3d')                                   # контур набора
FLOOR_BG, LAB_BG, GROUT = rgb('#a8936b'), rgb('#d5e2e2'), rgb('#c4c4c4')   # на этих цветах в наборе стоит мебель
WHITE = (255, 255, 255)


def raw(c, r, w=1, h=1):
    """Клетки листа как есть."""
    return sheet.crop((c * T, r * T, (c + w) * T, (r + h) * T))


def tile(c, r, w=1, h=1, key=(FLOOR_BG,)):
    """Вещь с листа: цвет пола под ней становится прозрачным, пустые поля обрезаются."""
    img = raw(c, r, w, h)
    px = img.load()
    for y in range(img.size[1]):
        for x in range(img.size[0]):
            if px[x, y][:3] in key:
                px[x, y] = (0, 0, 0, 0)
    return img.crop(img.getbbox())


def widen(img, width, a, b):
    """Сделать вещь шире, повторяя её середину (столбцы a..b)."""
    w, h = img.size
    out = Image.new('RGBA', (width, h), (0, 0, 0, 0))
    out.paste(img.crop((0, 0, a, h)), (0, 0))
    right, x = w - b, a
    while x < width - right:
        part = img.crop((a, 0, min(b, a + width - right - x), h))
        out.paste(part, (x, 0))
        x += part.size[0]
    out.paste(img.crop((b, 0, w, h)), (width - right, 0))
    return out


def lengthen(img, height, a, b):
    """То же в длину: повторяются строки a..b."""
    return widen(img.transpose(Image.TRANSPOSE), height, a, b).transpose(Image.TRANSPOSE)


def canvas(w, h):
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def box(d, x0, y0, x1, y1, fill, outline=K):
    """Прямоугольник с контуром; углы включительно."""
    d.rectangle([x0, y0, x1, y1], fill=(*fill, 255), outline=(*outline, 255) if outline else None)


# ---------- город за окнами ----------
def skyline(width, height, seed=11):
    """Ночной город одной длинной лентой: окна комнат показывают разные её куски — за всеми окнами один и тот же город."""
    rnd = random.Random(seed)
    img, d = canvas(width, height)
    bands = ['#15123a', '#1b1647', '#221b56', '#2c2167', '#3a2a7b', '#50348b', '#6c4096', '#8d4f9b', '#b2639c']
    cuts = [0.0, 0.16, 0.30, 0.43, 0.55, 0.66, 0.76, 0.85, 0.93, 1.0]
    for color, a, b in zip(bands, cuts, cuts[1:]):
        d.rectangle([0, round(a * height), width, round(b * height)], fill=(*rgb(color), 255))
    for _ in range(width // 5):                               # звёзды — только в тёмной верхней части неба
        d.point((rnd.randrange(width), rnd.randrange(int(height * 0.4))), fill=(*rgb(rnd.choice(['#8f86c9', '#c9c3ee', '#6a60a8'])), 255))
    mx, my = int(width * 0.37), int(height * 0.14)            # луна
    d.ellipse([mx, my, mx + 5, my + 5], fill=(*rgb('#f6efd4'), 255))
    d.point([(mx + 1, my + 2), (mx + 3, my + 3)], fill=(*rgb('#d9cfae'), 255))

    def towers(body, lit, lo, hi, widths, chance):
        x = -rnd.randrange(4)
        while x < width:
            w, top = rnd.choice(widths), rnd.randrange(int(height * lo), int(height * hi))
            d.rectangle([x, top, x + w - 1, height], fill=(*rgb(body), 255))
            if w >= 7 and rnd.random() < 0.3:                 # ступенька на крыше
                d.rectangle([x + 2, top - 3, x + w - 3, top], fill=(*rgb(body), 255))
                top -= 3
            if rnd.random() < 0.3:                            # шпиль с огоньком
                sx = x + w // 2
                d.line([sx, top - 5, sx, top], fill=(*rgb(body), 255))
                d.point((sx, top - 6), fill=(*rgb('#ff5a6e'), 255))
            for wy in range(top + 2, height - 1, 3):
                for wx in range(x + 1, x + w - 1, 2):
                    if rnd.random() < chance:
                        d.point((wx, wy), fill=(*rgb(rnd.choice(lit)), 255))
            x += w + rnd.choice([0, 0, 1, 2])

    towers('#2d2463', ['#5d4f9e', '#7667b5', '#9d6fb5'], 0.34, 0.62, [5, 6, 7, 9], 0.22)          # дальние дома
    towers('#120e2b', ['#ffd27a', '#ffd27a', '#ffe9b0', '#ff9fd0', '#7ee8ff', '#ffb45e'], 0.22, 0.72, [7, 8, 9, 11, 13], 0.36)
    return img


CITY = skyline(420, 40)


def window(width, height, at, panes):
    """Окно с городом: at — с какого места ленты смотрим, panes — на сколько створок делится."""
    img, d = canvas(width, height)
    box(d, 0, 0, width - 1, height - 1, rgb('#e6ebf0'))
    glass_h = height - 6
    img.paste(CITY.crop((at, CITY.size[1] - glass_h, at + width - 4, CITY.size[1])), (2, 2))
    d.rectangle([1, 1, width - 2, glass_h + 2], outline=(*K, 255))
    for i in range(1, panes):                                 # переплёты
        x = round(i * (width - 1) / panes)
        d.line([x, 1, x, glass_h + 2], fill=(*K, 255))
    d.line([1, height - 3, width - 2, height - 3], fill=(*rgb('#d3d3d3'), 255))   # подоконник
    d.line([1, height - 2, width - 2, height - 2], fill=(*rgb('#adadad'), 255))
    return img


def curtain(frame, flip=False):
    """Лёгкая штора у открытого окна: два кадра — её качает ветром."""
    light, mid, dark = rgb('#f1ecf8'), rgb('#d6cdea'), rgb('#b3a7d2')
    img, d = canvas(11, 44)
    for y in range(44):
        sway = (1 if (y // 6 + frame) % 2 else 0) if y > 10 else 0
        w = 7 + (y > 30) + (y > 38) * frame
        for x in range(w):
            fold = (x + sway + (y // 14)) % 3
            d.point((x + sway, y), fill=(*(light if fold == 0 else mid if fold == 1 else dark), 235))
        d.point((w + sway, y), fill=(*K, 255))
    d.line([0, 43, 9, 43], fill=(*K, 255))
    return img.transpose(Image.FLIP_LEFT_RIGHT) if flip else img


# ---------- стены и полы ----------
def paint(width, tint, base='#f3efe8'):
    """Ровная крашеная стена: тёмная кромка под потолком и светлый плинтус."""
    img, d = canvas(width, FACE)
    d.rectangle([0, 0, width, FACE], fill=(*tint, 255))
    shade = tuple(int(c * 0.86) for c in tint)
    d.line([0, 0, width, 0], fill=(*K, 255))
    d.line([0, 1, width, 1], fill=(*shade, 255))
    d.line([0, FACE - 5, width, FACE - 5], fill=(*shade, 255))
    d.rectangle([0, FACE - 4, width, FACE - 2], fill=(*rgb(base), 255))
    d.line([0, FACE - 1, width, FACE - 1], fill=(*K, 255))
    return img


def tiled(width, accent_row=None, accent='#a2cae5'):
    """Стена в белой плитке (ванная): швы через 8 точек, один ряд — цветной."""
    img, d = canvas(width, FACE)
    d.rectangle([0, 0, width, FACE], fill=(*rgb('#eef4f4'), 255))
    if accent_row is not None:
        d.rectangle([0, accent_row * 8, width, accent_row * 8 + 7], fill=(*rgb(accent), 255))
    for x in range(7, width, 8):
        d.line([x, 0, x, FACE], fill=(*rgb('#c6d1d1'), 255))
    for y in range(7, FACE, 8):
        d.line([0, y, width, y], fill=(*rgb('#c6d1d1'), 255))
    d.line([0, 0, width, 0], fill=(*K, 255))
    d.line([0, FACE - 1, width, FACE - 1], fill=(*K, 255))
    return img


def backsplash(wall, x0, x1):
    """Фартук из белой плитки над кухонной столешницей."""
    brick = raw(57, 6)
    for x in range(x0, x1, T):
        wall.paste(brick, (x, FACE - 17))
    d = ImageDraw.Draw(wall)
    d.line([x0, FACE - 18, x1 - 1, FACE - 18], fill=(*rgb('#c6d1d1'), 255))
    d.line([0, FACE - 1, wall.size[0], FACE - 1], fill=(*K, 255))
    return wall


def pattern(c, r, base, line):
    """Плитка-узор набора в своих цветах: родные у ковров слишком яркие для ночной комнаты."""
    img = raw(c, r)
    main = max(img.getcolors(), key=lambda item: item[0])[1]
    px = img.load()
    for y in range(T):
        for x in range(T):
            px[x, y] = (*rgb(base if px[x, y] == main else line), 255)
    return img


def rug(w, h, pattern, edge):
    """Ковёр из плитки-узора набора: с кантом и тёмным контуром."""
    img, d = canvas(w, h)
    for y in range(0, h, T):
        for x in range(0, w, T):
            img.paste(pattern, (x, y))
    d.rectangle([0, 0, w - 1, h - 1], outline=(*K, 255))
    d.rectangle([1, 1, w - 2, h - 2], outline=(*rgb(edge), 255))
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):   # срезанные углы
        img.putpixel((x, y), (0, 0, 0, 0))
    return img


# ---------- мебель, которой в наборе нет ----------
BLUE = {'l': rgb('#7eb0d6'), 'm': rgb('#4693ce'), 'd': rgb('#2b79b5')}
WOOD = {'t': rgb('#cbb690'), 'e': rgb('#cc864d'), 'd': rgb('#a56735')}


def sofa():
    """Широкий диван, вид сверху: сидят и лежат лицом к телевизору, спинка — ближе к нам. Возвращает (весь диван, с какой строки спинка)."""
    w, h, back = 64, 32, 20
    img, d = canvas(w, h)
    for i in range(3):                                         # сиденье: три подушки, у каждой светлая середина
        x0 = 8 + i * 16
        box(d, x0, 0, x0 + 16, back, BLUE['m'])
        d.rectangle([x0 + 2, 2, x0 + 14, back - 4], fill=(*BLUE['l'], 255))
        d.line([x0 + 3, 3, x0 + 13, 3], fill=(*WHITE, 70))
        d.line([x0 + 1, back - 1, x0 + 15, back - 1], fill=(*BLUE['d'], 255))
    box(d, 8, back, w - 9, h - 1, BLUE['m'])                   # спинка: её верх и задняя сторона
    d.rectangle([9, back + 1, w - 10, back + 4], fill=(*BLUE['l'], 255))
    d.line([9, back + 1, w - 10, back + 1], fill=(*WHITE, 90))
    d.rectangle([9, h - 4, w - 10, h - 2], fill=(*BLUE['d'], 255))
    for x in (24, 40):
        d.line([x, back + 1, x, h - 2], fill=(*BLUE['d'], 255))
    for x0 in (0, w - 9):                                      # подлокотники
        box(d, x0, 1, x0 + 8, h - 1, BLUE['l'])
        d.line([x0 + 2, 3, x0 + 6, 3], fill=(*WHITE, 90))
        d.rectangle([x0 + 1, h - 9, x0 + 7, h - 2], fill=(*BLUE['m'], 255))
        d.rectangle([x0 + 1, h - 4, x0 + 7, h - 2], fill=(*BLUE['d'], 255))
        for x, y in ((x0, 1), (x0 + 8, 1), (x0, h - 1), (x0 + 8, h - 1)):
            img.putpixel((x, y), (0, 0, 0, 0))
    box(d, 10, 3, 19, 16, WHITE)                               # подушка в изголовье
    d.line([11, 15, 18, 15], fill=(*rgb('#e0e0e0'), 255))
    d.line([18, 4, 18, 15], fill=(*rgb('#e0e0e0'), 255))
    box(d, 44, 5, 54, 15, rgb('#db8172'))                      # и сложенный плед
    d.line([45, 9, 53, 9], fill=(*rgb('#e06a55'), 255))
    d.line([45, 12, 53, 12], fill=(*rgb('#e06a55'), 255))
    return img, back


def table(w, top_h, legs, top, edge, dark, gap_legs=(), things=None):
    """Стол: столешница сверху, под ней ножки — между ними видно пол (и того, кто туда залез).
    gap_legs — где стоят ножки (левые края), things(img, d) — что лежит на столе."""
    h = top_h + 4 + legs
    img, d = canvas(w, h)
    box(d, 0, 0, w - 1, top_h - 1, top)
    d.line([1, 1, w - 2, 1], fill=(*WHITE, 90))
    box(d, 0, top_h - 1, w - 1, top_h + 3, edge)                     # кромка столешницы
    d.line([1, top_h + 2, w - 2, top_h + 2], fill=(*dark, 255))
    for x in gap_legs:
        box(d, x, top_h + 3, x + 3, h - 1, dark)
        d.line([x + 1, top_h + 4, x + 1, h - 2], fill=(*edge, 255))
    if things:
        things(img, d)
    return img


def laptop(d, x, y):
    """Ноутбук крышкой к нам: сидящий за ним смотрит в экран — и на нас."""
    box(d, x, y, x + 12, y + 8, rgb('#adadad'))
    d.line([x + 1, y + 1, x + 11, y + 1], fill=(*rgb('#d3d3d3'), 255))
    d.rectangle([x + 5, y + 3, x + 7, y + 5], fill=(*rgb('#db8172'), 255))   # наклейка-сердечко
    d.point([(x + 6, y + 3)], fill=(*rgb('#adadad'), 255))
    d.point([(x + 5, y + 5), (x + 7, y + 5)], fill=(*rgb('#adadad'), 255))
    d.line([x - 1, y + 9, x + 13, y + 9], fill=(*K, 255))


def mug(d, x, y, color):
    box(d, x, y, x + 4, y + 5, rgb(color))
    d.point([(x + 5, y + 2), (x + 5, y + 3)], fill=(*K, 255))


def plate(d, x, y):
    d.ellipse([x, y, x + 9, y + 5], fill=(*WHITE, 255), outline=(*K, 255))
    d.ellipse([x + 2, y + 1, x + 7, y + 4], outline=(*rgb('#d3d3d3'), 255))


def floor_lamp():
    """Торшер: тёплый абажур на тонкой ножке."""
    return pixels(['.kkkkkk.', 'kyywwyyk', 'kyywwyyk', 'kyyyyyyk', 'kyyyyyyk', 'kkkkkkkk'] + ['...kk...'] * 17
                  + ['..kkkk..', '.kggggk.', 'kkkkkkkk', '.ssssss.'],
                  {'k': K, 'y': rgb('#ffedb5'), 'w': rgb('#fffdf9'), 'g': rgb('#707070')})


def mirror():
    img, d = canvas(14, 18)
    box(d, 0, 2, 13, 17, rgb('#d9f1f7'))
    d.rectangle([1, 3, 12, 16], outline=(*WHITE, 255))
    d.line([4, 13, 9, 6], fill=(*WHITE, 255))
    d.line([6, 14, 10, 9], fill=(*rgb('#a2cae5'), 255))
    d.rectangle([3, 0, 10, 1], fill=(*rgb('#ffedb5'), 255), outline=(*K, 255))   # светильник над зеркалом
    return img


def towel():
    img, d = canvas(14, 16)
    d.line([0, 1, 13, 1], fill=(*K, 255))
    d.point([(0, 0), (13, 0)], fill=(*K, 255))
    box(d, 2, 1, 11, 14, rgb('#db8172'))
    d.line([3, 4, 10, 4], fill=(*WHITE, 255))
    d.line([3, 11, 10, 11], fill=(*rgb('#e06a55'), 255))
    return img


def toilet():
    return pixels([
        '.kkkkkkkkkk.',
        'kwwwwwwwwwwk',
        'kwwwwwwggwwk',
        'kwwwwwwwwwwk',
        'kkkkkkkkkkkk',
        '.kwwwwwwwwk.',
        'kwwggggggwwk',
        'kwgllllllgwk',
        'kwgllllllgwk',
        'kwgllllllgwk',
        'kwwggggggwwk',
        '.kwwwwwwwwk.',
        '..kkwwwwkk..',
        '...kggggk...',
        '...kkkkkk...',
        '...ssssss...',
    ], {'k': K, 'w': WHITE, 'g': rgb('#c6d1d1'), 'l': rgb('#d9f1f7')})


def shower(frame=None):
    """Душевая кабина. Без frame — (то, что за людьми, стекло поверх них); с frame — кадр воды и пара."""
    w, h = 32, 38
    if frame is not None:
        rnd = random.Random(40 + frame)
        img, d = canvas(w, h + 8)
        for x in range(5, w - 4, 4):                          # струи: редкие, чтобы за ними были видны лица
            for y in range(14 + (x * 5 + frame * 3) % 9, h - 2, 9):
                d.line([x, y, x, y + 2], fill=(*rgb('#eefbff'), 200))
        for _ in range(6):                                    # пар клубится над кабиной
            x, y = rnd.randrange(3, w - 8), rnd.randrange(0, 12)
            d.ellipse([x, y, x + rnd.choice([4, 5, 6]), y + 3], fill=(*WHITE, 165))
        return img
    back, d = canvas(w, h)
    d.rectangle([1, 1, w - 2, h - 8], fill=(*rgb('#b1c4cc'), 70))      # в кабине чуть темнее, чем в комнате
    box(d, 0, h - 7, w - 1, h - 1, WHITE)                     # поддон
    d.line([1, h - 2, w - 2, h - 2], fill=(*rgb('#c6d1d1'), 255))
    d.rectangle([14, h - 5, 17, h - 4], fill=(*rgb('#adadad'), 255))   # слив
    d.rectangle([15, 3, 16, 8], fill=(*rgb('#adadad'), 255), outline=(*K, 255))   # лейка на стене
    box(d, 10, 8, 21, 11, rgb('#d3d3d3'))
    glass, g = canvas(w, h)
    g.rectangle([1, 1, w - 2, h - 8], fill=(170, 230, 240, 58))
    for x0 in (4, 19):                                        # блики на стекле
        g.line([x0, 24, x0 + 7, 9], fill=(*WHITE, 190))
        g.line([x0 + 3, 27, x0 + 8, 17], fill=(*WHITE, 120))
    g.rectangle([0, 0, w - 1, h - 8], outline=(*K, 255))
    for x0 in (1, w - 3):                                     # белые стойки по краям и между дверками
        g.rectangle([x0, 1, x0 + 1, h - 9], fill=(*rgb('#f3f6f8'), 255), outline=None)
    g.rectangle([1, 1, w - 2, 2], fill=(*rgb('#f3f6f8'), 255), outline=None)
    g.line([3, 3, w - 4, 3], fill=(*K, 255))
    g.line([3, 3, 3, h - 9], fill=(*K, 255))
    g.line([w - 4, 3, w - 4, h - 9], fill=(*K, 255))
    g.rectangle([15, 3, 16, h - 9], fill=(*rgb('#f3f6f8'), 255), outline=None)
    g.line([14, 3, 14, h - 9], fill=(*K, 255))
    g.line([17, 3, 17, h - 9], fill=(*K, 255))
    g.rectangle([12, 18, 12, 23], fill=(*rgb('#727272'), 255), outline=None)   # ручки дверок
    g.rectangle([19, 18, 19, 23], fill=(*rgb('#727272'), 255), outline=None)
    return back, glass


def washer():
    """Стиральная машина: белый корпус и круглое окошко."""
    img, d = canvas(14, 17)
    box(d, 0, 0, 13, 15, WHITE)
    d.line([1, 4, 12, 4], fill=(*rgb('#c6d1d1'), 255))
    d.rectangle([2, 2, 5, 2], fill=(*rgb('#adadad'), 255))
    d.point([(9, 2), (11, 2)], fill=(*rgb('#db8172'), 255))
    d.ellipse([3, 6, 10, 13], fill=(*rgb('#8eaace'), 255), outline=(*K, 255))
    d.line([5, 10, 7, 8], fill=(*WHITE, 255))
    d.line([2, 16, 11, 16], fill=(*INK, 81))
    return img


def hood():
    """Вытяжка над плитой."""
    img, d = canvas(16, 12)
    box(d, 5, 0, 10, 5, rgb('#d3d3d3'))
    d.polygon([(0, 11), (3, 5), (12, 5), (15, 11)], fill=(*rgb('#adadad'), 255), outline=(*K, 255))
    d.line([3, 9, 12, 9], fill=(*rgb('#d3d3d3'), 255))
    return img


def shelf(things):
    """Полка на стене: дощечка и то, что на ней стоит (цвета баночек и горшков)."""
    img, d = canvas(len(things) * 6 + 2, 9)
    for i, color in enumerate(things):
        box(d, 2 + i * 6, 1 + i % 2, 5 + i * 6, 6, rgb(color))
    box(d, 0, 6, img.size[0] - 1, 8, rgb('#cbb690'))
    return img


def pinboard():
    """Пробковая доска с записками над рабочим столом."""
    img, d = canvas(24, 16)
    box(d, 0, 0, 23, 15, rgb('#cc864d'))
    d.rectangle([1, 1, 22, 14], outline=(*rgb('#a56735'), 255))
    for x, y, w, h, color in ((3, 3, 5, 5, '#ffffff'), (10, 2, 6, 4, '#ffedb5'), (17, 4, 4, 6, '#8eaace'), (9, 8, 5, 5, '#db8172'), (3, 10, 4, 3, '#ffffff')):
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=(*rgb(color), 255))
    d.point([(10, 9), (12, 9), (11, 11)], fill=(*WHITE, 255))
    return img


def fairy_lights(width, span=26):
    """Гирлянда: тёплые огоньки на провисающем проводе."""
    img, d = canvas(width, 5)
    for x in range(width):
        y = round(2 * (1 - abs((x % span) / (span / 2) - 1)))
        d.point((x, y), fill=(*K, 255))
        if x % 6 == 3:
            d.point((x, y + 1), fill=(*rgb('#fff4cf'), 255))
            d.point((x, y + 2), fill=(*rgb('#ffc866'), 255))
    return img


def bench(seat, seam, legs):
    """Банкетка: мягкое сиденье на ножках."""
    img, d = canvas(28, 11)
    for x in (2, 23):
        box(d, x, 6, x + 2, 9, legs)
    box(d, 0, 0, 27, 7, seat)
    d.line([1, 1, 26, 1], fill=(*WHITE, 90))
    d.line([1, 6, 26, 6], fill=(*seam, 255))
    for x in (9, 18):
        d.line([x, 1, x, 6], fill=(*seam, 255))
    d.line([1, 10, 26, 10], fill=(*INK, 81))
    for x in (0, 27):
        img.putpixel((x, 0), (0, 0, 0, 0))
    return img


def guitar():
    """Гитара на подставке."""
    return pixels([
        '....kkk....',
        '....kwk....',
        '....kwk....',
        '....kkk....',
        '....knk....',
        '....knk....',
        '....knk....',
        '....knk....',
        '....knk....',
        '...kknkk...',
        '..koonook..',
        '..koonook..',
        '...konok...',
        '..kookook..',
        '.koooooook.',
        '.kookkkook.',
        '.koooooook.',
        '..koooook..',
        '...kkkkk...',
        '....k.k....',
        '...k...k...',
        '..sssssss..',
    ], {'k': K, 'w': rgb('#d3d3d3'), 'n': rgb('#a56735'), 'o': rgb('#cc864d')})


def cushion(color, shade):
    """Подушка на полу: на ней сидят у столика."""
    img, d = canvas(13, 9)
    d.ellipse([0, 0, 12, 7], fill=(*color, 255), outline=(*K, 255))
    d.line([4, 2, 8, 2], fill=(*WHITE, 90))
    d.line([3, 5, 9, 5], fill=(*shade, 255))
    d.line([2, 8, 10, 8], fill=(*INK, 81))
    return img


def stack(colors):
    """Стопка: книги на полу или сложенные полотенца."""
    img, d = canvas(10, len(colors) * 3 + 2)
    for i, color in enumerate(colors):
        y = img.size[1] - 5 - i * 3
        box(d, i % 2, y, 8 + i % 2, y + 3, rgb(color))
    d.line([1, img.size[1] - 1, 8, img.size[1] - 1], fill=(*INK, 81))
    return img


def photo():
    """Рамка с фотографией: двое и сердечко."""
    return pixels(['kkkkkkk', 'kwwwwwk', 'kwrwrwk', 'kwrrrwk', 'kwwrwwk', 'kwwwwwk', 'kkkkkkk', '.k...k.'],
                  {'k': K, 'w': rgb('#fffdf9'), 'r': rgb('#db8172')})


def printer():
    img, d = canvas(12, 9)
    box(d, 3, 0, 8, 3, WHITE)                                  # лист в лотке
    box(d, 0, 2, 11, 8, rgb('#d3d3d3'))
    d.line([2, 5, 9, 5], fill=(*K, 255))
    d.point((9, 7), fill=(*rgb('#db8172'), 255))
    return img


def whiteboard():
    """Доска на ножках: планы на неделю и сердечко."""
    img, d = canvas(22, 26)
    for x in (3, 18):
        d.line([x, 15, x, 23], fill=(*K, 255))
        d.line([x - 2, 24, x + 2, 24], fill=(*K, 255))
    box(d, 0, 0, 21, 15, WHITE)
    d.rectangle([1, 1, 20, 14], outline=(*rgb('#d3d3d3'), 255))
    for x0, y, x1, color in ((3, 4, 9, '#4693ce'), (3, 7, 11, '#4693ce'), (3, 10, 7, '#adadad'), (10, 11, 17, '#adadad')):
        d.line([x0, y, x1, y], fill=(*rgb(color), 255))
    d.point([(14, 3), (16, 3), (13, 4), (14, 4), (15, 4), (16, 4), (17, 4), (14, 5), (15, 5), (16, 5), (15, 6)], fill=(*rgb('#db8172'), 255))
    d.line([3, 25, 18, 25], fill=(*INK, 81))
    return img


def fruit():
    """Ваза с фруктами."""
    img, d = canvas(10, 7)
    d.rectangle([1, 1, 3, 3], fill=(*rgb('#db8172'), 255))
    d.rectangle([4, 0, 6, 3], fill=(*rgb('#ffd27a'), 255))
    d.rectangle([7, 1, 8, 3], fill=(*rgb('#cc864d'), 255))
    box(d, 0, 3, 9, 6, WHITE)
    for x in (0, 9):
        img.putpixel((x, 6), (0, 0, 0, 0))
    return img


def kettle():
    return pixels(['..kkk...', '.kgggk.k', 'kgwgggkk', 'kgggggk.', 'kgggggk.', 'kkkkkkk.'], {'k': K, 'g': rgb('#d3d3d3'), 'w': WHITE})


def bowl(d, x, y):
    """Миска попкорна."""
    d.ellipse([x, y + 1, x + 8, y + 6], fill=(*WHITE, 255), outline=(*K, 255))
    d.rectangle([x + 2, y, x + 6, y + 2], fill=(*rgb('#ffedb5'), 255))
    d.point([(x + 3, y), (x + 5, y + 1)], fill=(*rgb('#ffd27a'), 255))


def speaker():
    """Колонка у телевизора."""
    img, d = canvas(10, 21)
    box(d, 0, 0, 9, 19, rgb('#515151'))
    d.line([1, 1, 8, 1], fill=(*rgb('#707070'), 255))
    d.ellipse([3, 3, 6, 6], fill=(*rgb('#adadad'), 255), outline=(*K, 255))
    d.ellipse([2, 9, 7, 15], fill=(*rgb('#707070'), 255), outline=(*K, 255))
    d.rectangle([4, 11, 5, 13], fill=(*rgb('#adadad'), 255))
    d.line([1, 20, 8, 20], fill=(*INK, 81))
    return img


def candles():
    return pixels(['.f......', '.y....f.', 'kkk...y.', 'kwk..kkk', 'kwk..kwk', 'kwk..kwk', 'kkk..kkk'],
                  {'k': K, 'w': rgb('#fffdf9'), 'y': rgb('#fff4cf'), 'f': rgb('#ffb45e')})


def cup(color):
    img, d = canvas(6, 6)
    mug(d, 0, 0, color)
    return img


def topped(piece, item, sink=3):
    """Вещь с мелочью наверху — одной картинкой: за неё можно зайти, и мелочь не окажется у стоящего сзади «под ногами»."""
    w = max(piece.size[0], item.size[0])
    img, _ = canvas(w, piece.size[1] + item.size[1] - sink)
    img.alpha_composite(piece, ((w - piece.size[0]) // 2, img.size[1] - piece.size[1]))
    img.alpha_composite(item, ((w - item.size[0]) // 2, 0))
    return img


def double_bed():
    """Двуспальная кровать из односпальной набора: середина повторена, подушек две, одеяло длиннее."""
    one = tile(30, 0, 1, 2)                                    # коралловое одеяло
    bed = lengthen(widen(one, 32, 5, 11), 40, 14, 22)
    d = ImageDraw.Draw(bed)
    for y in range(bed.size[1]):                               # шов между двумя подушками
        if bed.getpixel((15, y))[:3] in ((255, 255, 255), (0xe0, 0xe0, 0xe0)) and bed.getpixel((16, y))[:3] in ((255, 255, 255), (0xe0, 0xe0, 0xe0)):
            d.point((15, y), fill=(*K, 255))
            d.point((16, y), fill=(*K, 255))
    return bed


def tv(frame=None):
    """Телевизор во всю стену. Без frame — сам телевизор; с frame — картинка на экране (идёт кино)."""
    w, h = 66, 36
    if frame is None:
        img, d = canvas(w, h)
        box(d, 0, 0, w - 1, h - 1, rgb('#515151'))
        d.line([1, 1, w - 2, 1], fill=(*rgb('#707070'), 255))
        box(d, 2, 2, w - 3, h - 5, rgb('#1b1647'))
        d.rectangle([w // 2 - 2, h - 3, w // 2 + 1, h - 3], fill=(*rgb('#adadad'), 255))
        return img
    sw, sh = w - 6, h - 8
    img, d = canvas(sw, sh)
    skies = [['#2c2167', '#50348b', '#8d4f9b', '#e58fa8', '#ffc98a'], ['#1b3a6b', '#2b5d9b', '#4a8fc7', '#8cc7e6', '#d8f0f5'], ['#3a1b4f', '#7a2f6b', '#c8507a', '#f08a7a', '#ffd9a0']][frame]
    for i, color in enumerate(skies):
        d.rectangle([0, i * 4, sw, i * 4 + 4], fill=(*rgb(color), 255))
    shore = rgb(['#241a3d', '#16324f', '#2b1533'][frame])
    d.rectangle([0, 20, sw, sh], fill=(*shore, 255))                                                    # берег
    sun = 40 - frame * 5
    d.ellipse([sun, 8 + frame * 2, sun + 8, 16 + frame * 2], fill=(*rgb('#fff4cf'), 255))               # солнце садится
    d.rectangle([0, 20, sw, sh], fill=(*shore, 255))
    for x in (16 + frame, 22 + frame):                                                                # двое на берегу
        d.rectangle([x, 14, x + 3, 21], fill=(*rgb('#120e2b'), 255))
        d.rectangle([x + 1, 12, x + 2, 13], fill=(*rgb('#120e2b'), 255))
    if frame == 2:                                                                                    # сердечко над ними
        d.point([(19, 8), (20, 8), (22, 8), (23, 8), (19, 9), (20, 9), (21, 9), (22, 9), (23, 9), (20, 10), (21, 10), (22, 10), (21, 11)], fill=(*rgb('#ff9fd0'), 255))
    return img


# ---------- комнаты ----------
PLANKS, DARK_PLANKS, WARM_TILE, COOL_TILE = raw(42, 3), raw(42, 4), raw(55, 6), raw(56, 6)
kitchen_wall = backsplash(paint(len(KITCHEN) * T, rgb('#e2dccf')), 0, len(KITCHEN) * T)
p.add_room(BATH, lambda col, row: COOL_TILE, tiled(len(BATH) * T, accent_row=2))
p.add_room(BEDROOM, lambda col, row: DARK_PLANKS, paint(len(BEDROOM) * T, rgb('#c9c4dc')))
p.add_room(LIVING, lambda col, row: PLANKS, paint(len(LIVING) * T, rgb('#d9cdb8')))
p.add_room(KITCHEN, lambda col, row: WARM_TILE, kitchen_wall)
p.add_room(OFFICE, lambda col, row: PLANKS, paint(len(OFFICE) * T, rgb('#c3cfc6')))
for col in WALLS:
    p.door(col, DOORS, lambda col, row: PLANKS)
p.frame({1: '#4c4858', 2: '#8f8a9c', 3: '#353241', 6: '#353241', 7: '#262330'})

WARM, COOL, PINK, SCREEN, WHITE_LAMP = (1.0, 0.74, 0.44), (0.45, 0.58, 1.0), (1.0, 0.45, 0.80), (0.62, 0.70, 1.0), (0.92, 0.96, 1.0)
POT = (WHITE, GROUT)                                   # на чём в наборе стоят горшки с цветами
PLANT, PLANT_BLUE, PLANT_GOLD = (tile(c, 5, key=POT) for c in (56, 57, 58))
DRAWERS, DRAWERS_DARK = tile(34, 15, key=()), tile(32, 15, key=())
STOOL, WHITE_STOOL = tile(33, 15), tile(58, 15, key=(LAB_BG,))
LOW_DARK, LOW_LIGHT = tile(35, 13, key=()), tile(36, 13, key=())   # низкие полки


def city_light(x, power=0.3, radius=56):
    """Свет города из окна: холодное пятно на полу и чуть розового от вывесок."""
    p.light(x, OY + 26, COOL, power, radius, glow=False)
    p.light(x + 14, OY + 34, PINK, power * 0.45, radius * 0.7, glow=False)


def room_x(cols):
    return p.cell(cols.start, 0)[0]


def standing_lamp(col, row, key, power=0.8):
    x, y = p.put(floor_lamp(), col, row, dy=-1, over=True, key=key)
    p.shining.append((floor_lamp().crop((0, 0, 8, 6)), x, y))
    p.light(x + 4, y + 4, WARM, power, 76, 0.04, 'lamp')


def on_top(img, col, row, dx=0, lift=13):
    """Поставить мелочь на мебель, что уже стоит в клетке."""
    x, y = p.cell(col, row)
    p.hang(img, x + (T - img.size[0]) // 2 + dx, y + T - img.size[1] - lift)


# --- ванная: душ на двоих ---
bx0 = room_x(BATH)
cab_back, cab_glass = shower()
cab_x, cab_y = p.put(cab_back, 0, 0, 2, 2)
p.over('shower-glass', cab_glass, cab_x, cab_y, cab_y + cab_back.size[1] + 2)
p.anim('shower', cab_x, cab_y - 8, [shower(i) for i in range(3)], 150, 5000, when='shower')
wash_y = cab_y + cab_back.size[1] - 6
p.light(cab_x + 16, cab_y + 14, WHITE_LAMP, 0.55, 44, glow=False)                # в кабине свой свет: тех, кто внутри, видно
p.spot('shower', 'wash', [cab_x, cab_y, 32, cab_back.size[1] + 12], {
    'b': {'from': [0, 2], 'x': cab_x + 10, 'y': wash_y, 'dir': DOWN},
    'a': {'from': [1, 2], 'x': cab_x + 21, 'y': wash_y, 'dir': DOWN},
})
p.put(washer(), 2, 0, dy=1)
p.hang(towel(), bx0 + 2 * T + 1, wall_y + 18)
sink = recolor(tile(31, 2, key=()), {rgb('#bc854d'): WHITE, rgb('#a07141'): rgb('#c6d1d1')})
sx, sy = p.put(sink, 3, 0)
p.hang(mirror(), sx + 1, wall_y + 12, shine=True)
p.light(sx + 8, wall_y + 16, WHITE_LAMP, 0.7, 62, 0.03, 'lamp')
p.put(toilet(), 4, 0, dy=-1)
p.put(rug(30, 12, pattern(47, 12, '#6f9fb5', '#cfe6f2'), '#cfe6f2'), 0, 2, 2, 1, dy=-2, walk=True)
p.put(rug(44, 28, pattern(43, 12, '#d9c7a6', '#f1e6cf'), '#f1e6cf'), 1, 6, 3, 2, walk=True)
cx, cy = p.put(topped(tile(50, 15, key=()), candles()), 0, 9, over=True)       # шкафчик с полотенцами, на нём свечи
p.light(cx + 8, cy + 2, WARM, 0.45, 48, 0.2, 'candle')
seat_x, seat_top = p.put(bench(rgb('#f3f6f8'), rgb('#c6d1d1'), rgb('#adadad')), 2, 10, 2, 1, dy=-3)
p.hang(stack(['#db8172', '#ffffff', '#a2cae5']), seat_x + 9, seat_top - 6)     # сложенные полотенца
p.put(WHITE_STOOL, 4, 3, dy=-2)
p.put(tile(51, 6, key=POT), 4, 11, dy=-2, over=True)                           # корзина для белья
p.put(PLANT_BLUE, 0, 11, dy=-2, over=True)

# --- спальня: окно во всю стену, кровать под ним ---
rx = room_x(BEDROOM)
pano_w, pano_h = 108, 38
pano_x, pano_y = rx + (len(BEDROOM) * T - pano_w) // 2, wall_y + 4
p.hang(window(pano_w, pano_h, 20, 4), pano_x, pano_y, shine=True)
p.hang(fairy_lights(pano_w - 4), pano_x + 2, pano_y + 2, shine=True)           # гирлянда вдоль окна
p.light(pano_x + pano_w // 2, OY - 4, WARM, 0.2, 80, glow=False)
for side, flip in ((pano_x - 5, False), (pano_x + pano_w - 6, True)):          # окно открыто: шторы качает
    p.anim(f'curtain-{int(flip)}', side, pano_y - 2, [curtain(0, flip), curtain(1, flip)], 900, -90, lit=True)
p.put(rug(76, 58, pattern(43, 12, '#c9908c', '#e3b9ae'), '#e3b9ae'), 8, 2, 4, 4, dy=-3, walk=True)
bed = double_bed()
bed_x, bed_y = p.put(bed, 9, 0, 2, 3, dy=-8)                                   # изножье — в третьей клетке: на кровать не наступают
COVER_TOP = 13
p.over('bed-cover', bed.crop((0, COVER_TOP, 32, bed.size[1])), bed_x, bed_y + COVER_TOP, bed_y + 34)
p.spot('bed', 'lie', [bed_x, bed_y, 32, bed.size[1]], {
    'b': {'from': [8, 1], 'x': bed_x + 8, 'y': bed_y + 18, 'dir': DOWN},
    'a': {'from': [11, 1], 'x': bed_x + 24, 'y': bed_y + 18, 'dir': DOWN},
})
foot_x, foot_y = p.put(bench(rgb('#efe6d8'), rgb('#d9cdb8'), WOOD['d']), 9, 3, 2, 1, dy=-10)   # банкетка в ногах
p.hang(stack(['#8eaace', '#fffdf9']), foot_x + 15, foot_y - 3)                 # на ней плед
for col in (8, 11):
    nx, ny = p.put(tile(36, 15, key=()), col, 0)
    p.light(nx + 8, ny + 3, WARM, 0.6, 58, 0.05, 'lamp')
p.put(tile(36, 11, 1, 2, key=()), 6, 0)                                       # книжный шкаф
p.put(tile(33, 5), 7, 0, dy=-1)                                               # цветы под окном
p.put(tile(34, 4), 12, 0, dy=-1)
p.put(DRAWERS, 13, 0)
on_top(PLANT_BLUE, 13, 0)
p.put(topped(LOW_DARK, photo()), 6, 2, over=True)                             # полка у стены
p.put(topped(DRAWERS_DARK, PLANT_GOLD), 6, 9, over=True)                      # комод
p.put(topped(DRAWERS_DARK, stack(['#8eaace', '#ffedb5'])), 7, 9, over=True)
p.put(rug(46, 28, pattern(46, 12, '#c9a66b', '#e6cf9c'), '#e6cf9c'), 11, 9, 3, 2, dy=-1, walk=True)   # уголок для чтения
p.put(tile(29, 0), 12, 9, dy=-1)                                              # кресло у торшера
standing_lamp(13, 9, 'bed-lamp', 0.6)
p.put(stack(['#8eaace', '#db8172', '#ffedb5']), 11, 9, dy=-3)                  # книги у кресла
p.put(PLANT, 6, 11, dy=-2, over=True)
p.put(PLANT_GOLD, 13, 11, dy=-2, over=True)
for x in (pano_x + 22, pano_x + 76):
    city_light(x, 0.34, 60)

# --- гостиная: телевизор во всю стену и диван перед ним ---
lx = room_x(LIVING)
screen = tv()
tv_x, tv_y = lx + (len(LIVING) * T - screen.size[0]) // 2, wall_y + 5
p.hang(screen, tv_x, tv_y, shine=True)
p.anim('tv', tv_x + 3, tv_y + 3, [tv(i) for i in range(3)], 1400, -90)
p.light(tv_x + 33, OY + 14, SCREEN, 0.55, 86, 0.25, 'screen')
for col in (17, 18, 19, 20):                                                  # низкая тумба под телевизором
    p.put(DRAWERS, col, 0)
on_top(photo(), 17, 0)
on_top(stack(['#8eaace', '#db8172']), 20, 0)
p.put(tile(35, 9, 1, 2, key=()), 15, 0)
# по сторонам от телевизора стена пустая: там висят двое часов — их рисует сама игра (они идут), см. WALL_CLOCKS в src/game/home/HomeScene.ts
p.put(speaker(), 16, 0, dy=-1)                                               # колонки по сторонам от тумбы
p.put(speaker(), 21, 0, dy=-1)
# Новый год: ёлка в углу у окна гостиной и гирлянда над телевизором
xmas, xmas_lights, (gx, gy) = tree(K)
xt, yt = p.put(xmas, 22, 1, dx=-3, over=True, key='xmas-tree')
p.anim('xmas-lights', xt, yt, xmas_lights, 600, p.oy + 2 * T - 1.5)       # чуть выше самой ёлки: тот, кто перед ней, всё равно поверх
p.light(xt + gx, yt + gy, WARM, 0.4, 46, 0.3, 'candle')
p.anim('garland-tv', tv_x, tv_y - 4, [garland(screen.size[0], f, K) for f in range(2)], 700, -90)
p.put(rug(76, 74, pattern(47, 12, '#c7bca9', '#8597bc'), '#8597bc'), 17, 3, 4, 5, dy=-4, walk=True)


def snacks(img, d):
    bowl(d, 4, 2)
    mug(d, 16, 3, '#db8172')
    mug(d, 23, 3, '#8eaace')
    box(d, 29, 3, 31, 9, rgb('#545454'))                       # пульт


coffee = table(34, 13, 4, WOOD['t'], WOOD['e'], WOOD['d'], gap_legs=(1, 29), things=snacks)
p.put(coffee, 18, 3, 2, 1, dy=3)                                              # столик между диваном и телевизором
p.put(cushion(rgb('#db8172'), rgb('#e06a55')), 17, 3, dy=-2)                   # и подушки, чтобы сидеть на полу
p.put(cushion(rgb('#ffedb5'), rgb('#ffd27a')), 20, 3, dy=-2)
couch, back = sofa()
sofa_x, sofa_y = p.cell(17, 6)[0], p.cell(17, 8)[1] - couch.size[1] - 1
p.base.alpha_composite(couch, (sofa_x, sofa_y))
p.block(17, 6, 4, 2)
p.over('sofa-back', couch.crop((0, back, 64, couch.size[1])), sofa_x, sofa_y + back, sofa_y + couch.size[1] + 1)
lie_x, lie_y = sofa_x + 27, sofa_y + 10
p.spot('sofa', 'couch', [sofa_x, sofa_y - 2, 64, couch.size[1] + 2], {
    # он лежит головой на подушке, она — головой у него на груди: правее и рисуется поверх
    'a': {'from': [19, 5], 'x': lie_x, 'y': lie_y, 'dir': DOWN, 'turn': -90},
    'b': {'from': [18, 5], 'x': lie_x + 10, 'y': lie_y - 1, 'dir': DOWN, 'turn': -90, 'z': 3},
})
standing_lamp(16, 7, 'floor-lamp')
p.put(STOOL, 21, 7, dy=-2)
p.put(tile(29, 7), 21, 4, dy=-1)                                              # кресло сбоку от столика
p.put(rug(60, 28, pattern(46, 12, '#c9a66b', '#e6cf9c'), '#e6cf9c'), 16, 9, 3, 2, dx=6, dy=-1, walk=True)   # уголок с гитарой
p.put(guitar(), 15, 10, dy=-1, over=True, key='guitar')
p.put(tile(29, 6), 16, 10, dy=-1)                                             # кресло
p.put(topped(STOOL, stack(['#8eaace', '#ffedb5']), sink=6), 17, 10, dy=-2, over=True)
p.put(topped(LOW_LIGHT, photo()), 21, 11, dy=-2, over=True)
p.put(topped(LOW_LIGHT, PLANT), 22, 11, dy=-2, over=True)

# --- кухня: белые фасады, стол на двоих, у столешницы можно обняться ---
kx = room_x(KITCHEN)
p.put(tile(31, 0, 1, 2, key=()), 24, 0)
unit = tile(50, 15, key=())
hob = tile(32, 2, key=())
for y in range(7):                                                            # варочная панель — тёмная, как столешница
    for x in range(1, 15):
        if hob.getpixel((x, y))[:3] == WHITE:
            hob.putpixel((x, y), (*rgb('#545454'), 255))
p.put(unit, 25, 0)
p.put(sink, 26, 0)
p.put(hob, 27, 0)
p.put(unit, 28, 0)
p.put(unit, 29, 0)
on_top(fruit(), 25, 0)
on_top(kettle(), 29, 0)
p.hang(window(40, 26, 250, 2), kx + 5, wall_y + 4, shine=True)
city_light(kx + 25, 0.24, 44)
p.hang(hood(), kx + 3 * T, wall_y + 14)
p.hang(tile(33, 6, key=()), kx + 72, wall_y + 5)
p.hang(shelf(['#db8172', '#ffedb5', '#8eaace']), kx + 70, wall_y + 23)
p.light(kx + 60, OY - 4, WARM, 0.55, 70, 0.03, 'lamp')
p.put(rug(78, 12, pattern(46, 12, '#c98f6f', '#e6c29c'), '#e6c29c'), 25, 1, 5, 1, dy=-2, walk=True)   # дорожка вдоль столешницы
hug_y = p.feet(28, 1)[1]
p.spot('hug', 'hug', [p.cell(28, 0)[0], p.cell(28, 0)[1] - 6, 32, 38], {
    'b': {'from': [28, 1], 'x': p.feet(28, 1)[0] + 2, 'y': hug_y, 'dir': RIGHT},
    'a': {'from': [29, 1], 'x': p.feet(29, 1)[0] - 2, 'y': hug_y, 'dir': LEFT},
})
p.put(rug(60, 58, pattern(46, 12, '#c98f6f', '#e6c29c'), '#e6c29c'), 25, 6, 3, 4, walk=True)


def dinner(img, d):
    plate(d, 6, 5)
    plate(d, 31, 5)
    mug(d, 18, 3, '#db8172')
    mug(d, 26, 9, '#8eaace')
    d.ellipse([20, 10, 24, 13], fill=(*rgb('#ffedb5'), 255), outline=(*K, 255))   # свеча
    d.point((22, 9), fill=(*rgb('#ffb45e'), 255))


dining = table(48, 17, 12, WHITE, rgb('#d5e2e2'), rgb('#adadad'), gap_legs=(1, 43), things=dinner)
tx, ty = p.put(dining, 25, 7, 3, 2, over=True, key='table')
p.light(tx + 22, ty + 9, WARM, 0.7, 70, 0.22, 'candle')
for who, col in (('b', 25), ('a', 26)):
    p.put(tile(58, 14, key=(LAB_BG,)), col, 6, dx=8, over=True, key=f'chair-{who}')
p.block(27, 6)
seat_y = ty + 4
p.spot('table', 'sit', [tx, ty - 22, 48, 56], {
    'b': {'from': [24, 6], 'x': OX + 26 * T, 'y': seat_y, 'dir': DOWN},
    'a': {'from': [28, 6], 'x': OX + 27 * T, 'y': seat_y, 'dir': DOWN},
})
p.put(topped(DRAWERS, PLANT_BLUE), 29, 4, over=True)                           # тумба у стены
p.put(topped(LOW_LIGHT, stack(['#db8172', '#ffedb5', '#8eaace'])), 24, 3, over=True)   # полка с кулинарными книгами
p.put(tile(51, 6, key=POT), 24, 11, dy=-2, over=True)                          # ведро
p.put(PLANT_GOLD, 29, 11, dy=-2, over=True)

# --- кабинет: длинный стол на двоих, сидят лицом к нам ---
ox0 = room_x(OFFICE)
DESK_TOP, DESK_LEGS = 18, 12
p.put(rug(84, 60, pattern(44, 12, '#7d9471', '#b5c9a3'), '#b5c9a3'), 31, 3, 6, 4, walk=True)


def gadgets(img, d):
    laptop(d, 10, 6)
    laptop(d, 42, 6)
    mug(d, 2, 5, '#db8172')
    box(d, 56, 3, 61, 9, WHITE)                                # листок с заметками
    d.line([57, 5, 60, 5], fill=(*rgb('#adadad'), 255))
    d.line([57, 7, 59, 7], fill=(*rgb('#adadad'), 255))
    box(d, 29, 11, 34, 13, rgb('#707070'))                     # настольная лампа: подставка и ножка
    d.rectangle([31, 6, 32, 11], fill=(*K, 255))


desk = table(64, DESK_TOP, DESK_LEGS, WOOD['t'], WOOD['e'], WOOD['d'], gap_legs=(0, 30, 60), things=gadgets)
desk_x, desk_y = OX + 32 * T, OY + 6 * T - desk.size[1]
shadow, sd = canvas(64, DESK_LEGS + 1)                                         # под столом темно
sd.rectangle([2, 0, 61, DESK_LEGS], fill=(*INK, 140))
p.base.alpha_composite(shadow, (desk_x, desk_y + desk.size[1] - DESK_LEGS - 1))
p.put(desk, 32, 4, 4, 2, over=True, key='desk', base=3)
lampshade = pixels(['.kkkkkk.', 'kyywwyyk', 'kyyyyyyk', 'kkkkkkkk'], {'k': K, 'y': rgb('#ffedb5'), 'w': rgb('#fffdf9')})
p.hang(lampshade, desk_x + 28, desk_y + 2, shine=True)
work_y, gap_y = desk_y + 4, desk_y + desk.size[1] - 1
for who, col in (('b', 32), ('a', 34)):
    p.put(tile(31, 14), col, 3, dx=8, over=True, key=f'desk-chair-{who}')
p.block(32, 3, 4, 1)
half = {'b': [desk_x, desk_y, 32, desk.size[1]], 'a': [desk_x + 32, desk_y, 32, desk.size[1]]}
p.spot('under', 'peek', [desk_x, desk_y, 64, desk.size[1]], {
    # выглядывает из-под той половины стола, за которой сидит второй
    'b': {'from': [35, 6], 'x': desk_x + 48, 'y': gap_y, 'dir': DOWN, 'sink': 4},
    'a': {'from': [32, 6], 'x': desk_x + 16, 'y': gap_y, 'dir': DOWN, 'sink': 4},
}, needs='desk', zone={'a': half['b'], 'b': half['a']})
p.spot('desk', 'work', [desk_x, desk_y - 20, 64, desk.size[1] + 20], {
    'b': {'from': [31, 3], 'x': desk_x + 16, 'y': work_y, 'dir': DOWN},
    'a': {'from': [36, 3], 'x': desk_x + 48, 'y': work_y, 'dir': DOWN},
}, open='desktop')
for lx0 in (desk_x + 16, desk_x + 48):
    p.light(lx0, desk_y + 2, SCREEN, 0.3, 28, 0.1, 'screen')
p.light(desk_x + 32, desk_y + 3, WARM, 0.6, 64, 0.03, 'lamp')                     # настольная лампа: лица сидящих не в тени
p.put(tile(35, 9, 1, 2, key=()), 31, 0)
p.put(tile(36, 9, 1, 2, key=()), 32, 0)
p.put(LOW_LIGHT, 33, 0)                                                       # полки под окном: принтер и цветы
on_top(printer(), 33, 0)
p.put(LOW_DARK, 34, 0)
on_top(PLANT_GOLD, 34, 0)
p.put(tile(34, 5), 35, 0, dy=-1)
p.hang(window(44, 28, 330, 2), ox0 + 38, wall_y + 6, shine=True)
city_light(ox0 + 60, 0.26, 48)
p.hang(pinboard(), ox0 + 86, wall_y + 8)
p.put(DRAWERS_DARK, 37, 0)
on_top(PLANT, 37, 0)
standing_lamp(36, 0, 'office-lamp', 0.75)
p.put(rug(62, 26, pattern(46, 12, '#d9cdb8', '#f3efe8'), '#f3efe8'), 32, 10, 4, 1, dy=4, walk=True)   # уголок для перерывов
p.put(tile(27, 12, 2, 1), 32, 10, 2, 1, dy=-1)                                # диванчик
p.put(topped(STOOL, cup('#db8172'), sink=5), 34, 10, dy=-2, over=True)
p.put(whiteboard(), 36, 9, 2, 1, dy=-1, over=True, key='whiteboard')
standing_lamp(31, 10, 'break-lamp', 0.55)
p.put(PLANT_GOLD, 37, 11, dy=-2, over=True)

# куда человечек ходит сам, когда им никто не управляет
WANDER = [[2, 3], [3, 8], [7, 3], [12, 3], [9, 7], [11, 10], [16, 2], [22, 2], [19, 9], [21, 9], [15, 5],
          [25, 2], [27, 3], [28, 10], [26, 10], [34, 1], [36, 8], [33, 8]]
p.finish(spawn={'a': [20, 5], 'b': [17, 5]}, wander=WANDER, debug=DEBUG, out=DEBUG if DRAFT else None)
