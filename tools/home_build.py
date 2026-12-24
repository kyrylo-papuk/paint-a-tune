# Собирает загородный домик «вид сверху» из готовых пиксельных наборов (art/packs/, оба — CC0):
#   комната и мебель — «Zelda-like tilesets and sprites» (ArMM1998), подушка у камина — «Ninja Adventure» (Pixel-Boy и AAA).
# Сам конструктор — в tools/homekit.py; здесь только то, как обставлен домик. Человечков, кота и облачка делает tools/chibi_build.py.
# Запуск: python tools/home_build.py [папка для проверочных картинок]
import os
import sys

from PIL import Image

from festive import garland, stocking, tree
from homekit import DOWN, INK, PACKS, Place, T, UP, cut, pixels, recolor, rgb

DEBUG = sys.argv[1] if len(sys.argv) > 1 else None
COLS, ROWS = 26, 12
WALLS = (7, 18)             # столбцы-перегородки между комнатами
DOORS = range(5, 9)         # строки, где в перегородках проём

inner = Image.open(os.path.join(PACKS, 'armm1998-interior', 'Inner.png')).convert('RGBA')
things = Image.open(os.path.join(PACKS, 'armm1998-interior', 'objects.png')).convert('RGBA')
futon = Image.open(os.path.join(PACKS, 'ninja-adventure', 'tileset_bed.png')).convert('RGBA')
p = Place('village', COLS, ROWS)
FACE, OX, OY = p.face, p.ox, p.oy

SPRITES = {
    'bed': (320, 16, 32, 47), 'table': (160, 16, 48, 50), 'table_cloth': (208, 16, 48, 50),
    'window': (147, 72, 26, 18), 'pic_stars': (226, 0, 28, 15), 'pic_land': (258, 0, 28, 15), 'pic_small': (145, 8, 14, 13),
    'pic_fall': (177, 69, 14, 19), 'pic_girl': (33, 169, 14, 13), 'pic_food': (49, 169, 14, 13), 'pic_map': (65, 169, 14, 13),
    'chair_front': (241, 71, 15, 33), 'chair_back': (273, 77, 15, 27),
    'rug': (1, 113, 46, 47), 'cupboard': (97, 146, 47, 46), 'sideboard': (161, 113, 47, 45), 'bench': (225, 144, 46, 16),
    'oven': (193, 160, 30, 47), 'dresser': (1, 194, 47, 46), 'bookshelf': (49, 192, 47, 32), 'wardrobe': (96, 195, 32, 56),
    'plant_tall': (128, 195, 15, 29), 'plant': (178, 177, 13, 15), 'pot': (162, 180, 13, 12), 'flower': (180, 161, 9, 13), 'flower_blue': (148, 194, 9, 12),
    'plates': (131, 130, 11, 12), 'teaset': (145, 133, 14, 9), 'dishes': (148, 147, 10, 11), 'book': (212, 149, 9, 7), 'bottles': (163, 100, 11, 11),
    'bottles2': (148, 167, 8, 8), 'cups': (164, 170, 9, 4), 'plate': (178, 101, 12, 9), 'bowl': (226, 101, 12, 9),
    'candle_bowl': (148, 182, 10, 8), 'stone': (81, 97, 46, 46),
}
S = {name: cut(inner, *rect) for name, rect in SPRITES.items()}
FLOOR_TOP, FLOOR, FLOOR_BOT, CHECKER, BRICK = (inner.crop((x, y, x + 16, y + 16)) for x, y in ((0, 48), (0, 64), (0, 80), (0, 0), (0, 16)))
S['chest'] = cut(things, 144, 0, 32, 24)
S['jar'], S['jar2'] = cut(things, 208, 0, 16, 16), cut(things, 224, 0, 16, 16)
S['book_stand'], S['book_open'] = cut(things, 240, 0, 16, 16), cut(things, 288, 0, 16, 16)
# подушка для двоих у камина: из набора с человечками, в цветах домика
S['cushion'] = recolor(cut(futon, 32, 129, 32, 15), {rgb('#141b1b'): INK, rgb('#f1c471'): rgb('#d9a3a8'), rgb('#d78b4a'): rgb('#a8707a'), rgb('#f2eaf1'): rgb('#f3e3df')})

