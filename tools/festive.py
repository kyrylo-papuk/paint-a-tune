# Новогоднее для обоих мест: ёлка с огоньками и подарками, гирлянда, носки на камин.
# Ёлка — ель из «isaiah658's Pixel Pack #2» (art/packs/, CC0) без травы под ней; звезда, шарики, огоньки и подарки дорисованы
# в цветах набора. Подключают tools/home_build.py и tools/city_build.py.
import os

from PIL import Image, ImageDraw

from homekit import PACKS, pixels, rgb

GRASS = {(28, 195, 86), (34, 216, 89), (51, 238, 117)}         # трава под елью в наборе: внутри самой ели этих цветов нет
NEEDLES = {(5, 125, 49), (51, 196, 49), (4, 99, 42)}
GOLD, GOLD_D, WHITE = rgb('#ffd84a'), rgb('#d9a520'), rgb('#fffaf0')
RED, RED_D, BLUE, BLUE_D, GREEN, GREEN_D = rgb('#e0453a'), rgb('#a8302b'), rgb('#4f86d9'), rgb('#355fa8'), rgb('#3aa35a'), rgb('#2a7a43')
BULBS = [rgb('#ffe066'), rgb('#ff5c8a'), rgb('#4fd8ff'), rgb('#ff9b3d')]   # жёлтый, розовый, голубой, оранжевый: на светлом камне пастель теряется
W, H, TX, TY = 22, 38, 3, 6          # картинка ёлки и где в ней сама ель (16×32 из набора)

# шарики и огоньки — точки на хвое ели (x, y — в клетках ели); что попало не на хвою, проверка ниже не пропустит
BALLS = [((4, 6), RED), ((11, 7), GOLD), ((6, 10), BLUE), ((3, 12), GOLD), ((12, 12), RED), ((8, 15), RED), ((2, 16), BLUE),
         ((13, 13), GOLD), ((5, 19), RED), ((10, 20), BLUE), ((2, 21), GOLD), ((13, 21), RED), ((7, 23), GOLD)]
LIGHTS = [(8, 3), (6, 7), (10, 9), (4, 11), (9, 12), (6, 14), (12, 15), (4, 18), (9, 18), (7, 21), (12, 23), (2, 23)]


def _pine():
    sheet = Image.open(os.path.join(PACKS, 'isaiah658-pixel-pack-2', 'Tileset.png')).convert('RGBA')
    pine = sheet.crop((32, 16, 48, 48))
    px = pine.load()
    for y in range(32):
        for x in range(16):
            if px[x, y][:3] in GRASS:
                px[x, y] = (0, 0, 0, 0)
    for (x, y), _ in BALLS:
        assert px[x, y][:3] in NEEDLES, f'шарик не на хвое: {x}, {y}'
    for x, y in LIGHTS:
        assert px[x, y][:3] in NEEDLES, f'огонёк не на хвое: {x}, {y}'
    return pine


def _gift(w, h, body, shade, ribbon, k):
    """Коробка с лентой крест-накрест и бантиком сверху."""
    img = Image.new('RGBA', (w, h + 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    mid = w // 2
    d.rectangle((0, 2, w - 1, h + 1), fill=(*k, 255))
    d.rectangle((1, 3, w - 2, h), fill=(*body, 255))
    d.line((1, h, w - 2, h), fill=(*shade, 255))                         # тень у пола
    d.line((mid, 3, mid, h), fill=(*ribbon, 255))
    d.line((1, 3 + (h - 3) // 2, w - 2, 3 + (h - 3) // 2), fill=(*ribbon, 255))
    for x, y in ((mid - 2, 1), (mid - 1, 2), (mid + 1, 2), (mid + 2, 1), (mid - 2, 0), (mid + 2, 0)):
        img.putpixel((x, y), (*ribbon, 255))
    return img


def tree(k):
    """Ёлка: (картинка, кадры огоньков, где у неё свет). k — цвет контура места."""
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse((1, H - 4, W - 2, H - 1), fill=(32, 23, 41, 70))          # мягкая тень на полу
    img.alpha_composite(_pine(), (TX, TY))
    for (x, y), color in BALLS:
        img.putpixel((TX + x, TY + y), (*color, 255))
    star = pixels([
        '...k...',
        '..kyk..',
        'kkyyykk',
        '.kywyk.',
        '.kyyyk.',
        'kyk.kyk',
        '.k...k.',
    ], {'k': k, 'y': GOLD, 'w': WHITE})
    img.alpha_composite(star, (TX + 4, 0))
    img.alpha_composite(_gift(9, 6, RED, RED_D, GOLD, k), (0, H - 9))
    img.alpha_composite(_gift(7, 5, BLUE, BLUE_D, WHITE, k), (W - 7, H - 8))
    img.alpha_composite(_gift(6, 4, GREEN, GREEN_D, RED, k), (8, H - 6))
    frames = []
    for f in range(3):                                                   # огоньки перебегают: в каждом кадре горят две трети
        frame = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        for i, (x, y) in enumerate(LIGHTS):
            if (i + f) % 3:
                frame.putpixel((TX + x, TY + y), (*BULBS[(i + f) % len(BULBS)], 255))
        frame.putpixel((TX + 7, 3), (*(WHITE if f % 2 else GOLD), 255))   # и звезда то вспыхивает, то нет
        frames.append(frame)
    return img, frames, (TX + 8, TY + 14)


def garland(width, frame, k, span=22):
    """Гирлянда на провисающем проводе: лампочки четырёх цветов, через кадр загораются соседние."""
    img = Image.new('RGBA', (width, 5), (0, 0, 0, 0))
    for x in range(width):
        y = round(2 * (1 - abs((x % span) / (span / 2) - 1)))
        img.putpixel((x, y), (*k, 255))
        if x % 4 == 2:
            n = x // 4
            on = (n + frame) % 2 == 0
            color = BULBS[n % len(BULBS)]
            lamp = color if on else tuple(c // 2 + 30 for c in color)
            img.putpixel((x, y + 1), (*lamp, 255))
            img.putpixel((x, y + 2), (*lamp, 255 if on else 180))
    return img


def stocking(body, cuff, k):
    """Носок для подарков на камин."""
    return pixels([
        'kkkkk..',
        'kwwwk..',
        'kwwwk..',
        'kbbbk..',
        'kbbbk..',
        'kbbbkk.',
        'kbbbbbk',
        'kbbbbbk',
        '.kkkkk.',
    ], {'k': k, 'w': cuff, 'b': body})
