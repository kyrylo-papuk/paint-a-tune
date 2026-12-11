// Данные «двух половинок»: что лежит в ветке halves, как это прочитать и как изменить.
//   halves/pics/<задание>/<a|b> = { blob, at } — половинка: id картинки в хранилище и когда её положили
//   halves/custom/<id> = { title, by, at }     — задания, которые мы придумали сами
import { lang, t } from '@/core/i18n';
import { session, type Who } from '@/core/session';
import { store, type Data } from '@/core/store';
import { BUILTIN, OWN_EMOJI } from './texts';

export interface Pic { blob: string; at: number }
export type Pair = Partial<Record<Who, Pic>>;
export interface Challenge {
  id: string;
  emoji: string;
  title: string;
  hint: string;
  /** кто придумал задание; у готовых — пусто */
  by?: Who;
}
export interface Halves {
  challenges: Challenge[];
  /** половинки по заданиям; только для заданий, которые есть в списке */
  pics: Record<string, Pair>;
}

export const SIDES: readonly Who[] = ['a', 'b'];
export const TITLE_MAX = 40;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isWho = (v: unknown): v is Who => v === 'a' || v === 'b';

function readPic(raw: unknown): Pic | undefined {
  if (!isObj(raw) || typeof raw.blob !== 'string' || !raw.blob) return undefined;
  return { blob: raw.blob, at: typeof raw.at === 'number' ? raw.at : 0 };
}

/** В базе может оказаться что угодно (старая версия, оборванная запись), поэтому берём только то, что похоже на правду. */
export function readHalves(data: Data): Halves {
  const raw: unknown = data.halves, branch = isObj(raw) ? raw : {};
  const challenges: Challenge[] = BUILTIN.map(c => ({ id: c.id, emoji: c.emoji, title: t('halvesT_' + c.id), hint: t('halvesH_' + c.id) }));
  const taken = new Set(challenges.map(c => c.id));

  const own: { at: number; challenge: Challenge }[] = [];
  for (const [id, c] of Object.entries(isObj(branch.custom) ? branch.custom : {})) {
    if (taken.has(id) || !isObj(c) || typeof c.title !== 'string' || !isWho(c.by)) continue;
    const title = cleanTitle(c.title);
    if (!title) continue;
    const hint = t('halvesOwnBy', { name: session.names[c.by] });
    own.push({ at: typeof c.at === 'number' ? c.at : 0, challenge: { id, emoji: OWN_EMOJI, title, hint, by: c.by } });
  }
  own.sort((x, y) => x.at - y.at || (x.challenge.id < y.challenge.id ? -1 : 1));
  challenges.push(...own.map(o => o.challenge));

  const pics: Record<string, Pair> = {}, rawPics = isObj(branch.pics) ? branch.pics : {};
  for (const { id } of challenges) {
    const pair = rawPics[id];
    if (!isObj(pair)) continue;
    const a = readPic(pair.a), b = readPic(pair.b);
    pics[id] = { ...(a && { a }), ...(b && { b }) };
  }
  return { challenges, pics };
}

export const isWhole = (pair: Pair | undefined): pair is Record<Who, Pic> => !!pair?.a && !!pair.b;

/** Название задания: без лишних пробелов и не длиннее строки на карточке. */
export const cleanTitle = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX);

/** Картинка больше не нужна. Не удалилась — не беда: на неё уже никто не ссылается. */
export function dropBlob(id: string): void {
  store.removeBlob(id).catch(err => console.warn(err));
}

const picPath = (id: string): string => `halves/pics/${id}/${session.me}`;

/** Записать, что моя половинка — вот эта картинка (сама картинка уже лежит в хранилище). */
export const putHalf = (id: string, blob: string): Promise<void> => store.set(picPath(id), { blob, at: Date.now() } satisfies Pic);

/** Убрать мою половинку: сначала запись, потом картинку — иначе запись какое-то время указывала бы в пустоту. */
export async function removeHalf(id: string, pic: Pic): Promise<void> {
  await store.set(picPath(id), null);
  dropBlob(pic.blob);
}

export const addChallenge = (id: string, title: string): Promise<void> =>
  store.set(`halves/custom/${id}`, { title, by: session.me, at: Date.now() });

/** Удалить своё задание вместе с обеими половинками. Записи — одним разом, чтобы у второго не мелькнуло задание без фото или фото без задания. */
export async function deleteChallenge(id: string, pair: Pair | undefined): Promise<void> {
  await store.update('halves', { [`custom/${id}`]: null, [`pics/${id}`]: null });
  for (const who of SIDES) {
    const pic = pair?.[who];
    if (pic) dropBlob(pic.blob);
  }
}

export const fmtDate = (at: number): string =>
  at ? new Date(at).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en', { year: 'numeric', month: 'short', day: 'numeric' }) : '';
