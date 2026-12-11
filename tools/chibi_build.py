# Делает из готовых человечков набора «Ninja Adventure» (CC0) нас двоих и собирает мелочи для квартиры.
#   a — он: тёмно-русая чёлка, очки, голубые глаза, тёмное худи     (основа — Villager4)
#   b — она: длинные чёрные волосы с чёлкой, светлая кожа, белый верх (основа — Princess, без банта)
# Получается: src/assets/home/chibi-a.png и chibi-b.png — по 4 строки (вниз, вверх, влево, вправо),
# в строке 4 кадра шага (первый — стоит) и пятый — с закрытыми глазами (сон, поцелуй);
# src/assets/home/bits.png — облачка-эмоции, сердечки, кот, пар и значки для кнопок; их места записываются в src/game/home/bits.json.
# Запуск: python tools/chibi_build.py [папка для проверочных картинок]
import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NA = os.path.join(ROOT, 'art', 'packs', 'ninja-adventure')
OUT = os.path.join(ROOT, 'src', 'assets', 'home')
OUT_JSON = os.path.join(ROOT, 'src', 'game', 'home', 'bits.json')
DEBUG = sys.argv[1] if len(sys.argv) > 1 else None
F = 16


def rgb(text):
    return tuple(int(text[i:i + 2], 16) for i in (1, 3, 5))


INK_OLD, INK = rgb('#141b1b'), rgb('#201729')      # контур набора -> самый тёмный цвет комнаты, чтобы человечки не «выпадали» из неё
V4 = Image.open(os.path.join(NA, 'Villager4', 'SpriteSheet.png')).convert('RGBA')
PR = Image.open(os.path.join(NA, 'Princess', 'SpriteSheet.png')).convert('RGBA')

# цвета основы -> наши
HIM = {
    rgb('#f1c471'): rgb('#dcb565'), rgb('#d78b4a'): rgb('#ab7d42'),      # волосы: тёмно-русые
    rgb('#ef914f'): rgb('#f2caa6'), rgb('#d14b34'): rgb('#d9997a'),      # кожа
    rgb('#e0394c'): rgb('#4c4b68'), rgb('#8f3e56'): rgb('#34334a'),      # худи
    rgb('#8d977f'): rgb('#5b5f7c'), rgb('#abc2bc'): rgb('#8087a6'),      # шорты
}
HER = {
    rgb('#3b3643'): rgb('#2a2338'), rgb('#4e484a'): rgb('#43395a'),      # волосы: чёрные с лиловым отливом
    rgb('#a3754e'): rgb('#f6d2b3'), rgb('#965340'): rgb('#dea387'),      # кожа
    rgb('#f1c471'): rgb('#f7f3ee'), rgb('#d78b4a'): rgb('#cfc8de'),      # белый верх
    rgb('#8d977f'): rgb('#37344a'), rgb('#abc2bc'): rgb('#575470'),      # чёрные шорты
}
RIBBON = rgb('#e0394c')
SKIN_HIM, SKIN_HER = {rgb('#ef914f'), rgb('#d14b34')}, {rgb('#a3754e'), rgb('#965340')}
HAIR_HER_LIGHT = rgb('#4e484a')
LENS, RIM, IRIS = rgb('#cfe8f4'), rgb('#3d4057'), rgb('#2f5fb5')


def frame(sheet, direction, step):
    return sheet.crop((direction * F, step * F, direction * F + F, step * F + F))


def grid(img):
    px = img.load()
    return [[px[x, y] for x in range(F)] for y in range(F)]


def no_ribbon(girl, boy):
    """Убрать бант: в строках, где он есть, форма головы берётся у мальчика (головы у них одинаковые), а цвет — её волос."""
    g, b = grid(girl), grid(boy)
    out = girl.copy()
    px = out.load()
    for y in range(6):
        has_ribbon = any(p[3] and p[:3] == RIBBON for p in g[y])
        bump = any(p[3] for p in g[y]) and not any(p[3] for p in b[y])
        if not (has_ribbon or bump):
            continue
        for x in range(F):
            r, gg, bb, a = b[y][x]
            px[x, y] = (0, 0, 0, 0) if not a else (*INK_OLD, 255) if (r, gg, bb) == INK_OLD else (*HAIR_HER_LIGHT, 255)
    return out


