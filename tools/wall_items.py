# Вещи на левой стене комнаты: открытка с ёлкой («моему мышонку») и конверт с письмом.
# Каждая рисуется плоской и крупной, потом кладётся на стену в её перспективе и получает свет стены и тень.
# Это отдельные спрайты, а не часть картинки: игра их подсвечивает, покачивает и открывает по нажатию.
# usage: python tools/wall_items.py   (читает art/room-night-clean.png, пишет src/assets/room/wall-*.webp и печатает координаты)
import math
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFilter

ROOM = np.asarray(Image.open('art/room-night-clean.png').convert('RGB')).astype(np.float32)
OUT = 'src/assets/room/'
VPX, VPY = 640.0, 400.0   # точка схода левой стены — та же, что в clean_wall.py
S = 8                     # плоский рисунок: пикселей на один пиксель картинки комнаты
E = 2                     # спрайт вдвое крупнее картинки: при приближении вещи остаются чёткими
M = 10                    # поля плоского холста (в пикселях комнаты): место для поворота


def u(v):
    return int(round(v * S))


def heart(d, cx, cy, size, fill):
    pts = []
    for i in range(60):
        t = i / 60 * 2 * math.pi
        x = 16 * math.sin(t) ** 3
        y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((cx + x * size / 32, cy + y * size / 32))
    d.polygon(pts, fill=fill)


def star(d, cx, cy, r, fill):
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * 0.45
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=fill)


