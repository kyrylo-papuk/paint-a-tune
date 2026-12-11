# Расчищает левую стену комнаты: убирает россыпь фотографий с перфорированной доски и рисует на их месте чистую доску
# с дырочками — в том же свете и той же перспективе. Потом на неё вешаются только настоящие, кликабельные вещи (tools/wall_items.py).
# usage: python tools/clean_wall.py art/room-night.webp src/assets/room-night.webp
import sys
import numpy as np
import cv2
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
H, W = im.shape[:2]

# точка схода линий, уходящих вдоль левой стены, и шаг дырочек (измерены по самим дырочкам картинки)
VPX, VPY = 640.0, 400.0
X0 = 60.0                      # опорная вертикаль: на ней шаги заданы в пикселях
ROW_STEP, COL_STEP = 8.6, 7.6

# области, где висели фотографии (многоугольники в координатах картинки); всё, что стоит перед доской, в них не входит
ZONES = [
    [(52, 104), (180, 166), (181, 216), (163, 218), (146, 222), (134, 224), (134, 244), (120, 250), (118, 262), (136, 300), (144, 330), (146, 392), (146, 440), (52, 440)],
    [(52, 440), (146, 440), (146, 474), (194, 468), (194, 604), (146, 604), (146, 746), (101, 778), (100, 812), (92, 812), (92, 798), (52, 798)],
]
KEEP = [((60, 500), (13, 25))]  # круглая ручка у края доски: центр и полуоси

zone = np.zeros((H, W), np.uint8)
for poly in ZONES:
    cv2.fillPoly(zone, [np.array(poly, np.int32)], 255)
for (cx, cy), (rx, ry) in KEEP:
    cv2.ellipse(zone, (cx, cy), (rx, ry), 0, 0, 360, 0, -1)

# ---------- свет на доске: по тем точкам, где доска видна, восстанавливаем плавное поле цвета ----------
x0, y0, x1, y1 = 44, 80, 204, 830
roi = im[y0:y1, x0:x1]
r, g, b = roi[..., 0], roi[..., 1], roi[..., 2]
board = (r > 150) & (g / r > 0.54) & (g / r < 0.74) & (b / r > 0.40) & (b / r < 0.74)
board = cv2.erode(board.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0  # подальше от краёв фотографий и дырочек
T = 8
th, tw = (y1 - y0) // T, (x1 - x0) // T
tiles = np.zeros((th, tw, 3), np.float32)
known = np.zeros((th, tw), np.uint8)
for ty in range(th):
    for tx in range(tw):
        m = board[ty * T:(ty + 1) * T, tx * T:(tx + 1) * T]
        if m.sum() >= 14:
            tiles[ty, tx] = np.median(roi[ty * T:(ty + 1) * T, tx * T:(tx + 1) * T][m], axis=0)
            known[ty, tx] = 1
filled = cv2.inpaint(np.clip(tiles, 0, 255).astype(np.uint8), (1 - known) * 255, 4, cv2.INPAINT_TELEA).astype(np.float32)
base = cv2.resize(filled, (tw * T, th * T), interpolation=cv2.INTER_CUBIC)
base = cv2.GaussianBlur(base, (0, 0), 7)
base = cv2.copyMakeBorder(base, 0, (y1 - y0) - th * T, 0, (x1 - x0) - tw * T, cv2.BORDER_REPLICATE)

# ---------- дырочки: ряды сходятся к точке схода, столбцы вертикальны и сгущаются вдаль ----------
S = 4  # рисуем вчетверо крупнее и уменьшаем — края получаются мягкими
holes = np.zeros(((y1 - y0) * S, (x1 - x0) * S), np.uint8)
cols, x = [], 52.0 + 2.2
while x < 200:
    cols.append(x)
    x += COL_STEP * ((VPX - x) / (VPX - X0)) ** 2
row = -40
while True:
    yref = 80 + row * ROW_STEP + 5.0  # высота ряда на опорной вертикали
    if yref > 1000:
        break
    for cx in cols:
        k = (VPX - cx) / (VPX - X0)
        cy = VPY + (yref - VPY) * k
        if y0 <= cy < y1:
            rx, ry = 1.25 * k * k + 0.25, 2.9 * k
            cv2.ellipse(holes, (int((cx - x0) * S), int((cy - y0) * S)), (max(2, int(rx * S)), max(3, int(ry * S))), 0, 0, 360, 255, -1)
    row += 1
holes = cv2.resize(holes, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA).astype(np.float32) / 255

noise = cv2.GaussianBlur(np.random.default_rng(7).normal(0, 1, base.shape[:2]).astype(np.float32), (0, 0), 0.8)[..., None]
hole_col = base * np.array([0.52, 0.42, 0.56], np.float32)  # в дырочке темнее и чуть лиловее
synth = base * (1 + 0.018 * noise)
synth = synth * (1 - holes[..., None]) + hole_col * holes[..., None]

# ---------- собрать: синтетическая доска только в расчищенных областях, с мягким краем ----------
alpha = cv2.GaussianBlur(zone.astype(np.float32) / 255, (0, 0), 1.1)[y0:y1, x0:x1, None]
out = im.copy()
out[y0:y1, x0:x1] = roi * (1 - alpha) + synth * alpha
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(dst, quality=92, method=6)
print('saved', dst)
