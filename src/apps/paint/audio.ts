// Звук: каждая нота складывается из нескольких синусоид-обертонов со своей громкостью и затуханием.
import { ROWS } from './tunes';

export type Sound = 'handpan' | 'xylo';

const SCALE = [0, 3, 5, 7, 10]; // минорная пентатоника: любой рисунок звучит красиво
const BASE = 50;                 // нижняя нота — D3

// обертоны: [множитель частоты, громкость, время затухания в секундах]
const SOUNDS: Record<Sound, { attack: number; partials: [mul: number, gain: number, decay: number][] }> = {
  handpan: { attack: 0.012, partials: [[1, 1, 2.2], [1.003, 0.4, 2], [2, 0.35, 1.2], [3, 0.1, 0.6]] },
  xylo:    { attack: 0.002, partials: [[1, 1, 0.6], [3, 0.25, 0.15], [6, 0.08, 0.05]] },
};

function freq(row: number): number {
  const i = ROWS - 1 - row; // верхний ряд — самая высокая нота
  const midi = BASE + 12 * Math.floor(i / 5) + SCALE[i % 5];
  return 440 * 2 ** ((midi - 69) / 12);
}

export interface Synth {
  /** Время звука прямо сейчас, в секундах (0, пока он ни разу не включался). */
  readonly now: number;
  /** Включить звук и вернуть его время. Зовётся из нажатий: без действия человека браузер звук не даёт. */
  wake(): number;
  /** Сыграть ноту ряда row в момент at (по времени звука). */
  note(sound: Sound, row: number, at: number, vol?: number): void;
  /** Оборвать всё, что звучит, и отпустить звуковое устройство. После этого синтезатор молчит. */
  close(): void;
}

export function createSynth(): Synth {
  let ctx: AudioContext | null = null, master: GainNode | null = null, closed = false;
  return {
    get now() { return ctx ? ctx.currentTime : 0; },
    wake() {
      if (closed) return 0;
      if (!ctx) {
        ctx = new AudioContext();
        const comp = ctx.createDynamicsCompressor();
        master = ctx.createGain();
        master.gain.value = 0.7;
        master.connect(comp).connect(ctx.destination);
      }
      if (ctx.state !== 'running') void ctx.resume().catch(() => { /* браузер пока не разрешил звук — попробуем со следующим нажатием */ });
      return ctx.currentTime;
    },
    note(sound, row, at, vol = 1) {
      if (!ctx || !master) return;
      const s = SOUNDS[sound], f = freq(row);
      for (const [mul, gain, decay] of s.partials) {
        const osc = ctx.createOscillator(), env = ctx.createGain();
        osc.frequency.value = f * mul;
        env.gain.setValueAtTime(0, at);
        env.gain.linearRampToValueAtTime(gain * vol * 0.3, at + s.attack);
        env.gain.exponentialRampToValueAtTime(0.0001, at + s.attack + decay);
        osc.connect(env).connect(master);
        osc.start(at);
        osc.stop(at + s.attack + decay + 0.05);
      }
    },
    close() {
      closed = true;
      void ctx?.close().catch(() => { /* уже закрыт */ });
      ctx = master = null;
    },
  };
}
