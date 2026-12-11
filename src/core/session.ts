// Кто сидит за этим устройством: «a» или «b». Выбирается один раз и запоминается.
import { names } from '@/config';
import { devParam, read, write } from './storage';

export type Who = 'a' | 'b';

const ME_KEY = 'courtyard-me';
const isWho = (v: string | null): v is Who => v === 'a' || v === 'b';
const forced = devParam('as');
const saved = isWho(forced) ? forced : read(ME_KEY);
const me: Who | null = isWho(saved) ? saved : null;

export const session = {
  names: names as Record<Who, string>,
  /** Выбрал ли человек, кто он. Пока не выбрал, считается «a». */
  chosen: me !== null,
  me: (me ?? 'a') as Who,
  other: ((me ?? 'a') === 'a' ? 'b' : 'a') as Who,
  /** Запомнить выбор; страница перезагружается, чтобы всё перерисовалось от нового лица. */
  choose(id: Who): void {
    write(ME_KEY, id);
    location.reload();
  },
};