def eyes(img, skin):
    """Глаза: тёмные точки внутри лица, не связанные с контуром. Возвращает список глаз, каждый — список пикселей."""
    px = img.load()
    ink = lambda x, y: 0 <= x < F and 0 <= y < F and px[x, y][3] and px[x, y][:3] == INK_OLD
    clear = lambda x, y: not (0 <= x < F and 0 <= y < F) or px[x, y][3] == 0
    seen, found = set(), []
    for y in range(F):
        for x in range(F):
            if not ink(x, y) or (x, y) in seen:
                continue
            part, stack, edge = [], [(x, y)], False
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                part.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if clear(nx, ny):
                        edge = True
                    elif ink(nx, ny) and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            touches_skin = any(px[nx, ny][3] and px[nx, ny][:3] in skin for cx, cy in part for nx, ny in ((cx + 1, cy), (cx - 1, cy)) if 0 <= nx < F)
            # глаза — только на лице: ниже одиннадцатой строки такие же тёмные точки бывают у рук
            if not edge and touches_skin and len(part) <= 4 and min(cy for _, cy in part) >= 5 and max(cy for _, cy in part) <= 10:
                found.append(part)
    return found


def close_eyes(img, skin, tone):
    """Закрытые глаза: от каждого глаза остаётся нижняя чёрточка."""
    out = img.copy()
    px = out.load()
    for part in eyes(img, skin):
        low = max(y for _, y in part)
        xs = [x for x, y in part if y == low]
        for x, y in part:
            if y != low:
                px[x, y] = (*tone, 255)
        side = -1 if sum(xs) / len(xs) < 7.5 else 1          # чёрточка чуть длиннее — в сторону от носа
        nx = (min(xs) if side < 0 else max(xs)) + side
        if len(xs) < 2 and 0 <= nx < F and px[nx, low][3] and px[nx, low][:3] in skin:
            px[nx, low] = (*INK_OLD, 255)
    return out


def glasses(img, direction, closed):
    """Очки и голубые глаза: светлые стёкла по бокам от глаза, перемычка между глазами (спереди) или дужка к уху (сбоку)."""
    found = [] if direction == 1 else eyes(img, SKIN_HIM)   # со спины лица не видно
    out = img.copy()
    px = out.load()
    skin = lambda x, y: 0 <= x < F and px[x, y][3] and px[x, y][:3] in SKIN_HIM
    for part in found:
        ys = sorted({y for _, y in part})
        x = part[0][0]
        for y in ys:
            # закрытый глаз за стеклом — тёмная чёрточка понизу
            px[x, y] = (*IRIS, 255) if not closed else (*INK_OLD, 255) if y == ys[-1] else (*rgb('#ef914f'), 255)
            for nx in (x - 1, x + 1):
                if skin(nx, y):
                    px[nx, y] = (*LENS, 255)
    if direction == 0 and len(found) == 2:                  # лицом к нам: перемычка
        xs = sorted(p[0][0] for p in found)
        top = min(y for part in found for _, y in part)
        for x in range(xs[0] + 2, xs[1] - 1):
            if skin(x, top):
                px[x, top] = (*RIM, 255)
    elif direction in (2, 3) and found:                     # в профиль: дужка уходит к волосам
        x, top = found[0][0][0], min(y for _, y in found[0])
        step = 1 if direction == 2 else -1
        for nx in (x + 2 * step, x + 3 * step):
            if skin(nx, top):
                px[nx, top] = (*RIM, 255)
    return out


def paint(img, table):
    out = img.copy()
    px = out.load()
    for y in range(F):
        for x in range(F):
            r, g, b, a = px[x, y]
            if not a:
                continue
            c = (r, g, b)
            px[x, y] = (*(INK if c == INK_OLD else table.get(c, c)), a)
    return out