# ---------- то, чего в наборах нет: рисуем в тех же цветах ----------
WOOD = {'a': rgb('#885040'), 'b': rgb('#a87848'), 'c': rgb('#603038'), 'k': INK, 'p': rgb('#563a3f'), 'y': rgb('#ffd98a'), 'w': rgb('#fff4cf')}


def night_window():
    """Окно из набора, но за стеклом ночь: тёмно-синее небо и отблеск луны."""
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
    return pixels([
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
    ], {'k': INK, 's': rgb('#3a4a8c'), 'p': rgb('#ff8fb8'), 'g': rgb('#707888'), 'd': rgb('#505060')})


def lamp():
    """Настольная лампа с тёплым абажуром."""
    return pixels(['..kkkk..', '.kyyyyk.', 'kyywwyyk', 'kyyyyyyk', '.kkkkkk.', '...kk...', '...kk...', '..kaak..', '.kaaaak.'], WOOD)


def sconce():
    """Свеча на стене: подставка и огонёк."""
    return pixels(['..f..', '.fyf.', '.fyf.', '..w..', '..w..', 'kbbbk', '.kbk.'],
                  {'k': INK, 'f': rgb('#ffb347'), 'y': rgb('#fff1b0'), 'w': rgb('#ebedef'), 'b': rgb('#885040')})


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
    """Торшер у скамьи."""
    return pixels(['..kkkk..', '.kyyyyk.', 'kyywwyyk', 'kyyyyyyk', 'kyyyyyyk', 'kkkkkkkk'] + ['...pp...'] * 15
                  + ['..kaak..', '.kaaaak.', 'kkkkkkkk', '.ssssss.'], WOOD)


def firewood():
    """Поленница у камина."""
    return pixels([
        '..kkkk..kkkk..',
        '.kbbbbkkbbbbk.',
        '.kbaabkkbaabk.',
        'kkkkkkkkkkkkkk',
        'kbbbbkbbbbkbbk',
        'kbaabkbaabkbak',
        'kbaabkbaabkbak',
        'kkkkkkkkkkkkkk',
        '.ssssssssssss.',
    ], WOOD)


def fireplace():
    """Печь из набора с разожжённым огнём (в наборе это две картинки: печь и её топка с пламенем) — и второй кадр пламени."""
    box = inner.crop((161, 192, 191, 208))          # топка с огнём и отсветом на полу
    out = Image.new('RGBA', (30, 48), (0, 0, 0, 0))
    out.paste(S['oven'], (0, 0))
    out.alpha_composite(box, (0, 32))
    flames = box.crop((0, 0, 30, 15))
    return out, [flames, flames.transpose(Image.FLIP_LEFT_RIGHT)]   # топка симметрична, поэтому зеркало — это «качнувшееся» пламя


