// Музыка дома: несколько спокойных мелодий, которые играются прямо в браузере (Web Audio) — без файлов и чужих лицензий.
// У каждого места свои: в домике — музыкальная шкатулка у камина и гучжэн у реки, в городе — лоу-фай под дождь и ночные огни.
// Мелодия не записана нотами, а сочиняется из лада и аккордов по «зерну»: каждый раз та же, но длинная и не надоедает.
import type { PlaceId } from './data';

type Lead = 'bell' | 'keys' | 'pluck' | 'flute';
type Comp = 'pad' | 'keys' | 'harp' | 'arp';

interface Track {
  key: string;
  place: PlaceId;
  bpm: number;
  /** нижняя нота аккордов (MIDI) */
  root: number;
  /** аккорды по тактам, в полутонах от root */
  chords: number[][];
  /** лад мелодии, полутоны внутри октавы */
  scale: number[];
  lead: Lead;
  comp: Comp;
  /** 0 — без ударных, 1 — тихие, 2 — бит */
  drums: 0 | 1 | 2;
  swing: number;
  /** доля пауз в мелодии */
  rest: number;
  /** до какой частоты звук «тёплый» */
  tone: number;
  seed: number;
}

export const TRACKS: readonly Track[] = [
  { key: 'fireside', place: 'village', bpm: 68, root: 53, chords: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]],
    scale: [0, 2, 4, 7, 9], lead: 'bell', comp: 'pad', drums: 0, swing: 0, rest: 0.35, tone: 5200, seed: 7 },
  { key: 'river', place: 'village', bpm: 76, root: 50, chords: [[0, 7, 12, 16], [9, 16, 21], [2, 9, 14, 19], [7, 14, 19, 23]],
    scale: [0, 2, 4, 7, 9], lead: 'pluck', comp: 'harp', drums: 1, swing: 0, rest: 0.3, tone: 6000, seed: 21 },
  { key: 'rain', place: 'city', bpm: 74, root: 48, chords: [[2, 5, 9, 12, 16], [7, 11, 14, 17, 21], [0, 4, 7, 11, 14], [9, 12, 16, 19, 23]],
    scale: [0, 2, 4, 7, 9, 11], lead: 'keys', comp: 'keys', drums: 2, swing: 0.17, rest: 0.55, tone: 3400, seed: 3 },
  { key: 'neon', place: 'city', bpm: 90, root: 45, chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]],
    scale: [0, 3, 5, 7, 10], lead: 'flute', comp: 'arp', drums: 2, swing: 0.05, rest: 0.45, tone: 4600, seed: 11 },
];

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Простой предсказуемый генератор: одно «зерно» — одна и та же мелодия при каждом включении. */
function random(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

/** Мелодия на 2 круга аккордов, по восьмым: MIDI-нота или null (пауза). На сильные доли — звуки аккорда, между ними — шаги по ладу. */
function compose(track: Track): (number | null)[] {
  const rnd = random(track.seed), low = track.root + 12, high = track.root + 31;
  const notes: number[] = [];
  for (let m = low; m <= high; m++) if (track.scale.includes((((m - track.root) % 12) + 12) % 12)) notes.push(m);
  const nearest = (target: number): number => notes.reduce((best, n) => (Math.abs(n - target) < Math.abs(best - target) ? n : best), notes[0]);
  const out: (number | null)[] = [];
  let at = Math.floor(notes.length / 2);
  for (let bar = 0; bar < track.chords.length * 2; bar++) {
    const chord = track.chords[bar % track.chords.length];
    for (let e = 0; e < 8; e++) {
      const strong = e % 4 === 0;
      if (!strong && rnd() < track.rest) { out.push(null); continue; }
      if (strong) at = notes.indexOf(nearest(track.root + 12 + chord[Math.floor(rnd() * chord.length)] + (rnd() < 0.5 ? 12 : 0)));
      else at = Math.max(0, Math.min(notes.length - 1, at + [-2, -1, -1, 1, 1, 2][Math.floor(rnd() * 6)]));
      out.push(notes[at]);
    }
    if (bar % track.chords.length === track.chords.length - 1) out[out.length - 1] = null;   // вдох в конце фразы
  }
  return out;
}

export interface Music {
  readonly playing: boolean;
  readonly track: Track;
  play(): void;
  pause(): void;
  /** следующая (1) или предыдущая (−1) мелодия */
  skip(dir: 1 | -1): void;
  /** переехали: играет мелодия этого места */
  setPlace(place: PlaceId): void;
  volume: number;
  /** что-то поменялось: играет, на паузе, другая мелодия */
  onChange: () => void;
}

const LOOKAHEAD = 1.2;   // на сколько секунд вперёд расписаны ноты: фоновая вкладка будит таймер раз в секунду

export function createMusic(volume: number, startKey?: string): Music {
  let ctx: AudioContext | null = null, master: GainNode | null = null, noise: AudioBuffer | null = null;
  let index = Math.max(0, TRACKS.findIndex(tr => tr.key === startKey));
  let playing = false, timer = 0, bus: GainNode | null = null, step = 0, nextAt = 0, melody: (number | null)[] = [];
  let vol = volume;

  function wake(): AudioContext {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = vol;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => { /* звук разрешат со следующим нажатием */ });
    return ctx;
  }

  /** Шина одной мелодии: тёплый фильтр и немного эха. Смена мелодии — старая шина тихо гаснет, новая появляется. */
  function newBus(track: Track): GainNode {
    const c = ctx!, gain = c.createGain(), tone = c.createBiquadFilter(), echo = c.createDelay(1), back = c.createGain(), wet = c.createGain(), echoTone = c.createBiquadFilter();
    gain.gain.setValueAtTime(0, c.currentTime);
    gain.gain.linearRampToValueAtTime(1, c.currentTime + 1.2);
    tone.type = 'lowpass';
    tone.frequency.value = track.tone;
    echo.delayTime.value = (60 / track.bpm) * 0.75;
    back.gain.value = 0.28;
    wet.gain.value = 0.22;
    echoTone.type = 'lowpass';
    echoTone.frequency.value = 2200;
    gain.connect(tone).connect(master!);
    tone.connect(echo).connect(echoTone).connect(back).connect(echo);
    echoTone.connect(wet).connect(master!);
    return gain;
  }

  function voice(out: AudioNode, type: OscillatorType, f: number, at: number, peak: number, attack: number, decay: number, detune = 0): void {
    const c = ctx!, osc = c.createOscillator(), env = c.createGain();
    osc.type = type;
    osc.frequency.value = f;
    osc.detune.value = detune;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    osc.connect(env).connect(out);
    osc.start(at);
    osc.stop(at + attack + decay + 0.05);
  }

  function lead(out: AudioNode, kind: Lead, midi: number, at: number, len: number): void {
    const f = hz(midi);
    if (kind === 'bell') {   // музыкальная шкатулка: чистый звон и тонкий обертон
      voice(out, 'sine', f, at, 0.16, 0.004, 1.6);
      voice(out, 'sine', f * 4, at, 0.03, 0.002, 0.35);
    } else if (kind === 'keys') {   // электропиано: мягко и чуть «плывёт»
      voice(out, 'sine', f, at, 0.13, 0.01, 1.4);
      voice(out, 'triangle', f * 2, at, 0.025, 0.005, 0.4, 4);
    } else if (kind === 'pluck') {   // гучжэн: щипок, струна чуть подтягивается к ноте
      const c = ctx!, osc = c.createOscillator(), env = c.createGain(), lp = c.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.012, at);
      osc.frequency.exponentialRampToValueAtTime(f, at + 0.09);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(f * 7, at);
      lp.frequency.exponentialRampToValueAtTime(f * 1.5, at + 0.5);
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(0.11, at + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 1.3);
      osc.connect(lp).connect(env).connect(out);
      osc.start(at);
      osc.stop(at + 1.4);
    } else {   // флейта: тянется, пока длится нота
      voice(out, 'triangle', f, at, 0.09, 0.06, Math.max(0.3, len * 1.1));
      voice(out, 'sine', f * 2, at, 0.015, 0.08, Math.max(0.25, len));
    }
  }

  function drum(out: AudioNode, kind: 'kick' | 'snare' | 'hat', at: number, level: number): void {
    const c = ctx!;
    if (kind === 'kick') {
      const osc = c.createOscillator(), env = c.createGain();
      osc.frequency.setValueAtTime(110, at);
      osc.frequency.exponentialRampToValueAtTime(42, at + 0.12);
      env.gain.setValueAtTime(0.5 * level, at);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
      osc.connect(env).connect(out);
      osc.start(at);
      osc.stop(at + 0.35);
      return;
    }
    const src = c.createBufferSource(), filter = c.createBiquadFilter(), env = c.createGain();
    src.buffer = noise;
    filter.type = kind === 'hat' ? 'highpass' : 'bandpass';
    filter.frequency.value = kind === 'hat' ? 7000 : 1700;
    const decay = kind === 'hat' ? 0.045 : 0.16;
    env.gain.setValueAtTime((kind === 'hat' ? 0.06 : 0.16) * level, at);
    env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    src.connect(filter).connect(env).connect(out);
    src.start(at, Math.random() * 0.5);
    src.stop(at + decay + 0.02);
  }

  /** Одна шестнадцатая: аккорды, бас, мелодия и ударные, что на неё приходятся. */
  function play16(track: Track, s: number, at: number): void {
    const out = bus!, beat = 60 / track.bpm, bar = Math.floor(s / 16) % track.chords.length, pos = s % 16;
    const chord = track.chords[bar].map(n => track.root + n);
    if (pos === 0) {
      voice(out, 'triangle', hz(track.root + track.chords[bar][0] - 12), at, 0.16, 0.02, beat * 2.6);   // бас
      if (track.comp === 'pad') for (const n of chord) { voice(out, 'sawtooth', hz(n), at, 0.018, beat * 1.2, beat * 3.4, -7); voice(out, 'sawtooth', hz(n), at, 0.018, beat * 1.2, beat * 3.4, 7); }
    }
    if (track.comp === 'keys' && (pos === 0 || pos === 7)) for (const n of chord) voice(out, 'sine', hz(n), at, 0.05, 0.01, beat * (pos === 0 ? 2.2 : 1.2));
    if (track.comp === 'harp' && pos % 4 === 0) voice(out, 'triangle', hz(chord[(pos / 4) % chord.length]), at, 0.06, 0.004, beat * 1.6);
    if (track.comp === 'arp' && pos % 2 === 0) voice(out, 'square', hz(chord[(pos / 2) % chord.length]), at, 0.018, 0.005, beat * 0.4);
    if (track.comp === 'arp' && pos === 0) for (const n of chord) voice(out, 'sawtooth', hz(n), at, 0.012, beat, beat * 3, 5);

    if (pos % 2 === 0) {   // мелодия — по восьмым
      const i = (Math.floor(s / 2)) % melody.length, note = melody[i];
      if (note !== null) {
        let len = 1;
        while (len < 4 && melody[(i + len) % melody.length] === null) len++;
        lead(out, track.lead, note, at, len * beat / 2);
      }
    }
    if (track.drums === 2) {
      if (pos === 0 || pos === 10) drum(out, 'kick', at, 1);
      if (pos === 4 || pos === 12) drum(out, 'snare', at, 0.8);
      if (pos % 2 === 0) drum(out, 'hat', at, pos % 4 === 0 ? 1 : 0.6);
    } else if (track.drums === 1) {
      if (pos === 0) drum(out, 'kick', at, 0.45);
      if (pos === 8) drum(out, 'hat', at, 0.8);
    }
  }

  function tick(): void {
    if (!ctx || !bus) return;
    const track = TRACKS[index], sixteenth = 60 / track.bpm / 4;
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;   // вкладка спала дольше запаса — продолжаем с «сейчас», а не догоняем
    while (nextAt < ctx.currentTime + LOOKAHEAD) {
      const swing = step % 2 === 1 ? track.swing * sixteenth : 0;
      play16(track, step, nextAt + swing);
      step++;
      nextAt += sixteenth;
    }
  }

  function fadeOut(): void {
    const old = bus;
    bus = null;
    if (!old || !ctx) return;
    old.gain.cancelScheduledValues(ctx.currentTime);
    old.gain.setValueAtTime(old.gain.value, ctx.currentTime);
    old.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
    setTimeout(() => old.disconnect(), (LOOKAHEAD + 4) * 1000);   // ноты, уже расписанные вперёд, отзвучат в тишину
  }

  function start(): void {
    const c = wake();
    fadeOut();
    melody = compose(TRACKS[index]);
    bus = newBus(TRACKS[index]);
    step = 0;
    nextAt = c.currentTime + 0.1;
    clearInterval(timer);
    timer = window.setInterval(tick, 200);
    tick();
  }

  const music: Music = {
    get playing() { return playing; },
    get track() { return TRACKS[index]; },
    play() {
      playing = true;
      start();
      music.onChange();
    },
    pause() {
      if (!playing) return;
      playing = false;
      clearInterval(timer);
      fadeOut();
      music.onChange();
    },
    skip(dir) {
      index = (index + dir + TRACKS.length) % TRACKS.length;
      if (playing) start();
      music.onChange();
    },
    setPlace(place) {
      if (TRACKS[index].place === place) return;
      index = TRACKS.findIndex(tr => tr.place === place);
      if (playing) start();
      music.onChange();
    },
    get volume() { return vol; },
    set volume(v) {
      vol = Math.min(1, Math.max(0, v));
      if (ctx && master) master.gain.setTargetAtTime(vol, ctx.currentTime, 0.05);
    },
    onChange: () => {},
  };
  return music;
}
