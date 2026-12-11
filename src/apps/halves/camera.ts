// Камера для моей половинки: снять себя прямо здесь, глядя на вторую половину рядом. Снимок потом подгоняют в той же рамке, что и фото из галереи.
import { t } from '@/core/i18n';
import type { Who } from '@/core/session';
import type { ModalHost } from './dialog';
import { btn, el, ICON } from './dom';
import { freeCanvas } from './image';
import type { Challenge, Halves } from './model';
import { partnerPane } from './partner';

const COUNT_FROM = 3;   // таймер: столько секунд, чтобы успеть встать в позу
const QUALITY = .92;

export interface CameraOptions {
  challenge: Challenge;
  me: Who;
  other: Who;
  /** имя второго */
  partner: string;
  /** снимок сделан — дальше его подгоняют в рамке */
  shot(photo: Blob): void;
  /** «выбрать из галереи» */
  browse(): void;
  /** задание удалили, пока камера была открыта */
  gone(): void;
}

/** Есть ли у страницы доступ к камере вообще: без https браузер его не даёт. */
export const canShoot = (): boolean => typeof navigator.mediaDevices?.getUserMedia === 'function';

export function openCamera(host: ModalHost, state: Halves, o: CameraOptions): void {
  const id = o.challenge.id;
  let stream: MediaStream | null = null, ready = false, attempt = 0, counting = 0, timerOn = false;
  // телефон различает переднюю и заднюю камеру; у компьютера их просто список — тогда листаем по одной
  let facing: 'user' | 'environment' = 'user', devices: string[] = [], device = -1, byFacing = true;
  let showPartner: (blob: string | null) => void = () => {};

  const stop = (): void => {
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    ready = false;
  };
  const modal = host.open({
    label: t('halvesCam'), className: 'hv-modal-crop', backdrop: false,
    sync(next) {
      if (!next.challenges.some(c => c.id === id)) { modal.close(); o.gone(); } else showPartner(next.pics[id]?.[o.other]?.blob ?? null);
    },
    onClose() {
      attempt++;   // камера, которая ещё только открывается, уже не нужна
      window.clearInterval(counting);
      document.removeEventListener('visibilitychange', onVisible);
      stop();
      video.srcObject = null;
    },
  });

  const sheet = el('div', `hv-sheet hv-crop hv-cam is-${o.me} is-loading`);
  sheet.innerHTML = `
    <header class="hv-crop-head"><h3 class="hv-sheet-title"><span class="hv-emoji" aria-hidden="true"></span><span></span></h3><p class="hv-crop-hint"></p></header>
    <div class="hv-edge-row"><span class="hv-edge"></span><i></i></div>
    <div class="hv-stage">
      <div class="hv-mine"><video playsinline muted></video><p class="hv-mine-note"></p><span class="hv-cam-count" aria-live="assertive"></span></div>
      <div class="hv-theirs"></div>
    </div>
    <div class="hv-tools hv-cam-tools"></div>
    <p class="hv-msg" role="alert" hidden></p>
    <div class="hv-actions"></div>`;
  const $ = <T extends HTMLElement>(selector: string): T => sheet.querySelector<T>(selector)!;
  const video = $<HTMLVideoElement>('video'), note = $('.hv-mine-note'), count = $('.hv-cam-count'), msg = $('.hv-msg');
  const tool = (icon: string, text: string): HTMLButtonElement => {
    const button = btn('hv-tool');
    button.innerHTML = icon;
    button.append(el('span', '', text));
    return button;
  };
  const flip = tool(ICON.flip, t('halvesCamFlip')), timer = tool(ICON.timer, t('halvesCamTimer'));
  const shutter = btn('hv-shutter', undefined, t('halvesShoot'));
  const gallery = btn('btn-soft', t('halvesGallery')), retry = btn('btn-soft', t('halvesRetry')), no = btn('btn-soft', t('halvesCancel'));

  $('.hv-emoji').textContent = o.challenge.emoji;
  $('.hv-sheet-title span:last-child').textContent = o.challenge.title;
  $('.hv-crop-hint').textContent = o.challenge.by ? t('halvesCropHint') : o.challenge.hint;
  const edge = t('halvesEdge', { name: o.partner });
  $('.hv-edge').textContent = o.me === 'a' ? `${edge} ↓` : `↓ ${edge}`;
  flip.hidden = retry.hidden = true;
  timer.setAttribute('aria-pressed', 'false');
  $('.hv-cam-tools').append(flip, shutter, timer);
  $('.hv-actions').append(gallery, retry, no);

  const say = (text: string): void => {
    msg.textContent = text;
    msg.hidden = !text;
  };
  /** Что сейчас с камерой: открывается, готова или не открылась (тогда остаются «ещё раз» и галерея). */
  const show = (now: 'loading' | 'ready' | 'failed', why = ''): void => {
    ready = now === 'ready';
    sheet.classList.toggle('is-loading', now === 'loading');
    sheet.classList.toggle('is-failed', now === 'failed');
    note.textContent = now === 'loading' ? t('halvesCamStart') : now === 'failed' ? t('halvesCamOff') : '';
    note.hidden = ready;
    shutter.disabled = timer.disabled = !ready;
    flip.disabled = now === 'loading';
    retry.hidden = now !== 'failed';
    say(why);
  };

  // ---------- камера ----------
  async function start(): Promise<void> {
    const mine = ++attempt;
    cancelCount();
    stop();
    show('loading');
    const want: MediaTrackConstraints = { width: { ideal: 1920 }, height: { ideal: 1440 } };
    if (byFacing || device < 0) want.facingMode = facing;
    else want.deviceId = { exact: devices[device] };
    try {
      const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: want });
      if (mine !== attempt || modal.closed) {   // пока спрашивали разрешение, окошко закрыли или камеру переключили ещё раз
        for (const track of got.getTracks()) track.stop();
        return;
      }
      stream = got;
      const track = got.getVideoTracks()[0], settings = track.getSettings();
      // передняя камера показывает нас как зеркало — так и снимаем: что видишь у края, то и получится. Задняя снимает как есть
      byFacing = !!settings.facingMode;
      sheet.classList.toggle('is-mirror', settings.facingMode !== 'environment');
      track.addEventListener('ended', () => {   // камеру забрали или выдернули: и отсчёт уже ни к чему
        if (stream !== got) return;
        cancelCount();
        show('failed', t('halvesCamBusy'));
      });
      video.srcObject = got;
      await video.play();
      if (mine !== attempt || modal.closed) return;
      show('ready');
      void listCameras(settings.deviceId);
    } catch (err) {
      if (mine !== attempt || modal.closed) return;
      console.warn(err);
      stop();
      const name = err instanceof DOMException ? err.name : '';
      show('failed', t(name === 'NotAllowedError' || name === 'SecurityError' ? 'halvesCamDenied'
        : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'halvesCamNone' : 'halvesCamBusy'));
    }
  }

  /** Сколько камер у устройства: названия и id браузер отдаёт только после разрешения. Одна — кнопка «другая камера» не нужна. */
  async function listCameras(current?: string): Promise<void> {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      devices = all.filter(d => d.kind === 'videoinput' && d.deviceId).map(d => d.deviceId);
    } catch {
      devices = [];
    }
    if (modal.closed) return;
    if (device < 0 && current) device = devices.indexOf(current);
    flip.hidden = devices.length < 2;
  }

  flip.onclick = () => {
    if (byFacing) facing = facing === 'user' ? 'environment' : 'user';
    else device = (Math.max(device, 0) + 1) % devices.length;
    void start();
  };
  retry.onclick = () => void start();

  // вернулись на вкладку: телефон мог забрать камеру, пока страницы не было видно
  const onVisible = (): void => {
    if (document.hidden || modal.closed) return;
    const track = stream?.getVideoTracks()[0];
    if (!track || track.readyState === 'ended') void start();
    else if (video.paused) video.play().catch(() => { if (!modal.closed) void start(); });   // окошко могли закрыть, пока картинка оживала: тогда камеру не трогаем
  };
  document.addEventListener('visibilitychange', onVisible);

  // ---------- снимок ----------
  function snap(): void {
    const width = video.videoWidth, height = video.videoHeight;
    if (!ready || !width || !height) return;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return say(t('halvesFailed'));
    if (sheet.classList.contains('is-mirror')) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);
    shutter.disabled = true;
    canvas.toBlob(photo => {
      freeCanvas(canvas);
      if (modal.closed) return;
      if (photo) return o.shot(photo);   // рамка для подгонки встаёт на место камеры — та при этом выключается
      shutter.disabled = false;
      say(t('halvesFailed'));
    }, 'image/jpeg', QUALITY);
  }

  function cancelCount(): void {
    window.clearInterval(counting);
    counting = 0;
    count.textContent = '';
    sheet.classList.remove('is-counting');
  }

  timer.onclick = () => {
    timerOn = !timerOn;
    timer.setAttribute('aria-pressed', String(timerOn));
  };
  shutter.onclick = () => {
    if (counting) return cancelCount();   // передумал — второе нажатие останавливает отсчёт
    if (!ready) return;
    if (!timerOn) return snap();
    let left = COUNT_FROM;
    count.textContent = String(left);
    sheet.classList.add('is-counting');
    counting = window.setInterval(() => {
      if (--left > 0) {
        count.textContent = String(left);
        return;
      }
      cancelCount();
      snap();
    }, 1000);
  };
  gallery.onclick = () => {
    modal.close();
    o.browse();
  };
  no.onclick = () => modal.close();

  modal.el.append(sheet);
  showPartner = partnerPane($('.hv-theirs'), modal, o.partner);
  showPartner(state.pics[id]?.[o.other]?.blob ?? null);
  shutter.focus({ preventScroll: true });
  void start();
}