def sheet(who):
    """Лист человечка: строки — вниз, вверх, влево, вправо; столбцы — 4 кадра шага и кадр с закрытыми глазами."""
    out = Image.new('RGBA', (5 * F, 4 * F), (0, 0, 0, 0))
    for direction in range(4):
        for step in range(5):
            src_step = 0 if step == 4 else step
            if who == 'a':
                f = paint(glasses(frame(V4, direction, src_step), direction, step == 4), HIM)
            else:
                f = no_ribbon(frame(PR, direction, src_step), frame(V4, direction, src_step))
                if step == 4:
                    f = close_eyes(f, SKIN_HER, rgb('#a3754e'))
                f = paint(f, HER)
            out.paste(f, (step * F, direction * F))
    return out


os.makedirs(OUT, exist_ok=True)
people = {who: sheet(who) for who in ('a', 'b')}
for who, img in people.items():
    img.save(os.path.join(OUT, f'chibi-{who}.png'), optimize=True)

# ---------- мелочи: облачка-эмоции, сердечки, кот ----------
def ink(img):
    out = img.convert('RGBA')
    px = out.load()
    for y in range(out.size[1]):
        for x in range(out.size[0]):
            r, g, b, a = px[x, y]
            if a and (r, g, b) == INK_OLD:
                px[x, y] = (*INK, a)
    return out


def heart(fill, edge):
    art = ['.ee.ee.', 'efFefFe', 'efffffe', 'efffffe', '.efffe.', '..efe..', '...e...']
    img = Image.new('RGBA', (7, 7), (0, 0, 0, 0))
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            if ch == 'e':
                img.putpixel((x, y), (*edge, 255))
            elif ch == 'f':
                img.putpixel((x, y), (*fill, 255))
            elif ch == 'F':
                img.putpixel((x, y), (255, 236, 240, 255))
    return img


EMOTES = {'heart': 27, 'zzz': 28, 'smile': 11, 'happy': 6, 'wow': 21, 'ask': 23, 'dots': 20, 'star': 29, 'sad': 13}
cat = Image.open(os.path.join(NA, 'CatWhite', 'SpriteSheet.png')).convert('RGBA')
bits = {name: ink(Image.open(os.path.join(NA, 'Emote', f'emote{n}.png'))) for name, n in EMOTES.items()}
# кот — чёрно-белый, как на большой картинке комнаты: серое у кота из набора становится чёрным, мордочка и грудка остаются белыми
TUXEDO = {rgb('#9ba7aa'): rgb('#3a3350'), rgb('#4e484a'): rgb('#2a2338')}
for name, x in (('cat-sit', 0), ('cat-up', 17)):       # на листе два кадра по 17 точек шириной
    part = ink(cat.crop((x, 0, x + 17, 15)))
    px = part.load()
    for yy in range(part.size[1]):
        for xx in range(part.size[0]):
            r, g, b, a = px[xx, yy]
            if a and (r, g, b) in TUXEDO:
                px[xx, yy] = (*TUXEDO[(r, g, b)], a)
    bits[name] = part
bits['love'] = heart(rgb('#ff6f91'), rgb('#8f2d4c'))
bits['love-small'] = heart(rgb('#ffa3b8'), rgb('#b0506a')).crop((1, 1, 6, 6))

# значки для кнопок квартиры — тоже точками: эмодзи на каждом телефоне свои, а на части устройств они и вовсе чёрно-белые


def icon(art, colors):
    img = Image.new('RGBA', (len(art[0]), len(art)), (0, 0, 0, 0))
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            if ch != '.':
                img.putpixel((x, y), (*colors[ch], 255))
    return img


bits['kiss'] = icon(['...ooo...ooo...',
                     '.oorrrooorrroo.',
                     'orrrllrrrllrrro',
                     'odddddddddddddo',
                     '.orrrrrrrrrrro.',
                     '..orrrlllrrro..',
                     '...oorrrrroo...',
                     '.....ooooo.....'],
                    {'o': rgb('#4f1233'), 'r': rgb('#ec4d83'), 'l': rgb('#ffa6c3'), 'd': rgb('#7a1240')})