def plaster(width, tint):
    """Стена с побелкой и деревянными панелями понизу: один цвет штукатурки на комнату."""
    img = Image.new('RGBA', (width, FACE), (*tint, 255))
    px = img.load()
    dark = tuple(int(c * 0.9) for c in tint)
    for _ in range(width * FACE // 26):          # лёгкая неровность побелки
        px[p.rnd.randrange(width), p.rnd.randrange(2, FACE - 13)] = (*dark, 255)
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


def bricks(width):
    """Кирпичная стена кухни — с тем же карнизом и плинтусом, что у остальных стен."""
    img = Image.new('RGBA', (width, FACE))
    for x in range(0, width, T):
        for y in range(0, FACE, T):
            img.paste(BRICK, (x, y))
    for x in range(width):
        img.putpixel((x, 0), (*rgb('#563a3f'), 255))
        img.putpixel((x, FACE - 1), (*rgb('#563a3f'), 255))
    return img


# ---------- комнаты: кухня, гостиная, спальня ----------
planks = lambda col, row: FLOOR_TOP if row == 0 else FLOOR_BOT if row == ROWS - 1 else FLOOR
KITCHEN, LIVING, BEDROOM = range(0, 7), range(8, 18), range(19, 26)
p.add_room(KITCHEN, lambda col, row: CHECKER, bricks(len(KITCHEN) * T))
p.add_room(LIVING, planks, plaster(len(LIVING) * T, rgb('#cfb191')))
p.add_room(BEDROOM, planks, plaster(len(BEDROOM) * T, rgb('#c8b8c4')))
for col in WALLS:
    p.door(col, DOORS, lambda col, row: FLOOR)
p.frame({1: '#79584f', 2: '#94785c', 3: '#563a3f', 6: '#563a3f', 7: '#302c34'})   # тот же рисунок линий, что у стен в наборе

WARM, CANDLE, MOON, SCREEN = (1.0, 0.70, 0.40), (1.0, 0.74, 0.46), (0.50, 0.62, 1.0), (0.75, 0.62, 1.0)
wall_y = p.wall_y
top = OY - 20          # где стоит посуда на шкафах: их крышки на этой высоте


def candle(x, y, power=0.6, radius=58):
    """Свеча на стене: x, y — огонёк."""
    p.hang(sconce(), x - 2, y - 2, shine=True)
    p.light(x, y, CANDLE, power, radius, 0.3, 'candle')


# --- кухня ---
kx = p.cell(0, 0)[0]
p.put(S['cupboard'], 0, 0, 3)
p.put(S['sideboard'], 3, 0, 3)
for name, dx in (('plates', 5), ('teaset', 22), ('bottles', 53), ('bowl', 68), ('flower', 84)):
    p.hang(S[name], kx + dx, top - S[name].size[1] - (3 if name == 'flower' else 0))
p.hang(S['pic_food'], p.cell(6, 0)[0] + 1, wall_y + 7)
p.hang(S['dishes'], p.cell(6, 0)[0] + 3, wall_y + 26)
p.put(S['pot'], 6, 0, dy=-1)
candle(kx + 47, wall_y + 9, 0.5, 54)
# стол накрыт на двоих; два стула стоят рядом, по одну его сторону — сидим плечом к плечу, лицом в комнату
table = S['table_cloth'].copy()
for name, dx, dy in (('plate', 8, 8), ('plate', 28, 8), ('teaset', 17, 22), ('bottles2', 37, 21), ('candle_bowl', 19, 10), ('cups', 5, 24)):
    table.alpha_composite(S[name], (dx, dy))
tx, ty = p.put(table, 2, 5, 3, 3, over=True, key='table')
p.light(tx + 24, ty + 12, CANDLE, 0.78, 78, 0.25, 'candle')
seat_y = p.feet(0, 4)[1] + 4                           # сидят чуть ближе к столу: край скатерти прикрывает колени
for who, col in (('b', 2), ('a', 3)):
    p.put(S['chair_front'], col, 4, dx=8, over=True, key=f'chair-{who}')
p.block(4, 4)
p.spot('table', 'sit', [tx, ty - 34, 48, 84], {
    'b': {'from': [1, 4], 'x': OX + 3 * T, 'y': seat_y, 'dir': DOWN},
    'a': {'from': [5, 4], 'x': OX + 4 * T, 'y': seat_y, 'dir': DOWN},
})
p.put(S['jar'], 0, 2, dy=-1)
p.put(S['jar2'], 0, 3, dy=-2)
p.put(S['chest'], 5, 10, 2, 1, dy=-2)
p.put(S['plant'], 0, 11, dy=-2, over=True)
p.put(S['flower_blue'], 6, 11, dy=-2, over=True)

# --- гостиная: камин посередине, перед ним ковёр с подушкой ---
lx0 = p.cell(8, 0)[0]
p.put(S['bookshelf'], 8, 0, 3)
# слева от камина стена пустая: там висят двое часов — их рисует сама игра (они идут), см. WALL_CLOCKS в src/game/home/HomeScene.ts
p.hang(S['book_stand'], lx0 + 4, OY - 32 - 13)
p.put(firewood(), 11, 0, dy=-1)
chim_x = p.cell(12, 0)[0] - 7
p.hang(S['stone'], chim_x, wall_y + 1)                # каменная кладка за печью: дымоход
stove, flames = fireplace()
fx0, fy0 = p.put(stove, 12, 0, 2, dy=1)               # +1 — это отсвет на полу под топкой
p.anim('fire', fx0, fy0 + 32, flames, 170, -90)
fire_x, fire_y = fx0 + 15, fy0 + 40
rug_x, rug_y = p.put(S['rug'], 12, 1, 2, 3, dy=8, walk=True)
cush_x, cush_y = rug_x + 7, p.feet(0, 2)[1] - 9
p.hang(S['cushion'], cush_x, cush_y)
p.block(14, 1)                                        # здесь у огня сидит кот
sit_y = p.feet(0, 2)[1]
p.spot('rug', 'sit', [fx0 - 8, fy0, 46, rug_y + 30 - fy0], {
    'b': {'from': [12, 2], 'x': p.feet(12, 2)[0], 'y': sit_y, 'dir': DOWN, 'sink': 2},
    'a': {'from': [13, 2], 'x': p.feet(13, 2)[0], 'y': sit_y, 'dir': DOWN, 'sink': 2},
}, snug=True)

# рабочий стол у окна: два стула, ноутбук — отсюда открывается компьютер
dx0, dy0 = p.put(S['table'], 15, 0, 3, 3, dy=-2)
p.hang(night_window(), dx0 + 11, wall_y + 8, shine=True)
p.hang(laptop(), dx0 + 17, dy0 + 2, shine=True)
p.hang(S['book_open'], dx0 + 2, dy0 + 5)
p.hang(S['cups'], dx0 + 35, dy0 + 9)
p.hang(lamp(), dx0 + 37, dy0 - 5, shine=True)
p.light(dx0 + 41, dy0 - 2, WARM, 0.5, 48, 0.05, 'lamp')
p.light(dx0 + 23, dy0 + 6, SCREEN, 0.34, 30, 0.1, 'screen')
CHAIR_DY = 11                                          # стулья чуть отодвинуты от стола: спинка высокая, а голова сидящего должна быть видна над ней
for who, col in (('b', 15), ('a', 16)):
    chair_top = p.put(S['chair_back'], col, 3, dx=4, dy=CHAIR_DY, walk=True, over=True, key=f'desk-chair-{who}', base=CHAIR_DY + 2)[1]
desk_y = chair_top + 4                                 # сидят так: спинка стула прикрывает спину, голова — над ней, на фоне края стола
p.spot('desk', 'work', [dx0, dy0 - 10, 48, 78], {
    'b': {'from': [15, 3], 'x': p.feet(15, 3)[0] + 4, 'y': desk_y, 'dir': UP},
    'a': {'from': [16, 3], 'x': p.feet(16, 3)[0] + 4, 'y': desk_y, 'dir': UP},
}, open='desktop')

p.put(S['bench'], 11, 9, 3, 1, dy=-3)
lamp_x, lamp_y = p.put(floor_lamp(), 10, 9, dy=-1, over=True, key='floor-lamp')
p.shining.append((floor_lamp().crop((0, 0, 8, 6)), lamp_x, lamp_y))
p.light(lamp_x + 4, lamp_y + 4, WARM, 0.8, 76, 0.04, 'lamp')
p.put(S['chest'], 8, 3, 2, 1, dy=-3)
# Новый год: ёлка у стены между гостиной и спальней, гирлянда на дымоходе, носки на камине — её и его
xmas, xmas_lights, (gx, gy) = tree(INK)
xt, yt = p.put(xmas, 17, 4, dx=-3, over=True, key='xmas-tree')
p.anim('xmas-lights', xt, yt, xmas_lights, 600, p.oy + 5 * T - 1.5)       # чуть выше самой ёлки: тот, кто перед ней, всё равно поверх
p.light(xt + gx, yt + gy, WARM, 0.4, 46, 0.3, 'candle')
p.anim('garland-fire', chim_x, wall_y + 11, [garland(S['stone'].size[0], f, INK) for f in range(2)], 700, -90)
p.hang(stocking(rgb('#e0453a'), rgb('#fffaf0'), INK), fx0 + 5, fy0 + 14)
p.hang(stocking(rgb('#4f86d9'), rgb('#fffaf0'), INK), fx0 + 18, fy0 + 14)
p.put(S['flower_blue'], 8, 11, dy=-2, over=True)
p.put(S['plant'], 17, 11, dy=-2, over=True)
candle(p.cell(14, 0)[0] + 9, wall_y + 24, 0.45, 50)

# --- спальня ---
p.put(S['wardrobe'], 19, 0, 2)
bx, by = p.put(S['bed'], 22, 0, 2, 3, dy=-3)
stand = nightstand()
for col in (21, 24):
    nx, ny = p.put(stand, col, 0)
    p.hang(lamp(), nx + 3, ny - 6, shine=True)
    p.light(nx + 7, ny - 3, WARM, 0.62, 60, 0.05, 'lamp')
p.put(S['plant_tall'], 25, 0)
p.hang(S['pic_stars'], bx + 2, wall_y + 12)
p.hang(S['pic_girl'], p.cell(21, 0)[0] + 1, wall_y + 14)
p.hang(night_window(), p.cell(24, 0)[0] + 3, wall_y + 8, shine=True)
lilac = recolor(S['rug'], {rgb('#799979'): rgb('#b79ac4'), rgb('#85a785'): rgb('#c7aed2'), rgb('#6b6852'): rgb('#8f7aa6')})
p.put(lilac, 21, 4, 4, 3, walk=True)
p.put(S['dresser'], 19, 9, 3, 1, dy=-2, over=True, key='dresser')
p.hang(S['flower'], p.cell(19, 9)[0] + 6, p.cell(19, 9)[1] - 44)
p.put(S['plant'], 25, 11, dy=-2, over=True)
# одеяло: под ним лежат человечки, поэтому оно — отдельная картинка поверх них
COVER_TOP = 18                       # с этой строки кровати начинается одеяло: голова лежит выше, на подушке
p.over('bed-cover', S['bed'].crop((0, COVER_TOP, 32, 47)), bx, by + COVER_TOP, by + 34)
p.spot('bed', 'lie', [bx, by, 32, 47], {
    # голова на подушке, остальное под одеялом; забираются каждый со своей стороны: она — слева, он — справа
    'b': {'from': [21, 1], 'x': bx + 8, 'y': by + 23, 'dir': DOWN},
    'a': {'from': [24, 1], 'x': bx + 24, 'y': by + 23, 'dir': DOWN},
})

# --- свет ---
p.light(fire_x, fire_y, WARM, 1.0, 120, 0.5, 'fire')
candle(lx0 + 4, wall_y + 27, 0.45, 50)   # свеча с краю полки: середину над ней занимают подписи часов
for wx in (dx0 + 24, p.cell(24, 0)[0] + 16):          # лунные пятна на полу под окнами
    p.light(wx, OY + 30, MOON, 0.34, 50, glow=False)

# куда человечек ходит сам, когда им никто не управляет: у плиты, у стола, у книг, у огня, на коврах, у окна, у шкафа
WANDER = [[1, 1], [4, 2], [1, 8], [4, 9], [9, 1], [11, 2], [12, 4], [14, 5], [16, 5], [13, 7], [10, 10], [20, 2], [22, 5], [24, 8], [20, 7]]
cat_x, cat_y = p.cell(14, 1)
p.finish(
    spawn={'a': [24, 2], 'b': [21, 2]}, wander=WANDER, debug=DEBUG,
    # кот: где сидит сам, откуда его гладят и где он устраивается, когда кто-то сел у огня (dx, dy — от ног сидящего)
    cat={'x': cat_x + 8, 'y': cat_y + 15, 'from': [13, 1], 'lap': {'spot': 'rug', 'dy': 12}},
)
