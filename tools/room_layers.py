# Слои комнаты для игры. Картинка одна, но чтобы за стеклом шёл дождь и не лез на раму, подушки и фонарь,
# всё, что перед стеклом, вырезается в отдельный слой «переднего плана окна»: дождь рисуется между фоном и этим слоем.
# Заодно находятся огоньки города — игра заставляет их мерцать и гаснуть.
# usage: python tools/room_layers.py   (читает art/room-night-clean.png, пишет в src/assets/room и src/game/rooms)
import json
import os
import numpy as np
import cv2
from PIL import Image

SRC = 'art/room-night-clean.png'
OUT = 'src/assets/room/'
os.makedirs(OUT, exist_ok=True)

im = Image.open(SRC).convert('RGB')
a = np.asarray(im)
H, W = a.shape[:2]
im.save(OUT + 'room-night.webp', quality=92, method=6)

# стекло: всё, что видно за окном; нижний край обходит уши плюшевого кота и подушки
GLASS = [[507, 110], [1005, 110], [1005, 287], [960, 288], [928, 292], [926, 308], [912, 310], [908, 316], [902, 316], [896, 311],
         [882, 311], [878, 315], [850, 315], [845, 311], [832, 311], [826, 316], [821, 320], [507, 320]]
BARS = [(668, 694), (908, 936)]   # переплёты рамы
LANTERN = (552, 296, 628, 326)    # фонарь на подоконнике и его ореол
BOX = (500, 100, 1012, 326)       # прямоугольник слоя

glass = np.zeros((H, W), np.uint8)
cv2.fillPoly(glass, [np.array(GLASS, np.int32)], 255)
for x0, x1 in BARS:
    glass[:, x0:x1] = 0
lx0, ly0, lx1, ly1 = LANTERN
glass[ly0:ly1, lx0:lx1] = 0

bx0, by0, bx1, by1 = BOX
alpha = 255 - cv2.GaussianBlur(glass, (0, 0), 0.7)
front = np.dstack([a, alpha])[by0:by1, bx0:bx1]
Image.fromarray(front).save(OUT + 'window-front.webp', lossless=True, method=6)

# ---------- огоньки города: яркие пятнышки за стеклом ----------
mx = a.max(axis=2)
bright = ((mx > 200) & (glass > 0)).astype(np.uint8)
# нарисованные струи дождя тоже светлые, но они тонкие и высокие — отсеиваются по форме
n, labels, stats, _ = cv2.connectedComponentsWithStats(bright, connectivity=8)
near = cv2.dilate(bright, np.ones((3, 3), np.uint8))
lights = []
for i in range(1, n):
    x, y, w, h, area = (int(v) for v in stats[i])
    if area < 4 or area > 110 or w > 30 or h > 9 or h > w * 1.6 or y < 150:
        continue
    comp = labels == i
    col = a[comp].mean(axis=0)
    ring = cv2.dilate(comp.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool) & (near == 0)
    if ring.sum() < 6:
        continue
    off = np.median(a[ring], axis=0)
    lights.append([x, y, w, h, '#%02x%02x%02x' % tuple(int(c) for c in col), '#%02x%02x%02x' % tuple(int(c) for c in off)])
rng = np.random.default_rng(11)
rng.shuffle(lights)
lights = sorted(lights[:90], key=lambda v: (v[1], v[0]))

# маячки на крышах: маленькие малиновые точки над домами (ниже 200-й строки такие же по цвету окна — их не берём)
r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
red = ((r - g > 85) & (r > 140) & (b < r) & (glass > 0)).astype(np.uint8)
red[200:] = 0
n, labels, stats, cent = cv2.connectedComponentsWithStats(cv2.dilate(red, np.ones((3, 3), np.uint8)), connectivity=8)
beacons = [[round(float(cent[i][0]), 1), round(float(cent[i][1]), 1)] for i in range(1, n) if 3 <= int(stats[i][4]) <= 90]

os.makedirs('src/game/rooms', exist_ok=True)
with open('src/game/rooms/bedroom-city.json', 'w', encoding='utf-8', newline='\n') as f:
    json.dump({'lights': lights, 'beacons': beacons}, f, separators=(',', ':'))
    f.write('\n')
print('window-front', front.shape, '| lights', len(lights), '| beacons', len(beacons))