bits['bed'] = icon(['oo.............',
                    'owo............',
                    'owoooo.........',
                    'owoPPPooooooooo',
                    'owoPPPobbbbbbbo',
                    'owooooBBbbbbbbo',
                    'owbbbbbbbbbbbbo',
                    'owwwwwwwwwwwwwo',
                    'ooooooooooooooo',
                    'owo.........owo',
                    'ooo.........ooo'],
                   {'o': INK, 'w': rgb('#b98352'), 'P': rgb('#fff6f1'), 'b': rgb('#9a7fe0'), 'B': rgb('#cdbcf7')})
bits['frame'] = icon(['ooooooooooooo',      # картина на стене — «вернуться в картинку комнаты»
                      'owwwwwwwwwwwo',
                      'ownnnnnnyynwo',
                      'ownnnnnnynnwo',
                      'ownsnnnnnnnwo',
                      'ownnnnnnnsnwo',
                      'ownnngnnnnnwo',
                      'owngggggnggwo',
                      'owgggggggggwo',
                      'owwwwwwwwwwwo',
                      'ooooooooooooo'],
                     {'o': INK, 'w': rgb('#c9955c'), 'n': rgb('#3b3f8f'), 'y': rgb('#ffe9a6'), 's': rgb('#cfd6ff'), 'g': rgb('#1f2350')})
bits['city'] = icon(['......ooo....',      # ночной город — «поехали в городскую квартиру»
                     '......oyo....',
                     '.ooo..obo....',
                     '.oyo..oyo.ooo',
                     '.obo..obo.oyo',
                     '.oyooooyo.obo',
                     '.oboyboboooyo',
                     '.oyobyoyoyobo',
                     '.oboyboboboyo',
                     '.oyobyoyoyobo',
                     'ooooooooooooo'],
                    {'o': INK, 'y': rgb('#ffe9a6'), 'b': rgb('#4a4fa8')})
bits['house'] = icon(['......o......',     # домик с трубой — «поехали за город»
                      '.....oro..oo.',
                      '....orrro.oo.',
                      '...orrrrroo..',
                      '..orrrrrrro..',
                      '.orrrrrrrrro.',
                      'ooooooooooooo',
                      '.owwwwwwwwwo.',
                      '.owyywwoowwo.',
                      '.owyywwodwwo.',
                      '.ooooooooooo.'],
                     {'o': INK, 'r': rgb('#c2604a'), 'w': rgb('#e9cfa6'), 'y': rgb('#ffe9a6'), 'd': rgb('#8a553f')})

atlas = Image.new('RGBA', (sum(img.size[0] + 1 for img in bits.values()), max(img.size[1] for img in bits.values())), (0, 0, 0, 0))
frames, x = {}, 0
for name, img in bits.items():
    atlas.paste(img, (x, 0))
    frames[name] = [x, 0, img.size[0], img.size[1]]
    x += img.size[0] + 1
atlas.save(os.path.join(OUT, 'bits.png'), optimize=True)
with open(OUT_JSON, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(frames, f, separators=(',', ':'))
    f.write('\n')
print('people', people['a'].size, 'bits', atlas.size, len(frames))

if DEBUG:
    os.makedirs(DEBUG, exist_ok=True)
    k = 10
    view = Image.new('RGBA', (5 * F * k * 2 + 30, 4 * F * k + 20 + 20 * k), (148, 120, 92, 255))
    for i, who in enumerate(('a', 'b')):
        img = people[who]
        view.alpha_composite(img.resize((img.size[0] * k, img.size[1] * k), Image.NEAREST), (10 + i * (5 * F * k + 10), 10))
    view.alpha_composite(atlas.resize((atlas.size[0] * 6, atlas.size[1] * 6), Image.NEAREST), (10, 4 * F * k + 20))
    view.convert('RGB').save(os.path.join(DEBUG, 'chibi.png'))
