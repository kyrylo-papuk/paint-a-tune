// «Моей мышке»: две эпохи одного экрана. Ёлка из букв — «сейчас», букет — отмотать назад, в «тогда».
import './flowers.css';
import './tree.css';
import { addText, translate } from '@/core/i18n';
import { createBouquet } from './bouquet';
import { createTree } from './tree';

addText({
  zh: {
    flowersTimeline: '时间线', flowersThen: '那时 · 花束', flowersNow: '现在 · 圣诞树', flowersTitle: '给我的小老鼠',
    flowersKicker: '为你写一棵树', flowersLove: '我爱你，我的', flowersHint: '拖动旋转 · 点点礼物 ♥',
    flowersTreeLabel: '一棵由字符组成的圣诞树慢慢长出来，挂满彩灯，树顶有星星，树下放着礼物；点一下礼物，会飞出爱心和我们的照片',
    flowersCodeFor: '# 这棵树上的每一个字符，都是为你放的', flowersCodeLove: '# 我爱你，我的小老鼠',
    flowersTreeWish: '愿这个冬天，有光，有礼物，有我。', flowersGrowAgain: '让树再长一次',
    flowersOverline: '一束会发光的花', flowersSub: '粉色玫瑰会慢慢盛开，白色鸡蛋花守在两旁。',
    flowersSceneLabel: '粉色玫瑰和白色鸡蛋花在星空下慢慢绽放',
    flowersBouquetLabel: '送给刘晚晴的花束：粉色玫瑰从画面中心生长，白色鸡蛋花环绕两侧，星星在夜空中闪烁。',
    flowersNameLabel: '每一颗星星都写着你的名字', flowersWish: '愿你一直被温柔和光包围。', flowersBloomAgain: '让花再开一次',
  },
  en: {
    flowersTimeline: 'Timeline', flowersThen: 'Then · the bouquet', flowersNow: 'Now · the tree', flowersTitle: 'For my little mouse',
    flowersKicker: 'A tree, written for you', flowersLove: 'I love you, my', flowersHint: 'drag to spin · tap the presents ♥',
    flowersTreeLabel: 'A Christmas tree made of letters slowly grows: strung with lights, a star on top and presents underneath. Tap a present and hearts and our photos fly out',
    flowersCodeFor: '# every letter of this tree was placed for you', flowersCodeLove: '# i love you, my little mouse',
    flowersTreeWish: 'May this winter bring you light, presents, and me.', flowersGrowAgain: 'Grow again',
    flowersOverline: 'A little bouquet of light', flowersSub: 'Pink roses bloom slowly, with white plumerias at their sides.',
    flowersSceneLabel: 'Pink roses and white plumerias slowly bloom under a starry sky',
    flowersBouquetLabel: 'A bouquet for 刘晚晴: pink roses grow from the centre, white plumerias surround them, and stars twinkle in the night sky.',
    flowersNameLabel: 'Every star carries your name', flowersWish: 'May you always be surrounded by gentleness and light.', flowersBloomAgain: 'Bloom again',
  },
});