def card():
    w, h = 60, 104
    im = Image.new('RGBA', (u(w + 2 * M), u(h + 2 * M)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ox, oy = u(M), u(M)
    d.rounded_rectangle([ox, oy, ox + u(w), oy + u(h)], radius=u(2.5), fill=(252, 246, 238, 255))
    # картинка на открытке: зимняя ночь и ёлка
    px0, py0, px1, py1 = ox + u(5), oy + u(6), ox + u(w - 5), oy + u(h - 19)
    sky = Image.new('RGBA', (px1 - px0, py1 - py0))
    sd = ImageDraw.Draw(sky)
    for y in range(sky.size[1]):
        t = y / sky.size[1]
        sd.line([(0, y), (sky.size[0], y)], fill=(int(26 + 44 * t), int(24 + 30 * t), int(72 + 62 * t), 255))
    rng = np.random.default_rng(5)
    for _ in range(46):
        x, y = rng.uniform(0, sky.size[0]), rng.uniform(0, sky.size[1] * 0.8)
        r = rng.uniform(0.25, 0.6) * S
        sd.ellipse([x - r, y - r, x + r, y + r], fill=(255, 240, 205, int(rng.uniform(120, 255))))
    sd.ellipse([-u(8), sky.size[1] - u(10), sky.size[0] + u(8), sky.size[1] + u(12)], fill=(226, 222, 250, 255))
    cx = sky.size[0] / 2
    sd.rectangle([cx - u(2.6), u(64), cx + u(2.6), u(71)], fill=(118, 78, 58, 255))
    for apex, base, half in ((40, 68, 19.5), (27, 54, 15.5), (15, 40, 11.5)):   # ярусы снизу вверх
        sd.polygon([(cx, u(apex)), (cx + u(half), u(base)), (cx - u(half), u(base))], fill=(30, 104, 76, 255))
        sd.polygon([(cx, u(apex)), (cx - u(half * 0.15), u(base)), (cx - u(half), u(base))], fill=(58, 150, 104, 255))
        sd.line([(cx - u(half * 0.8), u(base - 5)), (cx + u(half * 0.75), u(base - 1.5))], fill=(255, 214, 110, 255), width=u(1.0))
    for x, y, col in ((-5, 33, (255, 96, 96)), (4, 30, (255, 220, 120)), (-8, 47, (255, 160, 210)), (2, 44, (255, 255, 255)),
                      (9, 49, (255, 96, 96)), (-12, 61, (255, 220, 120)), (-2, 58, (255, 96, 96)), (7, 62, (255, 160, 210)),
                      (14, 63, (255, 255, 255)), (0, 24, (255, 160, 210))):
        sd.ellipse([cx + u(x - 1.5), u(y - 1.5), cx + u(x + 1.5), u(y + 1.5)], fill=col + (255,))
    glow = Image.new('RGBA', sky.size, (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([cx - u(11), u(14 - 11), cx + u(11), u(14 + 11)], fill=(255, 226, 140, 150))
    sky.alpha_composite(glow.filter(ImageFilter.GaussianBlur(u(4))))
    sd = ImageDraw.Draw(sky)
    star(sd, cx, u(14), u(6.5), (255, 226, 130, 255))
    # подарки под ёлкой
    sd.rectangle([cx - u(16), u(64), cx - u(7), u(72)], fill=(232, 84, 96, 255))
    sd.rectangle([cx - u(12.3), u(64), cx - u(10.7), u(72)], fill=(255, 226, 130, 255))
    sd.rectangle([cx + u(7), u(66), cx + u(15), u(72)], fill=(255, 206, 110, 255))
    sd.rectangle([cx + u(10.3), u(66), cx + u(11.7), u(72)], fill=(232, 84, 96, 255))
    im.paste(sky, (px0, py0))
    d = ImageDraw.Draw(im)
    heart(d, ox + u(w / 2), oy + u(h - 10.5), u(9), (226, 70, 96, 255))
    # кнопка
    d.ellipse([ox + u(w / 2 - 3.2), oy + u(0.6), ox + u(w / 2 + 3.2), oy + u(7)], fill=(196, 52, 70, 255))
    d.ellipse([ox + u(w / 2 - 2.2), oy + u(1.2), ox + u(w / 2 + 0.6), oy + u(4)], fill=(255, 150, 160, 255))
    return im, (w, h), 3.0


def letter():
    w, h = 78, 56
    im = Image.new('RGBA', (u(w + 2 * M), u(h + 2 * M)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ox, oy = u(M), u(M)
    d.rounded_rectangle([ox, oy, ox + u(w), oy + u(h)], radius=u(2), fill=(250, 238, 220, 255))
    d.rounded_rectangle([ox, oy, ox + u(w), oy + u(h)], radius=u(2), outline=(196, 160, 150, 255), width=u(0.9))
    mid = (ox + u(w / 2), oy + u(h * 0.5))
    for corner in ((ox + u(1), oy + u(h - 1)), (ox + u(w - 1), oy + u(h - 1))):
        d.line([corner, mid], fill=(214, 186, 170, 255), width=u(0.8))
    tip = (ox + u(w / 2), oy + u(h * 0.62))
    shade = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(shade).polygon([(ox + u(1), oy + u(2.5)), (ox + u(w - 1), oy + u(2.5)), (tip[0], tip[1] + u(2.5))], fill=(120, 70, 70, 120))
    body = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(body).rounded_rectangle([ox, oy, ox + u(w), oy + u(h)], radius=u(2), fill=(255, 255, 255, 255))
    shade = shade.filter(ImageFilter.GaussianBlur(u(1.6)))
    shade.putalpha(Image.fromarray((np.asarray(shade)[..., 3].astype(np.float32) * (np.asarray(body)[..., 3] / 255)).astype(np.uint8)))
    im.alpha_composite(shade)
    d = ImageDraw.Draw(im)
    d.polygon([(ox + u(1), oy + u(1)), (ox + u(w - 1), oy + u(1)), tip], fill=(255, 249, 238, 255))
    d.line([(ox + u(1), oy + u(1)), tip, (ox + u(w - 1), oy + u(1))], fill=(200, 164, 152, 255), width=u(0.9))
    heart(d, tip[0], tip[1] - u(1), u(17), (150, 30, 54, 255))
    heart(d, tip[0], tip[1] - u(1.4), u(14), (224, 62, 90, 255))
    d.ellipse([tip[0] - u(4.4), tip[1] - u(5.6), tip[0] - u(1.4), tip[1] - u(2.6)], fill=(255, 170, 180, 255))
    # полоска мятного скотча, на которой конверт висит
    tape = Image.new('RGBA', (u(22), u(8)), (128, 206, 192, 235))
    td = ImageDraw.Draw(tape)
    for x in range(0, tape.size[0], u(3.2)):
        td.line([(x, 0), (x + u(2.2), tape.size[1])], fill=(236, 252, 246, 150), width=u(0.6))
    tape = tape.rotate(7, expand=True, resample=Image.BICUBIC)
    im.alpha_composite(tape, (ox + u(w / 2) - tape.size[0] // 2, oy - u(4.5)))
    return im.rotate(4.5, resample=Image.BICUBIC), (w, h), 2.4


def place(flat, size, xl, yt, name, shadow=3.0, fore=0.9):
    """Кладёт плоский рисунок на стену: левый край вещи на вертикали xl, верх на высоте yt; fore — во сколько раз стена сжата вдоль."""
    w, h = size
    xr = xl + w * fore
    k = (VPX - xr) / (VPX - xl)

    def wall(fx, fy):   # точка плоского холста (в пикселях комнаты, от угла вещи) -> точка картинки
        x = xl + fx * fore
        kk = (VPX - x) / (VPX - xl)
        return x, VPY + (yt + fy - VPY) * kk

    corners = [(-M, -M), (w + M, -M), (w + M, h + M), (-M, h + M)]
    dst = np.array([wall(*c) for c in corners], np.float32)
    pad = 10
    bx0, by0 = math.floor(dst[:, 0].min()) - pad, math.floor(dst[:, 1].min()) - pad
    bx1, by1 = math.ceil(dst[:, 0].max()) + pad, math.ceil(dst[:, 1].max()) + pad
    sw, sh = (bx1 - bx0) * E, (by1 - by0) * E
    fw, fh = flat.size
    src = np.array([(0, 0), (fw, 0), (fw, fh), (0, fh)], np.float32)
    H = cv2.getPerspectiveTransform(src, ((dst - (bx0, by0)) * E).astype(np.float32))
    rgba = np.asarray(flat).astype(np.float32) / 255
    rgba[..., :3] *= rgba[..., 3:4]   # умножаем на альфу заранее: края не темнеют при уменьшении
    warped = cv2.warpPerspective(rgba, H, (sw, sh), flags=cv2.INTER_AREA)
    al = warped[..., 3:4]
    rgb = np.where(al > 1e-4, warped[..., :3] / np.maximum(al, 1e-4), 0)

    # свет стены: цвет доски под вещью задаёт тёплый оттенок, сверху (у светодиодной ленты) чуть светлее
    patch = ROOM[by0:by1, bx0:bx1]
    lum = patch.max(axis=2)
    base = np.median(patch[lum > np.percentile(lum, 55)], axis=0)
    tint = 0.42 + 0.58 * base / base.max()
    grad = np.linspace(1.06, 0.93, sh, dtype=np.float32)[:, None, None]
    rgb = rgb * tint * grad

    sh_a = cv2.GaussianBlur(np.roll(np.roll(al[..., 0], int(shadow * E), axis=0), int(shadow * 0.7 * E), axis=1), (0, 0), 2.0 * E) * 0.5
    out_a = al[..., 0] + sh_a * (1 - al[..., 0])
    shadow_rgb = np.array([70, 28, 52], np.float32) / 255
    out_rgb = (rgb * al + shadow_rgb * (sh_a * (1 - al[..., 0]))[..., None]) / np.maximum(out_a, 1e-4)[..., None]
    out = np.dstack([out_rgb, out_a])
    out = cv2.GaussianBlur(out, (0, 0), 0.45)
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(OUT + name, lossless=True, method=6)
    quad = [[round(float(v), 1) for v in wall(*c)] for c in ((0, 0), (w, 0), (w, h), (0, h))]
    print(name, {'x': bx0, 'y': by0, 'w': bx1 - bx0, 'h': by1 - by0, 'quad': quad})
    return (bx0, by0), out


if __name__ == '__main__':
    flat, size, sh = card()
    place(flat, size, 60, 166, 'wall-card.webp', sh)
    flat, size, sh = letter()
    place(flat, size, 61, 338, 'wall-letter.webp', sh)
