// Письма мышонку. «Сейчас» — зимнее письмо на бумаге с зайчиком (сцену за ним рисует winter.js),
// «тогда» — первое письмо: стих на 3D-листе рисовой бумаги и летящие объёмные фонарики.
const { t, store } = App;

App.addText({
  zh: {
    pageTitle: '给小老鼠的信 · 小小紫禁城', eyebrow: '一封写给你的信', eyebrowWinter: '下雪天写给你的信', noLetter: '信还在路上……', sign: '—— 永远爱你的 {name}',
    eraThen: '那时 · 灯笼下的信', eraNow: '现在 · 冬天的信', bunny: '小兔子在啃信，摸摸它',
    edit: '✎ 写信', editDraft: '✎ 草稿还没保存，点这里', editTitle: '冬天的信', titlePh: '标题', subPh: '副标题（可以不填）',
    textPh: '正文：空一行分段，**这样** 包住的一段会加粗', editHint: '信保存在有密码的数据库里，不在代码里。', save: '保存', cancel: '取消',
  },
  en: {
    pageTitle: 'A letter for my little mouse · Our Little Palace', eyebrow: 'A letter written for you', eyebrowWinter: 'A letter for a snowy day', noLetter: 'The letter is still on its way…', sign: '— Forever yours, {name}',
    eraThen: 'Then · the lantern letter', eraNow: 'Now · the winter letter', bunny: 'A bunny nibbling the letter — pet it',
    edit: '✎ Write the letter', editDraft: '✎ The draft is not saved yet — open', editTitle: 'The winter letter', titlePh: 'Title', subPh: 'Subtitle (optional)',
    textPh: 'Text: a blank line starts a new stanza, a stanza wrapped in **stars** is bold', editHint: 'The letter is kept in the password-protected database, not in the code.', save: 'Save', cancel: 'Cancel',
  },
});
App.translate();
document.title = t('pageTitle');

const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('bunny').setAttribute('aria-label', t('bunny'));

// ---------- письма: тексты хранятся в базе под паролем, не в коде ----------
// letters/winter — зимнее письмо; остальные записи — прежние письма, из них показываем самое свежее

let saved = null, shownWinter = '', shownOld = '';
const signOf = letter => t('sign').replace('{name}', App.names[letter.from] || App.names.a);
const canEdit = App.unlocked && App.me === 'a'; // письмо пишет автор
const draftPending = () => { // черновик из private/ ещё не сохранён в базу (или отличается от сохранённого)
  const d = window.LETTER_DRAFT;
  return !!d && (!saved || saved.title !== d.title || (saved.sub || '') !== (d.sub || '') || saved.text !== d.text);
};

const reveal = reduce ? null : new IntersectionObserver(entries => { // строфы проявляются, когда до них дочитали
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
}, { rootMargin: '0px 0px -6% 0px' });

function showWinter() {
  const letter = saved || window.LETTER_DRAFT || null;
  $('wEdit').hidden = !canEdit;
  $('wEdit').textContent = t(draftPending() ? 'editDraft' : 'edit');
  $('wEdit').classList.toggle('draft', draftPending());
  const key = letter ? [letter.at || 'draft', letter.title, String(letter.text || '').length].join(':') : '-';
  if (key === shownWinter) return;
  shownWinter = key;
  $('wEmpty').hidden = !!letter;
  $('wTitle').textContent = letter ? String(letter.title || '') : '';
  $('wSub').textContent = letter ? String(letter.sub || '') : '';
  $('wSign').textContent = letter ? signOf(letter) : '';
  const body = $('wBody');
  body.replaceChildren();
  const stanzas = letter ? String(letter.text || '').replace(/\r/g, '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean) : [];
  for (let text of stanzas) { // пустая строка делит строфы; строфа в **звёздочках** — выделенная
    const strong = /^\*\*[\s\S]+\*\*$/.test(text);
    if (strong) text = text.slice(2, -2).trim();
    const stanza = document.createElement('p');
    stanza.className = 'stanza' + (strong ? ' strong' : '') + (/^[\s❤♥️]+$/.test(text) ? ' heart' : '');
    for (const row of text.split('\n')) {
      const line = document.createElement('span');
      line.className = 'line';
      line.textContent = row.trim();
      stanza.append(line);
    }
    body.append(stanza);
    if (reveal) reveal.observe(stanza);
  }
}

function showOld(letter) {
  const key = letter ? (letter.at || 0) + ':' + String(letter.text || '').length : '-';
  if (key === shownOld) return;
  shownOld = key;
  $('lEmpty').hidden = !!letter;
  $('lTitle').textContent = letter ? String(letter.title || '') : '';
  $('lSign').textContent = letter ? signOf(letter) : '';
  const lines = letter ? String(letter.text || '').split('\n').map(s => s.trim()).filter(Boolean) : [];
  const body = $('lBody');
  body.replaceChildren();
  for (let i = 0; i < lines.length; i += 2) { // строки стиха идут парами
    const stanza = document.createElement('p');
    stanza.className = 'stanza';
    lines.slice(i, i + 2).forEach((text, j) => {
      const line = document.createElement('span');
      line.className = 'line';
      line.style.setProperty('--i', i + j);
      line.textContent = text;
      stanza.append(line);
    });
    body.append(stanza);
  }
}

store.on(data => {
  const all = data.letters || {};
  saved = all.winter || null;
  showWinter();
  showOld(Object.entries(all).filter(([key]) => key !== 'winter').map(([, letter]) => letter).sort((a, b) => (b.at || 0) - (a.at || 0))[0]);
});

// на локальном сервере подхватываем черновик из private/ (в репозиторий эта папка не попадает)
if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  const draft = document.createElement('script');
  draft.src = 'private/winter-letter.js';
  draft.onload = showWinter;
  document.head.append(draft);
}