// небо и слой сюрпризов лежат прямо в коробке приложения и не прокручиваются; всё остальное — в своей прокрутке
const MARKUP = `
  <canvas class="night-sky" aria-hidden="true"></canvas>
  <div class="flower-scroll">
    <div class="flower-main">
      <!-- линия времени: ёлка — сейчас, букет — отмотать назад -->
      <div class="era-switch" role="group" data-i18n-label="flowersTimeline">
        <button type="button" class="era-btn" data-era="flowers" aria-pressed="false">
          <span class="era-rewind" aria-hidden="true">◂◂</span>
          <span data-i18n="flowersThen"></span>
        </button>
        <span class="era-track" aria-hidden="true"><i></i></span>
        <button type="button" class="era-btn" data-era="tree" aria-pressed="true">
          <span data-i18n="flowersNow"></span>
        </button>
      </div>

      <div class="era" data-view="tree">
        <div class="tree-stage">
          <header class="tree-head">
            <p class="tree-kicker" aria-hidden="true"><span>02</span><span class="line"></span><span data-i18n="flowersKicker"></span></p>
            <h1 data-i18n="flowersTitle"></h1>
            <p class="tree-love"><span data-i18n="flowersLove"></span><strong>刘晚晴</strong><i aria-hidden="true">♥</i></p>
          </header>
          <section class="ascii-scene">
            <canvas class="ascii-glow" aria-hidden="true"></canvas>
            <canvas class="ascii-canvas" role="img" data-i18n-label="flowersTreeLabel"></canvas>
            <div class="tree-hud tree-hud-time"><i></i>t <span data-hud="t">0.00</span>s</div>
            <div class="tree-hud tree-hud-stats"><div class="tree-hud-for">for 刘晚晴 ♥</div><div>rotation <span data-hud="rot">0.00</span>°   lights <span data-hud="lights">0</span></div><div>letters <span data-hud="letters">0</span></div></div>
            <div class="tree-hud tree-hud-hint" data-i18n="flowersHint"></div>
          </section>
        </div>
        <div class="tree-below">
          <div class="code-strip">
            <div class="code-bar"><span>tree_for_my_mouse.py</span><span class="run"><i></i>running · 30 fps</span></div>
            <pre class="code"><span class="row"><span class="ln">1</span><span class="k">def</span> <span class="f">grow</span>(tree, for_whom=<span class="s">"刘晚晴"</span>):</span><span class="row on"><span class="ln">2</span>    <span class="c" data-i18n="flowersCodeFor"></span></span><span class="row"><span class="ln">3</span>    <span class="k">for</span> letter <span class="k">in</span> tree.letters:</span><span class="row"><span class="ln">4</span>        letter.glow(warmth=love * <span class="n">365</span>)</span><span class="row"><span class="ln">5</span>    <span class="k">return</span> tree  <span class="c" data-i18n="flowersCodeLove"></span></span></pre>
          </div>
          <footer class="flower-foot">
            <p data-i18n="flowersTreeWish"></p>
            <button type="button" data-replay="tree"><span aria-hidden="true">✦</span> <span data-i18n="flowersGrowAgain"></span></button>
          </footer>
        </div>
      </div>

      <div class="era" data-view="flowers" hidden>
        <div class="opening" aria-hidden="true"><span>01</span><span class="line"></span><span>为你写一束花</span></div>
        <header class="flower-head">
          <p class="overline" data-i18n="flowersOverline"></p>
          <h1><span data-i18n="flowersTitle"></span><span class="asterisk"> ✳</span></h1>
          <p class="flower-sub" data-i18n="flowersSub"></p>
        </header>

        <section class="scene" data-i18n-label="flowersSceneLabel">
          <div class="scene-glow" aria-hidden="true"></div>
          <svg class="bouquet" viewBox="0 0 900 720" role="img" data-i18n-label="flowersBouquetLabel" preserveAspectRatio="xMidYMid meet"></svg>
          <div class="name-plaque">
            <span class="name-line" aria-hidden="true"></span>
            <span class="name-label" data-i18n="flowersNameLabel"></span>
            <strong>刘晚晴</strong>
            <span class="name-line" aria-hidden="true"></span>
          </div>
        </section>

        <footer class="flower-foot">
          <p data-i18n="flowersWish"></p>
          <button type="button" data-replay="flowers"><span aria-hidden="true">✦</span> <span data-i18n="flowersBloomAgain"></span></button>
        </footer>
      </div>
    </div>
  </div>
  <div class="burst-layer" aria-hidden="true"></div>`;

type Era = 'tree' | 'flowers';

export function mount(root: HTMLElement): () => void {
  root.innerHTML = MARKUP;
  translate(root);
  const $ = <T extends Element = HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;

  const tree = createTree({
    scene: $('.ascii-scene'), canvas: $<HTMLCanvasElement>('.ascii-canvas'), glow: $<HTMLCanvasElement>('.ascii-glow'),
    stage: $('.tree-stage'), covers: [$('.tree-head'), $('.era-switch')],
    hud: { t: $('[data-hud="t"]'), rot: $('[data-hud="rot"]'), lights: $('[data-hud="lights"]'), letters: $('[data-hud="letters"]') },
    burstLayer: $('.burst-layer'),
  });
  const bouquet = createBouquet({ host: root, svg: $<SVGSVGElement>('.bouquet'), sky: $<HTMLCanvasElement>('.night-sky') });

  const views: Record<Era, HTMLElement> = { tree: $('[data-view="tree"]'), flowers: $('[data-view="flowers"]') };
  const eraButtons = root.querySelectorAll<HTMLButtonElement>('.era-btn');
  let era: Era | null = null; // эпоха живёт только в памяти: каждый раз открываемся с ёлки
  function setEra(next: Era): void {
    if (next === era) return;
    era = next;
    const now = era === 'tree';
    root.classList.toggle('era-tree', now);
    root.classList.toggle('era-past', !now); // точка на линии времени уезжает влево
    views.tree.hidden = !now;
    views.flowers.hidden = now;
    eraButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.era === era)));
    if (now) { bouquet.stop(); tree.start(); } else { tree.stop(); bouquet.start(); }
  }

  eraButtons.forEach(button => button.addEventListener('click', () => setEra(button.dataset.era as Era)));
  const replayTree = $<HTMLButtonElement>('[data-replay="tree"]'), replayBloom = $<HTMLButtonElement>('[data-replay="flowers"]');
  replayTree.onclick = () => { tree.start(); replayTree.blur(); };
  replayBloom.onclick = () => { bouquet.grow(); replayBloom.blur(); };
  setEra('tree');

  return () => {
    tree.destroy();
    bouquet.destroy();
    root.classList.remove('era-tree', 'era-past');
    root.replaceChildren();
  };
}
