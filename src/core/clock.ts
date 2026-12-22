// Время у каждого своё: он в Португалии, она в Китае. Здесь — «который час и какое число у человека» и перевод времени из его пояса в чужой.
import { clocks } from '@/config';
import type { Who } from './session';

export const zoneOf = (who: Who): string => clocks.find(c => c.who === who)?.zone ?? 'UTC';
/** Подпись человека на часах: «晚晴», «Kyrylo». */
export const labelOf = (who: Who): string => clocks.find(c => c.who === who)?.label ?? who;

export interface ZoneTime {
  /** число у человека: 2026-12-22 */
  day: string;
  /** часы и минуты: 08:05 */
  hm: string;
  /** минут от полуночи */
  minutes: number;
}

const formats = new Map<string, Intl.DateTimeFormat>();
function fields(zone: string, ms: number): number[] {
  let format = formats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    formats.set(zone, format);
  }
  const parts = format.formatToParts(new Date(ms)), get = (type: string): number => Number(parts.find(p => p.type === type)?.value ?? 0);
  return [get('year'), get('month'), get('day'), get('hour') % 24, get('minute')];   // некоторые браузеры пишут полночь как 24
}

const pad = (n: number): string => String(n).padStart(2, '0');

export function timeIn(zone: string, ms: number): ZoneTime {
  const [y, m, d, h, min] = fields(zone, ms);
  return { day: `${y}-${pad(m)}-${pad(d)}`, hm: `${pad(h)}:${pad(min)}`, minutes: h * 60 + min };
}

/** Миг, когда у человека в поясе zone наступает day hm. */
export function instantOf(zone: string, day: string, hm: string): number {
  const [y, m, d] = day.split('-').map(Number), [h, min] = hm.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, h, min);
  const offset = (ms: number): number => { const [fy, fm, fd, fh, fmin] = fields(zone, ms); return Date.UTC(fy, fm - 1, fd, fh, fmin) - ms; };
  return wall - offset(wall - offset(wall));   // второй заход — на случай перевода часов между «примерно» и «точно»
}

/** «08:30» → 510 минут; 24:00 — конец дня, 1440. */
export const minutesOf = (hm: string): number => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
/** 510 → «08:30»; 1440 → «24:00». Всегда 24 часа, без AM/PM. */
export const hmOf = (minutes: number): string => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** Соседний день: shiftDay('2026-12-31', 1) = '2027-01-01'. */
export function shiftDay(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
