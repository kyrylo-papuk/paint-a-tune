// Наша комната: аниме-лофи пиксель-арт. Мы сидим на кровати под одеялом: он за ноутбуком, она обнимает его и спит у него на груди,
// а он гладит её по волосам. Ночью за окном город, днём — горы, окно открыто и занавески развеваются.
// Сцена собирается из объёмных фигур в «заготовку» (материал, объект, наклон поверхности в каждой точке),
// потом заготовка освещается лампами и окном ступенями света, как в мультфильме, и обводится тёмным контуром.
(() => {
  App.addText({
    zh: { pageTitle: '我们的小屋 · 小小紫禁城', roomTitle: '我们的小屋', roomSub: '总有一天，我们会这样躺在一起。', toDay: '☀ 白天 · 雪山', toNight: '🌙 夜晚 · 城市', roomHint: '← 拖动看看房间 →', roomAlt: '像素画的小屋：我们坐在大窗边的床上，他在用笔记本电脑，她抱着他睡在他胸口，他轻轻摸着她的头发；窗外夜里是城市，白天是雪山' },
    en: { pageTitle: 'Our little room · Our Little Palace', roomTitle: 'Our little room', roomSub: 'One day we will lie together just like this.', toDay: '☀ Day · mountains', toNight: '🌙 Night · city', roomHint: '← drag to look around →', roomAlt: 'A pixel-art room: we sit on the bed by a huge window, he is on his laptop, she hugs him asleep on his chest while he strokes her hair; a city outside at night, mountains by day' },
  });
  App.translate();
  document.title = App.t('pageTitle');

  const SW = 640, SH = 340, N = SW * SH; // размер сцены в «пикселях» картинки
  const GL = { x: 232, y: 58, w: 300, h: 102 }; // стекло окна
  const main = document.querySelector('.room-main'), cv = document.getElementById('room'), out = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const sceneCv = document.createElement('canvas');
  sceneCv.width = SW; sceneCv.height = SH;
  const sc = sceneCv.getContext('2d'), img = sc.createImageData(SW, SH), px = img.data;
  cv.setAttribute('aria-label', App.t('roomAlt'));

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const pack = h => parseInt(h.slice(1), 16) + 1; // цвет в одном числе; 0 — «нет»
  let seed = 7;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const tri = u => 1 - Math.abs(2 * (u - Math.floor(u)) - 1);

  // ---------- материалы: собственный цвет поверхности; оттенок ночи или дня ей даёт свет ----------
  const AR = [0], AG = [0], AB = [0];
  const mat = hex => { const [r, g, b] = rgb(hex); AR.push(r); AG.push(g); AB.push(b); return AR.length - 1; };
  const WALL = mat('#8389b8'), GLASS = mat('#000000'), FRAME = mat('#454b7c'), SILL = mat('#6a70a4'), WOOD = mat('#8a6a7c'), WOOD_D = mat('#5c4d72'), DARK = mat('#34365a'),
    LINEN = mat('#d3d7f4'), PILLOW = mat('#eceefc'), BLANKET = mat('#ee92b6'), FLOOR = mat('#6a5670'), RUG = mat('#a99ad0'),
    SKIN_HIM = mat('#f2c6a8'), SKIN_HER = mat('#fcdcc8'), HAIR_HIM = mat('#f0cf80'), HAIR_HER = mat('#30283e'), TEE = mat('#40455e'), MINT = mat('#92e4d2'),
    LAPTOP = mat('#6a72a0'), PUPPY = mat('#f6f6fc'), PLANT = mat('#6fbf84'), POT = mat('#c98b72'), PAPER = mat('#e9e4f4'),
    C_PINK = mat('#f2a0bc'), C_YEL = mat('#f2d078'), C_BLUE = mat('#7fb0e8'), C_LILA = mat('#b79ae0'), C_GRAY = mat('#b4b8cc'), C_BROWN = mat('#b98a66'), C_RED = mat('#e0707a');
  const SHINY = new Uint8Array(64); SHINY[HAIR_HIM] = SHINY[HAIR_HER] = 1; // у волос — блик прядями
  const SOFT = new Uint8Array(64); for (const m of [WALL, FRAME, SILL, WOOD, WOOD_D, DARK, LINEN, BLANKET, FLOOR, RUG, LAPTOP, PILLOW, TEE, MINT]) SOFT[m] = 1; // стены, пол, постель: свет ложится плавно, без ступеней
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const KEEP = new Float32Array(64); KEEP[HAIR_HIM] = 0.45; KEEP[SKIN_HIM] = KEEP[SKIN_HER] = 0.1; // сколько своего цвета сохраняется при любом свете: светлые волосы и ночью остаются светлыми

  // ---------- заготовка: что нарисовано в каждой точке ----------
  const buffers = () => ({ m: new Uint8Array(N), o: new Uint8Array(N), nx: new Float32Array(N), ny: new Float32Array(N), t: new Int32Array(N), s: new Uint8Array(N), e: new Int32Array(N) });
  const STATIC = buffers(), FRAME_B = buffers(); // неподвижная часть и её копия на кадр, куда дорисовывается движение
  let B = STATIC;
  const put = (x, y, m, o, nx = 0, ny = 0) => { if (x < 0 || y < 0 || x >= SW || y >= SH) return; const i = y * SW + x; B.m[i] = m; B.o[i] = o; B.nx[i] = nx; B.ny[i] = ny; B.t[i] = 0; B.s[i] = 0; B.e[i] = 0; };
  const rect = (x, y, w, h, m, o, nx = 0, ny = 0) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(i, j, m, o, nx, ny); };
  function ellipse(cx, cy, rx, ry, m, o, a = 0) { // выпуклая форма (голова, плечо, подушка): к краям поверхность отворачивается
    const c = Math.cos(a), s = Math.sin(a), R = Math.max(rx, ry);
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, u = (dx * c + dy * s) / rx, v = (dy * c - dx * s) / ry;
      if (u * u + v * v <= 1) put(x, y, m, o, (u * c - v * s) * 0.92, (u * s + v * c) * 0.92);
    }
  }
  function capsule(x0, y0, x1, y1, r0, r1, m, o) { // «колбаска»: рука, нога, прядь, складка
    const R = Math.max(r0, r1), dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(y0, y1) - R); y <= Math.max(y0, y1) + R; y++) for (let x = Math.floor(Math.min(x0, x1) - R); x <= Math.max(x0, x1) + R; x++) {
      const t = Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / len2)), r = r0 + (r1 - r0) * t;
      const ex = x + 0.5 - (x0 + dx * t), ey = y + 0.5 - (y0 + dy * t);
      if (ex * ex + ey * ey <= r * r) put(x, y, m, o, ex / r * 0.92, ey / r * 0.92);
    }
  }
  function fill(pts, each) { // закрасить многоугольник построчно
    let y0 = 1e9, y1 = -1e9;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(SH - 1, Math.ceil(y1)); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let j = 0; j + 1 < xs.length; j += 2) for (let x = Math.max(0, Math.round(xs[j])); x < Math.min(SW, Math.round(xs[j + 1])); x++) each(x, y);
    }
  }
  const poly = (pts, m, o, nx = 0, ny = 0) => fill(pts, (x, y) => put(x, y, m, o, nx, ny));
  const dot = (x, y, hex) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < SW && y < SH) B.t[y * SW + x] = pack(hex); }; // чёрточки и точки: меняют только цвет
  const dots = (pts, hex) => pts.forEach(([x, y]) => dot(x, y, hex));
  const seg = (x0, y0, x1, y1, hex) => { const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, hex); };
  const tintRect = (x, y, w, h, hex) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(i, j, hex); };
  const shadow = (pts, only) => fill(pts, (x, y) => { const i = y * SW + x; if (B.o[i] === only) B.s[i] = 1; }); // падающая тень — только на указанном объекте
  const emit = (x, y, w, h, hex, tag = 3) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < SW && j < SH) { B.e[j * SW + i] = pack(hex); B.s[j * SW + i] = tag; } }; // светится само; tag 2 — только ночью
  const turn = (cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a); return (x, y) => [cx + x * c - y * s, cy + x * s + y * c]; }; // наклон головы

  // ---------- комната ----------
  function plush(x, y, m, o, kind, k = 1) { // мягкая игрушка: зайчик, мышонок, мишка, утёнок
    ellipse(x, y, 9 * k, 8 * k, m, o); ellipse(x, y - 11 * k, 8 * k, 7 * k, m, o);
    if (kind === 'bunny') { capsule(x - 4 * k, y - 16 * k, x - 5 * k, y - 27 * k, 2.6 * k, 2.2 * k, m, o); capsule(x + 4 * k, y - 16 * k, x + 5 * k, y - 27 * k, 2.6 * k, 2.2 * k, m, o); }
    if (kind === 'mouse') { ellipse(x - 8 * k, y - 16 * k, 4.5 * k, 4.5 * k, m, o); ellipse(x + 8 * k, y - 16 * k, 4.5 * k, 4.5 * k, m, o); }
    if (kind === 'bear') { ellipse(x - 6 * k, y - 17 * k, 3 * k, 3 * k, m, o); ellipse(x + 6 * k, y - 17 * k, 3 * k, 3 * k, m, o); }
    if (kind === 'duck') { ellipse(x + 6 * k, y - 9 * k, 4 * k, 2 * k, C_RED, o); }
    dots([[x - 3 * k, y - 12 * k], [x + 3 * k, y - 12 * k]], '#2a2440'); dot(x, y - 9 * k, '#d9727c');
  }

  function room() {
    rect(0, 0, SW, SH, WALL, 1);
    rect(0, 0, SW, 14, WALL, 1, 0, 0.7); // потолок в тени
    rect(GL.x, GL.y, GL.w, GL.h, GLASS, 2);
    for (const [x, y, w, h] of [[227, 53, 310, 5], [227, 53, 5, 112], [532, 53, 5, 112], [380, 58, 4, 102], [232, 106, 300, 3]]) rect(x, y, w, h, FRAME, 3);
    rect(220, 160, 324, 4, SILL, 3, 0, -0.85); rect(220, 164, 324, 5, SILL, 3, 0, 0.55); // подоконник
    for (let x = 236, i = 0; x < 532; x += 14, i++) { const y = 48 + Math.round(3 * Math.sin(i * 0.9)); dot(x - 7, y - 1, '#2a2c50'); dot(x - 4, y, '#2a2c50'); emit(x, y, 2, 2, ['#ffd98e', '#ff9ec4', '#9fe8ff'][i % 3], 2); } // гирлянда
    rect(168, 68, 32, 26, DARK, 4); rect(171, 71, 26, 20, C_LILA, 4); ellipse(190, 78, 4, 4, C_YEL, 4); rect(171, 85, 26, 6, C_BLUE, 4); // картинки на стене
    rect(176, 104, 24, 30, DARK, 4); rect(179, 107, 18, 24, C_PINK, 4); dots([[186, 115], [187, 114], [189, 114], [190, 115], [190, 117], [188, 119], [186, 117]], '#fff3f7');

    // стеллаж с игрушками: зайчик и мышонок на видном месте
    rect(16, 42, 132, 160, WOOD_D, 10); rect(21, 47, 122, 150, DARK, 10);
    rect(16, 92, 132, 4, WOOD_D, 10, 0, -0.8); rect(16, 142, 132, 4, WOOD_D, 10, 0, -0.8);
    plush(44, 82, PUPPY, 11, 'bunny'); plush(80, 82, C_GRAY, 12, 'mouse'); plush(116, 82, C_BROWN, 13, 'bear');
    [[26, 32, C_RED], [32, 38, C_BLUE], [38, 34, C_YEL], [44, 40, C_LILA], [50, 36, C_PINK], [56, 33, PAPER]].forEach(([x, h, m], i) => rect(x, 142 - h, 6, h, m, 14 + i, i % 2 ? 0.3 : -0.3, 0));
    plush(88, 132, C_YEL, 20, 'duck'); plush(120, 132, C_PINK, 21, 'bear');
    rect(26, 158, 40, 38, C_LILA, 22); rect(26, 158, 40, 4, C_LILA, 22, 0, -0.8); rect(72, 166, 32, 30, C_BLUE, 23); rect(72, 166, 32, 4, C_BLUE, 23, 0, -0.8); plush(124, 186, PUPPY, 24, 'mouse');
    plush(52, 30, C_BROWN, 25, 'bear', 1.25); rect(100, 28, 16, 14, POT, 26); ellipse(108, 22, 13, 9, PLANT, 27); ellipse(100, 18, 6, 5, PLANT, 27); ellipse(116, 17, 6, 6, PLANT, 27);

    // стол с монитором
    rect(150, 190, 10, 12, DARK, 30); rect(112, 126, 88, 60, DARK, 30);
    emit(116, 130, 80, 50, '#6fd0ff', 3);
    for (let y = 130; y < 180; y++) for (let x = 116; x < 196; x++) { // картинка на экране: луна над горами
      const h = 12 + 14 * tri((x - 116) * 0.021 + 0.2) + 5 * tri((x - 116) * 0.07), c = 180 - y < h ? (180 - y < h - 7 ? '#3a6fb0' : '#8fd8ff') : y < 150 ? '#5a6fd8' : '#8fa8f0';
      B.e[y * SW + x] = pack((x - 172) ** 2 + (y - 144) ** 2 < 40 ? '#fff6d0' : c);
    }
    rect(92, 200, 128, 5, WOOD, 31, 0, -0.85); rect(92, 205, 128, 26, WOOD_D, 31); rect(120, 195, 56, 5, DARK, 32, 0, -0.7);
    rect(196, 188, 10, 12, PAPER, 33, 0.4, 0); rect(205, 191, 3, 5, PAPER, 33); // кружка
    rect(0, 228, 222, 4, WOOD_D, 34, 0, -0.5);
    poly([[0, 232], [222, 232], [96, 340], [0, 340]], FLOOR, 35, 0, -0.45);
    ellipse(58, 300, 56, 20, RUG, 36); ellipse(58, 300, 48, 15, RUG, 37);
    ellipse(34, 296, 9, 4, C_PINK, 38); ellipse(52, 300, 9, 4, C_PINK, 38); ellipse(76, 294, 10, 4, C_GRAY, 39); ellipse(92, 299, 10, 4, C_GRAY, 39); // тапочки

    // справа: постер, тумбочка с лампой
    rect(572, 70, 50, 62, DARK, 40); rect(575, 73, 44, 56, C_BLUE, 40); ellipse(606, 88, 7, 7, C_YEL, 40);
    poly([[575, 129], [575, 112], [590, 100], [604, 114], [619, 104], [619, 129]], C_LILA, 40);
    rect(562, 214, 78, 70, WOOD, 41); rect(562, 214, 78, 4, WOOD, 41, 0, -0.85); seg(566, 240, 636, 240, '#4a3a5a'); rect(596, 226, 10, 3, DARK, 41);
    rect(597, 196, 6, 18, DARK, 42);
    fill([[588, 196], [612, 196], [607, 172], [593, 172]], (x, y) => { B.e[y * SW + x] = pack('#ffe2a8'); B.s[y * SW + x] = 2; B.o[y * SW + x] = 43; });
    rect(614, 204, 12, 10, C_PINK, 44, 0.3, 0); rect(625, 207, 3, 5, C_PINK, 44);

    // подоконник: цветок и крошечные игрушки
    rect(498, 148, 18, 12, POT, 50); ellipse(507, 140, 14, 10, PLANT, 51); ellipse(497, 135, 7, 6, PLANT, 51); ellipse(516, 134, 7, 7, PLANT, 51);
    for (const [x, m] of [[246, C_PINK], [262, C_YEL], [278, C_LILA]]) { ellipse(x, 154, 6, 6, m, 52 + x % 3); ellipse(x, 146, 5, 5, m, 52 + x % 3); dots([[x - 2, 146], [x + 2, 146]], '#2a2440'); }

    // кровать: изголовье, простыня, подушки
    rect(222, 170, 318, 30, WOOD_D, 60); rect(222, 170, 318, 3, WOOD_D, 60, 0, -0.85);
    poly([[214, 198], [200, 200], [76, 340], [96, 340]], FRAME, 61, -0.5, 0);
    poly([[214, 198], [548, 198], [640, 256], [640, 340], [96, 340]], LINEN, 62, 0, -0.5);
    ellipse(318, 196, 52, 20, PILLOW, 63); ellipse(406, 194, 56, 22, PILLOW, 64);
  }

  // ---------- мы ----------
  const LINE = '#2a2440', H = turn(338, 172, 0.26); // H — точки её головы, наклонённой к нему
  function couple() {
    // он: сидит, откинувшись на подушку, смотрит в ноутбук
    ellipse(396, 129, 28, 25, HAIR_HIM, 70);
    capsule(396, 158, 396, 176, 9.5, 11, SKIN_HIM, 72);
    shadow([[382, 154], [410, 154], [410, 182], [382, 182]], 72); // шея целиком в тени подбородка
    ellipse(396, 216, 41, 46, TEE, 71); ellipse(364, 190, 15, 13, TEE, 71); ellipse(428, 190, 15, 13, TEE, 71);
    capsule(362, 192, 350, 216, 11, 10, TEE, 71); capsule(430, 192, 440, 216, 11, 10, TEE, 71);
    for (let x = 382; x <= 410; x++) dot(x, Math.round(171 + 5 * (1 - ((x - 396) / 14) ** 2)), '#2a2e44'); // круглый ворот
    ellipse(396, 134, 22, 21, SKIN_HIM, 74); poly([[376, 138], [416, 138], [411, 151], [402, 159], [390, 159], [381, 151]], SKIN_HIM, 74);
    const fringe = [[371, 130], [372, 114], [382, 104], [396, 101], [410, 104], [420, 114], [421, 130], [418, 138], [414, 130], [409, 140], [403, 131], [397, 141], [391, 131], [385, 140], [380, 131], [375, 139]];
    shadow(fringe.map(([x, y]) => [x, y + 4]), 74); // тень от чёлки на лбу
    ellipse(396, 112, 24, 11, HAIR_HIM, 75); poly(fringe, HAIR_HIM, 75, 0, -0.12);
    for (const [x0, y0, x1, y1] of [[384, 110, 381, 128], [392, 108, 391, 128], [401, 108, 403, 128], [409, 110, 413, 127]]) seg(x0, y0, x1, y1, '#9a7c4c'); // пряди
    for (const [x0, y0, x1, y1] of [[380, 116, 386, 113], [388, 112, 398, 111], [400, 111, 410, 113]]) { seg(x0, y0, x1, y1, '#f4e2b4'); seg(x0, y0 + 1, x1, y1 + 1, '#f4e2b4'); } // блик
    // очки, глаза смотрят вниз на экран
    const G = '#2c3260';
    for (const x of [378, 400]) { seg(x, 138, x + 14, 138, G); seg(x, 147, x + 14, 147, G); seg(x, 138, x, 147, G); seg(x + 14, 138, x + 14, 147, G); }
    seg(393, 141, 399, 141, G); seg(415, 141, 419, 139, G); seg(377, 141, 374, 139, G);
    eyesHim(true);
    dots([[395, 149], [395, 150], [396, 151]], '#d09a80'); dots([[391, 153], [392, 154], [393, 154], [394, 154], [395, 154], [396, 154], [397, 154], [398, 153]], '#b0605a');
    tintRect(380, 149, 5, 2, '#f4a8a4'); tintRect(408, 149, 5, 2, '#f4a8a4');

    // она: прижалась, обнимает его, спит у него на груди
    poly([[318, 168], [312, 196], [306, 228], [312, 248], [334, 248], [338, 214], [328, 184]], HAIR_HER, 80, -0.3, 0);
    ellipse(334, 228, 24, 24, MINT, 81); ellipse(320, 210, 12, 10, SKIN_HER, 82);
    poly([[314, 196], [308, 228], [314, 246], [324, 246], [322, 214]], HAIR_HER, 80, -0.4, 0); // волосы лежат на плече
    ellipse(...H(0, -3), 26, 25, HAIR_HER, 83, 0.26);
    capsule(...H(21, 6), ...H(20, 40), 5, 3, HAIR_HER, 83);
    ellipse(...H(0, 2), 19, 18, SKIN_HER, 84, 0.26); poly([[-17, 4], [17, 4], [13, 15], [5, 22], [-5, 22], [-13, 15]].map(p => H(...p)), SKIN_HER, 84);
    const bangs = [[-24, -2], [-23, -14], [-14, -24], [0, -27], [14, -24], [23, -14], [24, -2], [19, 7], [15, -6], [7, -14], [1, -17], [-1, -17], [-7, -14], [-15, -6], [-19, 7]];
    shadow(bangs.map(([x, y]) => H(x, y + 4)), 84);
    poly(bangs.map(p => H(...p)), HAIR_HER, 85, 0, -0.12);
    for (const [x0, y0, x1, y1] of [[-10, -22, -17, -6], [-4, -24, -8, -14], [10, -22, 17, -6], [4, -24, 8, -14]]) seg(...H(x0, y0), ...H(x1, y1), '#4a3e5e');
    for (const [x0, y0, x1, y1] of [[-16, -15, -9, -19], [-6, -20, 0, -21], [8, -19, 16, -14]]) { seg(...H(x0, y0), ...H(x1, y1), '#8a7cb8'); seg(...H(x0, y0 + 1), ...H(x1, y1 + 1), '#8a7cb8'); } // блик на её волосах
    for (const s of [-1, 1]) { // закрытые глаза, брови, румянец
      dots([[13, 4], [12, 5], [11, 6], [10, 6], [9, 6], [8, 6], [7, 5], [6, 4], [14, 3]].map(([x, y]) => H(x * s, y)), LINE);
      dots([[12, -2], [11, -3], [10, -3], [9, -3], [8, -3], [7, -2]].map(([x, y]) => H(x * s, y)), '#5a4a62');
      for (let i = 8; i < 14; i++) for (let j = 10; j < 12; j++) dot(...H(i * s, j), '#f7a6ac');
    }
    dots([[0, 10], [1, 11]].map(p => H(...p)), '#e2ab94'); dots([[-2, 15], [-1, 16], [0, 16], [1, 16], [2, 15]].map(p => H(...p)), '#c0606a');
    shadow([[352, 208], [420, 208], [424, 232], [348, 232]], 71); // тень от её руки на его футболке
    capsule(348, 214, 376, 223, 6, 5.5, SKIN_HER, 86); capsule(376, 223, 400, 219, 5.5, 5, SKIN_HER, 86); ellipse(404, 218, 6.5, 4.5, SKIN_HER, 86);
    dots([[402, 215], [405, 214], [408, 216]], '#e2ab94');

    // одеяло: под ним колени, сверху складки
    poly([[226, 248], [262, 238], [300, 242], [336, 238], [372, 242], [410, 238], [452, 242], [500, 234], [548, 238], [640, 294], [640, 340], [108, 340], [150, 300], [190, 264]], BLANKET, 90, 0, -0.45);
    capsule(404, 256, 384, 336, 24, 30, BLANKET, 90); capsule(440, 256, 458, 336, 22, 28, BLANKET, 90); capsule(336, 258, 298, 336, 20, 27, BLANKET, 90);
    for (const [x0, y0, x1, y1] of [[262, 250, 228, 300], [246, 262, 196, 318], [498, 246, 540, 300], [520, 244, 600, 296], [364, 300, 360, 338], [420, 302, 424, 338]]) seg(x0, y0, x1, y1, '#c96a94');
    capsule(440, 220, 416, 244, 7, 6, SKIN_HIM, 91); // его рука тянется к клавиатуре
  }

  function eyesHim(open) {
    for (const x of [381, 403]) {
      tintRect(x, 140, 10, 5, '#f2c6a8');
      seg(x, 140, x + 9, 140, LINE); dot(x - 1, 141, LINE); dot(x + 10, 141, LINE);
      if (!open) continue; // моргнул — остаётся только линия века
      tintRect(x + 1, 141, 8, 3, '#ffffff'); tintRect(x + 1, 141, 4, 3, '#3f86dc'); dot(x + 2, 142, '#1c2a5c'); dot(x + 1, 141, '#ffffff');
    }
  }

  function laptopAndPuppy() {
    shadow([[356, 276], [440, 270], [448, 286], [360, 294]], 90);
    poly([[356, 234], [428, 230], [432, 270], [360, 276]], LAPTOP, 92, -0.25, 0.2);
    poly([[360, 276], [432, 270], [436, 275], [363, 281]], LAPTOP, 92, 0, -0.7);
    dots([[390, 250], [391, 249], [393, 249], [394, 250], [396, 249], [398, 249], [399, 250], [399, 252], [397, 254], [395, 256], [394, 257], [392, 255], [390, 253]], '#ff9ec4'); // сердечко на крышке
    for (let x = 356; x <= 428; x++) emit(x, Math.round(233 - (x - 356) * 4 / 72), 1, 1, '#c8f4ff', 3); // свет экрана над крышкой
    // щенок спит на одеяле
    ellipse(262, 306, 27, 14, PUPPY, 95); ellipse(238, 298, 13, 12, PUPPY, 96);
    capsule(229, 292, 225, 305, 4.5, 3.5, PUPPY, 97); capsule(246, 290, 250, 301, 4.5, 3.5, PUPPY, 97);
    dots([[232, 298], [233, 299], [234, 299], [235, 298], [241, 298], [242, 299], [243, 299], [244, 298]], LINE); tintRect(236, 302, 3, 2, '#2a2440'); dot(237, 305, '#d9727c');
  }

  B = STATIC; room(); couple(); laptopAndPuppy();

  // ---------- вид из окна: ночью город, днём горы ----------
  const viewN = new Int32Array(N), viewD = new Int32Array(N), blink = [];
  (() => {
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), P = c => (Math.round(c[0] * 255) << 16 | Math.round(c[1] * 255) << 8 | Math.round(c[2] * 255)) + 1;
    const inside = (x, y) => x >= GL.x && x < GL.x + GL.w && y >= GL.y && y < GL.y + GL.h;
    const setN = (x, y, c) => { if (inside(x, y)) viewN[y * SW + x] = P(c); }, setD = (x, y, c) => { if (inside(x, y)) viewD[y * SW + x] = P(c); };
    const bot = GL.y + GL.h;
    // ночь: сиреневое небо, розовое зарево, небоскрёбы с розовыми и оранжевыми окнами
    const top = rgb('#2f2f86'), mid = rgb('#6a50b0'), low = rgb('#d07ab8');
    for (let y = GL.y; y < bot; y++) { const k = (y - GL.y) / GL.h, c = k < 0.5 ? mix(top, mid, k / 0.5) : mix(mid, low, (k - 0.5) / 0.5); for (let x = GL.x; x < GL.x + GL.w; x++) setN(x, y, c); }
    for (let i = 0; i < 46; i++) setN(GL.x + Math.floor(rnd() * GL.w), GL.y + Math.floor(rnd() * 40), [1, 1, 1]);
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 49 && (x - 4) ** 2 + (y + 2) ** 2 > 38) setN(GL.x + 258 + x, GL.y + 20 + y, rgb('#fff2cf')); // месяц
    const far = rgb('#5552b0'), near = rgb('#34358a'), nearD = rgb('#28286e'), winC = ['#ff9ec4', '#ff9ec4', '#ffb884', '#ffd9a0', '#9fe8ff'].map(rgb);
    for (let x = GL.x - 4; x < GL.x + GL.w;) { const w = 14 + Math.floor(rnd() * 12), h = 26 + Math.floor(rnd() * 26); for (let yy = bot - h; yy < bot; yy++) for (let xx = x; xx < x + w; xx++) setN(xx, yy, far); for (let k = 0; k < 6; k++) setN(x + 2 + Math.floor(rnd() * (w - 4)), bot - h + 3 + Math.floor(rnd() * (h - 4)), mix(far, winC[0], 0.6)); x += w + 1; }
    const tower = (x, w, h, spire) => { // ближний небоскрёб: окна светятся, часть мигает
      const t = bot - h;
      for (let yy = t; yy < bot; yy++) for (let xx = x; xx < x + w; xx++) setN(xx, yy, xx === x + w - 1 ? nearD : yy === t ? mix(near, [1, 1, 1], 0.2) : near);
      if (spire) { for (let s = 1; s <= 3; s++) for (let yy = t - s * 7; yy < t - s * 7 + 7; yy++) for (let xx = x + s * 4; xx < x + w - s * 4; xx++) setN(xx, yy, near); for (let yy = t - 34; yy < t - 21; yy++) setN(x + (w >> 1), yy, near); setN(x + (w >> 1), t - 35, [1, 0.35, 0.4]); }
      for (let wy = 5; wy < h; wy += 6) for (let wx = 3; wx < w - 4; wx += 5) if (rnd() < 0.55) {
        const c = winC[Math.floor(rnd() * winC.length)];
        for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) setN(x + wx + i, t + wy + j, c);
        if (rnd() < 0.08 && inside(x + wx, t + wy)) blink.push({ x: x + wx, y: t + wy, p: rnd() * 6.28, dark: P(nearD) - 1 });
      }
    };
    tower(GL.x + 6, 30, 58); tower(GL.x + 44, 34, 66, true); tower(GL.x + 92, 26, 44); tower(GL.x + 156, 32, 74); tower(GL.x + 196, 24, 50); tower(GL.x + 232, 36, 60); tower(GL.x + 276, 30, 40);
    const haze = rgb('#ff8cc0');
    for (let y = bot - 30; y < bot; y++) for (let x = GL.x; x < GL.x + GL.w; x++) { const v = viewN[y * SW + x] - 1, c = [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; setN(x, y, mix(c, haze, (y - bot + 30) / 30 * 0.3)); }
    // день: небо, облака, снежные вершины, озеро, луг с ёлками
    for (let y = GL.y; y < bot; y++) for (let x = GL.x; x < GL.x + GL.w; x++) setD(x, y, mix(rgb('#58b3ee'), rgb('#c6ecfc'), Math.min(1, (y - GL.y) / 64)));
    for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) if (x * x + y * y <= 100) setD(GL.x + 246 + x, GL.y + 18 + y, x * x + y * y <= 49 ? rgb('#fff7cf') : rgb('#d9f3ff'));
    for (const [cx, cy] of [[20, 14], [96, 8], [168, 24], [226, 40]]) for (const [dx, dy, w, h] of [[0, 3, 30, 5], [5, 0, 15, 3], [16, 1, 12, 3]]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) setD(GL.x + cx + dx + i, GL.y + cy + dy + j, [1, 1, 1]);
    for (let i = 0; i < GL.w; i++) {
      const x = GL.x + i, h1 = 40 + 34 * tri(i * 0.012 + 0.3) + 12 * tri(i * 0.034 + 0.7), n1 = 40 + 34 * tri((i + 1) * 0.012 + 0.3) + 12 * tri((i + 1) * 0.034 + 0.7), t1 = Math.round(bot - 22 - h1);
      for (let y = t1; y < bot; y++) setD(x, y, rgb(n1 < h1 ? '#7f9acb' : '#93acd8'));
      if (h1 > 54) for (let y = t1; y < t1 + Math.min(12, (h1 - 54) * 0.7 + 2); y++) setD(x, y, rgb(n1 < h1 ? '#dfe9fb' : '#f6faff'));
      const h2 = 20 + 18 * tri(i * 0.019 + 0.8) + 7 * tri(i * 0.05), n2 = 20 + 18 * tri((i + 1) * 0.019 + 0.8) + 7 * tri((i + 1) * 0.05);
      for (let y = Math.round(bot - 16 - h2); y < bot; y++) setD(x, y, rgb(n2 < h2 ? '#4f8579' : '#5f9a8b'));
      for (let y = bot - 18; y < bot - 10; y++) setD(x, y, rgb(y === bot - 18 ? '#a9e6f5' : '#77cfe8'));
      const t3 = Math.round(bot - 4 - (8 + 6 * Math.sin(i * 0.03 + 1) + 3 * Math.sin(i * 0.08)));
      for (let y = t3; y < bot; y++) setD(x, y, rgb(y === t3 ? '#7cc573' : y > t3 + 8 ? '#479150' : '#58a85b'));
      if (i % 9 === 4) { for (let y = t3 - 8; y < t3; y++) for (let xx = x - Math.floor((y - t3 + 9) / 3); xx <= x + Math.floor((y - t3 + 9) / 3); xx++) setD(xx, y, rgb('#2f7445')); }
      if (i % 13 === 6) setD(x, t3 + 5, rgb('#ffe27a'));
    }
  })();

  // ---------- свет и раскраска ----------
  const lerp = (a, b, k) => a + (b - a) * k;
  const LIGHTS = [ // x, y, цвет, сила ночью, сила днём, дальность
    [392, 226, 0.8, 1.0, 1.15, 1.5, 0.3, 120], // экран ноутбука
    [158, 152, 0.45, 0.9, 1.1, 0.9, 0.2, 80], // монитор
    [600, 182, 1.25, 0.85, 0.5, 0.9, 0, 64], // лампа на тумбочке
    [382, 52, 1.0, 0.75, 0.55, 0.28, 0, 140], // гирлянда
  ];
  function shade(t, k) {
    const n = 1 - k, W = FRAME_B, flick = 1 + 0.07 * Math.sin(t * 7) * Math.sin(t * 2.3); // экран чуть мерцает, как от видео
    const ar = lerp(0.36, 0.9, k), ag = lerp(0.39, 0.88, k), ab = lerp(0.7, 0.86, k);
    const rr = lerp(0.85, 1.0, k), rg = lerp(0.5, 0.95, k), rb = lerp(0.98, 0.8, k), rimP = lerp(0.6, 0.55, k); // свет из окна сверху-сзади: ночью сиреневый, днём солнечный
    const oc = [lerp(0.08, 0.3, k), lerp(0.07, 0.22, k), lerp(0.2, 0.3, k)];
    for (let y = 0, i = 0; y < SH; y++) for (let x = 0; x < SW; x++, i++) {
      const m = W.m[i], e = W.e[i];
      let r, g, b;
      if (m === GLASS) {
        const a = viewN[i] - 1, d = viewD[i] - 1;
        r = ((a >> 16 & 255) * n + (d >> 16 & 255) * k) / 255; g = ((a >> 8 & 255) * n + (d >> 8 & 255) * k) / 255; b = ((a & 255) * n + (d & 255) * k) / 255;
      } else if (e) {
        const f = W.s[i] === 2 ? n : 1, v = e - 1; // лампы и гирлянда днём выключены
        r = lerp(0.8, (v >> 16 & 255) / 255, f); g = lerp(0.78, (v >> 8 & 255) / 255, f); b = lerp(0.74, (v & 255) / 255, f);
      } else {
        const tn = W.t[i] - 1, nx = W.nx[i], ny = W.ny[i], nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const a0 = tn >= 0 ? (tn >> 16 & 255) / 255 : AR[m], a1 = tn >= 0 ? (tn >> 8 & 255) / 255 : AG[m], a2 = tn >= 0 ? (tn & 255) / 255 : AB[m];
        let lr = ar, lg = ag, lb = ab;
        const soft = SOFT[m], bay = BAYER[(y & 3) * 4 + (x & 3)];
        for (let l = 0; l < LIGHTS.length; l++) {
          const L = LIGHTS[l], dx = L[0] - x, dy = L[1] - y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
          let v = (nx * dx / dist * 0.8 + ny * dy / dist * 0.8 + nz * 0.6) * (L[5] * n + L[6] * k) * (l === 0 ? flick : 1) / (1 + (dist / L[7]) * (dist / L[7]));
          if (v <= 0.04) continue;
          v = soft ? Math.floor(v * 10 + bay) / 10 : v <= 0.16 ? 0 : Math.floor(v * 3 + 0.5) / 3; // фигуры — ступенями, как в мультфильме; стены и постель — плавно
          lr += L[2] * v; lg += L[3] * v; lb += L[4] * v;
        }
        let rim = Math.max(0, -(nx * 0.25 + ny * 0.95)) * (1.25 - nz) * rimP;
        if (SHINY[m] && ny < -0.28 && ny > -0.56 && x % 7 < 5) rim += 0.5; // блик на волосах — кольцом, с разрывами между прядями
        rim = soft ? Math.floor(rim * 10 + bay) / 10 : Math.floor(rim * 3 + 0.5) / 3;
        lr += rr * rim; lg += rg * rim; lb += rb * rim;
        const keep = KEEP[m];
        if (keep) { lr += (0.82 - lr) * keep; lg += (0.8 - lg) * keep; lb += (0.74 - lb) * keep; }
        if (W.s[i]) { lr *= 0.62; lg *= 0.62; lb *= 0.7; }
        r = a0 * lr; g = a1 * lg; b = a2 * lb;
      }
      const o = i * 4;
      px[o] = r > 1 ? 255 : r * 255; px[o + 1] = g > 1 ? 255 : g * 255; px[o + 2] = b > 1 ? 255 : b * 255; px[o + 3] = 255;
    }
    for (let y = 0; y < SH - 1; y++) for (let x = 0, i = y * SW; x < SW - 1; x++, i++) { // тёмный контур между разными предметами
      const o = W.o[i];
      for (let q = 0; q < 2; q++) {
        const j = q ? i + SW : i + 1, p = W.o[j];
        if (p === o || (o < 4 && p < 4) || W.e[i] || W.e[j]) continue;
        const c = (o > p ? i : j) * 4;
        px[c] = px[c] * 0.3 + oc[0] * 255 * 0.7; px[c + 1] = px[c + 1] * 0.3 + oc[1] * 255 * 0.7; px[c + 2] = px[c + 2] * 0.3 + oc[2] * 255 * 0.7;
      }
    }
    if (n > 0.05) for (const w of blink) if (Math.sin(t * 0.6 + w.p) < -0.3) for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { // окна города гаснут и загораются
      const c = ((w.y + j) * SW + w.x + i) * 4;
      if (W.m[c >> 2] !== GLASS) continue;
      px[c] = lerp(px[c], w.dark >> 16 & 255, n); px[c + 1] = lerp(px[c + 1], w.dark >> 8 & 255, n); px[c + 2] = lerp(px[c + 2], w.dark & 255, n);
    }
    // прозрачные занавески по краям окна: днём окно открыто, их уносит ветром
    const wind = 0.1 + 0.9 * k, sr = lerp(120, 255, k), sg = lerp(126, 255, k), sb = lerp(200, 255, k);
    for (const [x0, dir, ph] of [[226, 1, 0], [506, -1, 2]]) {
      const len = Math.round(150 - wind * 10 * (0.5 + 0.5 * Math.sin(t * 1.1 + ph)));
      for (let q = 0; q < len; q++) {
        const f = q / len, y = 50 + q, sway = dir * (wind * f * f * (30 + 18 * Math.sin(t * 1.6 + f * 4 + ph)) + Math.sin(t * 0.8 + f * 3) * f * 2);
        const ws = Math.round(32 + wind * f * 22 * (0.6 + 0.4 * Math.sin(t * 1.3 + f * 5 + ph))), xs = Math.round(x0 + sway - (dir < 0 ? ws - 32 : 0));
        for (let x = Math.max(0, xs); x < Math.min(SW, xs + ws); x++) {
          const i = y * SW + x;
          if (W.o[i] > 3) continue; // занавеска за нами и за мебелью
          const a = 0.26 + 0.12 * k + 0.1 * Math.sin((x - xs) * 0.7 + f * 6 + t * (0.6 + wind)), c = i * 4;
          px[c] = lerp(px[c], sr, a); px[c + 1] = lerp(px[c + 1], sg, a); px[c + 2] = lerp(px[c + 2], sb, a);
        }
      }
    }
    sc.putImageData(img, 0, 0);
    sc.globalCompositeOperation = 'screen'; // мягкие ореолы вокруг того, что светится
    const halo = (x, y, r, c, a) => { if (a < 0.01) return; const gr = sc.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); sc.fillStyle = gr; sc.fillRect(x - r, y - r, r * 2, r * 2); };
    halo(392, 230, 60, '150,225,255', 0.2 * flick * (1 - 0.7 * k)); halo(156, 154, 76, '110,205,255', 0.36 * (1 - 0.7 * k)); halo(600, 184, 62, '255,205,140', 0.5 * n);
    for (let x = 236, i = 0; x < 532; x += 14, i++) halo(x + 1, 49 + Math.round(3 * Math.sin(i * 0.9)), 9, ['255,217,142', '255,158,196', '159,232,255'][i % 3], 0.45 * n * (0.7 + 0.3 * Math.sin(t * 1.4 + i)));
    if (k > 0.02) { // сноп солнечного света из окна и пылинки в нём
      sc.fillStyle = `rgba(255,236,170,${0.16 * k})`;
      sc.beginPath(); sc.moveTo(GL.x + 10, GL.y); sc.lineTo(GL.x + GL.w, GL.y); sc.lineTo(GL.x + GL.w - 110, SH); sc.lineTo(GL.x - 190, SH); sc.fill();
      for (let i = 0; i < 18; i++) { sc.fillStyle = `rgba(255,247,216,${(0.6 * k * (0.5 + 0.5 * Math.sin(t * 0.9 + i))).toFixed(2)})`; sc.fillRect(Math.round(150 + (i * 53) % 330 + Math.sin(t * 0.3 + i) * 7), Math.round(70 + (i * 37) % 240 + Math.cos(t * 0.23 + i) * 6), 1, 1); }
    }
    sc.globalCompositeOperation = 'source-over';
  }

  // ---------- кадр: копия неподвижной сцены + то, что движется ----------
  function moving(t) {
    for (const key of Object.keys(STATIC)) FRAME_B[key].set(STATIC[key]);
    B = FRAME_B;
    if (t % 5.2 > 5.05) eyesHim(false); // моргает
    // его рука гладит её по волосам: ведёт от макушки вниз, приподнимает и возвращает
    const c = (t % 3.6) / 3.6, u = c < 0.4 ? c / 0.4 : c < 0.5 ? 1 : c < 0.8 ? 1 - (c - 0.5) / 0.3 : 0, lift = c >= 0.5 && c < 0.8 ? -3 : 0, e = u * u * (3 - 2 * u);
    const [hx, hy] = H(-9 - 9 * e, -23 + 11 * e + lift);
    capsule(hx - 2, hy - 1, hx - 12, hy + 8, 5, 5, SKIN_HIM, 98);
    ellipse(hx, hy, 9, 6, SKIN_HIM, 98, -0.5);
    dots([[hx - 4, hy + 3], [hx - 1, hy + 4], [hx + 2, hy + 4], [hx + 5, hy + 2]], '#d09a80');
    const wag = Math.sin(t * 5) * 3 * (Math.sin(t * 0.7) > 0.3 ? 1 : 0.15); // щенку что-то снится — хвост подрагивает
    capsule(286, 302, 296, 294 + wag, 3.5, 2.5, PUPPY, 99);
  }

  let vw = SW, vh = SH, scale = 1, camX = 0, k = 0, target = 0, clock = 0, hearts = [], nextHeart = 3;
  try { if (localStorage.getItem('room-mode') === 'day') k = target = 1; } catch {}

  function frame(dt) {
    clock += dt;
    k += Math.sign(target - k) * Math.min(Math.abs(target - k), dt / 2.2); // плавная смена дня и ночи
    moving(clock);
    shade(clock, k);
    const ox = vw > SW ? Math.floor((vw - SW) / 2) : -Math.round(camX), oy = Math.floor((vh - SH) / 2);
    out.fillStyle = k > 0.5 ? '#1b2440' : '#0b0f1c';
    out.fillRect(0, 0, vw, vh);
    out.drawImage(sceneCv, ox, oy);
    if (clock > nextHeart) { hearts.push({ x: 350 + Math.random() * 30, y: 132, age: 0 }); nextHeart = clock + 4 + Math.random() * 3; } // иногда над нами всплывает сердечко
    hearts = hearts.filter(h => (h.age += dt) < 3);
    for (const h of hearts) {
      const x = ox + Math.round(h.x + Math.sin(h.age * 2.2) * 3), y = oy + Math.round(h.y - h.age * 12);
      out.globalAlpha = Math.min(1, (3 - h.age) * 1.2);
      out.fillStyle = '#ff7aa8';
      for (const [a, b, w, hh] of [[0, 0, 3, 3], [4, 0, 3, 3], [0, 2, 7, 3], [1, 5, 5, 1], [2, 6, 3, 1], [3, 7, 1, 1]]) out.fillRect(x + a, y + b, w, hh);
      out.fillStyle = '#ffd0e0'; out.fillRect(x + 1, y + 1, 1, 1);
      out.globalAlpha = 1;
    }
  }

  // ---------- размер: пиксель картинки — целое число пикселей экрана; если сцена шире экрана, её можно двигать ----------
  const hint = document.getElementById('roomHint');
  function fit() {
    const Wp = main.clientWidth, Hp = main.clientHeight, dpr = devicePixelRatio || 1;
    if (!Wp || !Hp) return false;
    const snap = v => Math.max(1, Math.floor(v * dpr)) / dpr;
    scale = Wp > Hp * 1.15 ? snap(Math.min(Hp / SH, Wp / SW)) // широкий экран: сцена целиком
      : Math.min(snap(Hp / SH), snap(Wp / 190)); // узкий: в кадре мы вдвоём, остальное можно двигать
    vw = Math.ceil(Wp / scale); vh = Math.ceil(Hp / scale);
    cv.width = vw; cv.height = vh;
    cv.style.width = vw * scale + 'px'; cv.style.height = vh * scale + 'px';
    camX = Math.min(Math.max(0, SW - vw), Math.max(0, 372 - vw / 2));
    hint.hidden = vw >= SW;
    cv.style.cursor = vw >= SW ? '' : 'grab';
    return true;
  }

  let raf = 0, last = 0, acc = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    acc += Math.min(0.2, (now - last) / 1000); last = now;
    if (acc < 1 / 12) return; // 12 кадров в секунду — как в рисованной анимации
    frame(acc); acc = 0;
  }
  function play() {
    cancelAnimationFrame(raf);
    if (document.hidden || !fit()) return;
    frame(0);
    if (reduce.matches) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  let dragX = null;
  cv.addEventListener('pointerdown', e => { if (vw < SW) { dragX = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch {} } });
  cv.addEventListener('pointermove', e => {
    if (dragX === null) return;
    camX = Math.min(SW - vw, Math.max(0, camX - (e.clientX - dragX) / scale));
    dragX = e.clientX;
    hint.hidden = true;
    if (reduce.matches) frame(0);
  });
  for (const type of ['pointerup', 'pointercancel']) cv.addEventListener(type, () => { dragX = null; });

  const modeBtn = document.getElementById('roomMode');
  const label = () => { modeBtn.textContent = App.t(target ? 'toNight' : 'toDay'); document.body.classList.toggle('room-day', !!target); };
  modeBtn.onclick = () => {
    target = target ? 0 : 1;
    try { localStorage.setItem('room-mode', target ? 'day' : 'night'); } catch {}
    label();
    if (reduce.matches) { k = target; frame(0); }
  };
  label();

  const nav = document.querySelector('.topnav');
  const setNav = () => { document.body.style.setProperty('--nav-h', nav.offsetHeight + 'px'); };
  setNav();
  new ResizeObserver(() => { setNav(); play(); }).observe(main);
  document.addEventListener('visibilitychange', play);
  reduce.addEventListener('change', play);
  play();
})();