// окно «написать письмо»: сохраняет зимнее письмо в защищённую базу
$('wEdit').onclick = () => {
  const from = draftPending() ? window.LETTER_DRAFT : saved || {};
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<form class="w-editor"><h2></h2><input name="title" maxlength="120" autocomplete="off" required>
    <input name="sub" maxlength="160" autocomplete="off"><textarea name="text" maxlength="20000" required></textarea>
    <p class="hint"></p><div class="actions"><button type="button" class="btn-soft"></button><button type="submit" class="btn-red"></button></div></form>`;
  const form = m.querySelector('form'), f = form.elements;
  m.querySelector('h2').textContent = t('editTitle');
  m.querySelector('.hint').textContent = t('editHint');
  m.querySelector('.btn-soft').textContent = t('cancel');
  m.querySelector('.btn-red').textContent = t('save');
  f.title.placeholder = t('titlePh'); f.title.value = from.title || '';
  f.sub.placeholder = t('subPh'); f.sub.value = from.sub || '';
  f.text.placeholder = t('textPh'); f.text.value = from.text || '';
  m.querySelector('.btn-soft').onclick = () => m.remove();
  m.onclick = e => { if (e.target === m) m.remove(); };
  form.onsubmit = async e => {
    e.preventDefault();
    await store.set('letters/winter', { title: f.title.value.trim(), sub: f.sub.value.trim(), text: f.text.value.replace(/\r/g, '').trim(), from: App.me, at: Date.now() });
    m.remove();
  };
  document.body.append(m);
};

// лист первого письма чуть поворачивается за курсором — так видна глубина
if (!reduce) {
  addEventListener('pointermove', e => {
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
    $('letter').style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
    $('letter').style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg');
  }, { passive: true });
}

// ---------- фонарики: дальние маленькие и тусклые, ближние большие и яркие, каждый вращается ----------

const cv = $('lanterns'), cx = cv.getContext('2d');
let W = 0, H = 0, lanterns = [], stars = [];

function spawn(anywhere) {
  const z = Math.random() ** 1.4;
  return {
    x: Math.random() * W,
    y: anywhere ? Math.random() * H : H + 120,
    z,
    s: 16 + z * z * 70, // размер
    vy: 5 + z * 18, // пикселей в секунду — плывут медленно
    phase: Math.random() * Math.PI * 2, // поворот вокруг своей оси
    spin: (0.25 + Math.random() * 0.35) * (Math.random() < 0.5 ? -1 : 1),
    sway: Math.random() * Math.PI * 2,
  };
}

function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  W = innerWidth;
  H = innerHeight;
  cv.width = W * dpr;
  cv.height = H * dpr;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  lanterns = Array.from({ length: Math.round(Math.min(24, Math.max(10, W / 70))) }, () => spawn(true));
  stars = Array.from({ length: Math.round(W * H / 9000) }, () => ({
    x: Math.random() * W, y: Math.random() * H * 0.8, r: Math.random() * 1.3 + 0.3, p: Math.random() * 6,
  }));
}

function drawLantern(L, x, y) {
  const s = L.s, rx = s * 0.5, ry = s * 0.42, a = 0.35 + 0.65 * L.z;
  cx.globalAlpha = a;

  const glow = cx.createRadialGradient(x, y, 0, x, y, s * 1.6); // свет вокруг
  glow.addColorStop(0, 'rgba(255,150,70,.45)');
  glow.addColorStop(1, 'rgba(255,120,50,0)');
  cx.fillStyle = glow;
  cx.beginPath();
  cx.arc(x, y, s * 1.6, 0, Math.PI * 2);
  cx.fill();

  cx.strokeStyle = 'rgba(230,180,80,.7)'; // шнурок
  cx.lineWidth = Math.max(1, s * 0.02);
  cx.beginPath();
  cx.moveTo(x, y - ry - s * 0.1);
  cx.lineTo(x, y - ry - s * 0.4);
  cx.stroke();

  const body = cx.createRadialGradient(x - rx * 0.3, y - ry * 0.35, s * 0.05, x, y, rx * 1.1);
  body.addColorStop(0, '#ffd08a');
  body.addColorStop(0.35, '#f0463a');
  body.addColorStop(0.8, '#c41f2c');
  body.addColorStop(1, '#7d0e1b');
  cx.fillStyle = body;
  cx.beginPath();
  cx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  cx.fill();

  // рёбра каркаса: видимые спереди, сдвигаются по кругу — так фонарик «вращается»
  cx.lineWidth = Math.max(0.8, s * 0.022);
  for (let k = 0; k < 8; k++) {
    const ang = L.phase + (k * Math.PI) / 4;
    if (Math.sin(ang) <= 0) continue;
    const c = Math.cos(ang);
    cx.strokeStyle = `rgba(110,10,20,${0.25 + 0.35 * Math.sin(ang)})`;
    cx.beginPath();
    cx.ellipse(x, y, Math.abs(c) * rx + 0.01, ry, 0, -Math.PI / 2, Math.PI / 2, c < 0);
    cx.stroke();
  }

  cx.fillStyle = '#e7b54a'; // золотые крышки
  cx.fillRect(x - rx * 0.42, y - ry - s * 0.09, rx * 0.84, s * 0.11);
  cx.fillRect(x - rx * 0.42, y + ry - s * 0.02, rx * 0.84, s * 0.11);

  const swing = Math.sin(L.sway * 1.3) * s * 0.06; // кисточка
  cx.strokeStyle = '#d8323a';
  cx.lineWidth = Math.max(1, s * 0.035);
  cx.beginPath();
  cx.moveTo(x, y + ry + s * 0.09);
  cx.quadraticCurveTo(x + swing * 0.5, y + ry + s * 0.3, x + swing, y + ry + s * 0.52);
  cx.stroke();
  cx.globalAlpha = 1;
}

let mx = 0, my = 0, tx = 0, ty = 0, last = performance.now(), raf = 0, clock = 0;
addEventListener('pointermove', e => { tx = e.clientX / W - 0.5; ty = e.clientY / H - 0.5; }, { passive: true });

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  mx += (tx - mx) * 0.03;
  my += (ty - my) * 0.03;
  cx.clearRect(0, 0, W, H);

  for (const st of stars) { // тихо мерцающие звёзды
    cx.globalAlpha = 0.35 + 0.35 * Math.sin(clock * 1.2 + st.p);
    cx.fillStyle = '#fff4dc';
    cx.beginPath();
    cx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    cx.fill();
  }
  cx.globalAlpha = 1;

  lanterns.sort((a, b) => a.z - b.z); // сначала дальние
  for (const L of lanterns) {
    L.y -= L.vy * dt;
    L.phase += L.spin * dt;
    L.sway += dt * 0.5;
    if (L.y < -L.s * 1.5) Object.assign(L, spawn(false));
    const x = L.x + Math.sin(L.sway) * 18 * (0.3 + L.z) - mx * 60 * L.z;
    const y = L.y - my * 30 * L.z;
    drawLantern(L, x, y);
  }
  if (!reduce && !document.hidden && era === 'lanterns') raf = requestAnimationFrame(frame);
}

// ---------- две эпохи: зимнее письмо сейчас, письмо с фонариками — «отмотать назад» ----------

const views = { winter: $('eraWinter'), lanterns: $('eraLanterns') };
const eraButtons = document.querySelectorAll('.era-btn');
const themeColor = document.querySelector('meta[name="theme-color"]');
let era = '';

function playLanterns() {
  cancelAnimationFrame(raf);
  if (era !== 'lanterns') return;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}

function setEra(next) {
  if (next === era) return;
  era = next;
  const winter = era === 'winter';
  document.body.classList.toggle('era-winter', winter);
  document.body.classList.toggle('era-lanterns', !winter);
  views.winter.hidden = !winter;
  views.lanterns.hidden = winter;
  eraButtons.forEach(button => button.setAttribute('aria-pressed', button.dataset.era === era));
  themeColor.content = winter ? '#131a3e' : '#120b22';
  try { history.replaceState(null, '', winter ? location.pathname + location.search : '#lanterns'); } catch {}
  scrollTo(0, 0);
  if (winter) Winter.start();
  else { Winter.stop(); resize(); }
  playLanterns();
}

eraButtons.forEach(button => button.addEventListener('click', () => setEra(button.dataset.era)));
document.addEventListener('visibilitychange', () => { if (!document.hidden && !reduce) playLanterns(); });
let resizeTimer;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (era === 'lanterns') { resize(); if (reduce) frame(performance.now()); } }, 150);
});

setEra(location.hash === '#lanterns' ? 'lanterns' : 'winter');
