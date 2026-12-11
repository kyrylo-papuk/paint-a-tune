// Данные на двоих. Если Firebase настроен и введён пароль — лежат в базе и видны обоим, иначе — в браузере этого устройства.
// Пароль нигде не хранится: из него считается SHA-256, и это имя раздела в базе. Без пароля раздел не найти.
import { firebaseConfig } from '@/config';
import { newId } from './ids';
import { devParam, read, remove, write } from './storage';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- форма данных у каждой части сайта своя
export type Data = Record<string, any>;
export type PhotoMap = Record<string, string>;
type Listener = (data: Data) => void;
type PhotoListener = (photos: PhotoMap) => void;

interface Backend {
  set(path: string, value: unknown): Promise<void>;
  update(path: string, values: Record<string, unknown>): Promise<void>;
  once(path: string): Promise<unknown>;
}

const SPACE_KEY = 'courtyard-key', LOCAL_KEY = 'courtyard-data', BLOB_KEY = 'courtyard-blob-';
/** Ветки раздела, которые держим синхронными. Тяжёлые картинки (blobs) сюда не входят: они читаются по одной, когда нужны. */
const BRANCHES = ['notes', 'seeded', 'tiers', 'tunes', 'letters', 'halves', 'photos'] as const;

const online = !!firebaseConfig && devParam('offline') === null;
const space = online ? read(SPACE_KEY) : null;

let data: Data = {}, photos: PhotoMap = {}, loaded = false, synced = false, queued = false;
const listeners = new Set<Listener>(), photoListeners = new Set<PhotoListener>(), blobs = new Map<string, string>();

const guard = (fn: () => void): void => { try { fn(); } catch (err) { console.warn(err); } }; // ошибка одного подписчика не мешает остальным
function emit(): void { // несколько изменений подряд — одно оповещение
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    loaded = true;
    for (const fn of [...listeners]) guard(() => fn(data));
  });
}
function apply(branch: string, value: unknown): void {
  if (branch === 'photos') {
    photos = (value as PhotoMap | null) ?? {};
    for (const fn of [...photoListeners]) guard(() => fn(photos));
  } else if (value === null || value === undefined) delete data[branch];
  else data[branch] = value;
}

// ---------- браузер этого устройства ----------
function localBackend(): Backend {
  const load = (): void => {
    let all: Data = {};
    try { all = JSON.parse(read(LOCAL_KEY) ?? '{}') ?? {}; } catch { /* испорченная запись — начинаем с чистого листа */ }
    const { photos: savedPhotos, ...rest } = all;
    data = rest;
    apply('photos', savedPhotos ?? null);
  };
  const save = (): void => { write(LOCAL_KEY, JSON.stringify({ ...data, photos })); emit(); };
  const put = (path: string, value: unknown): void => {
    if (path.startsWith('blobs/')) { // картинки — отдельными записями, чтобы не раздувать основную
      const key = BLOB_KEY + path.slice(6);
      if (value === null) remove(key);
      else if (!write(key, String(value))) throw new Error('Not enough space in this browser');
      return;
    }
    const keys = path.split('/'), last = keys.pop()!;
    const all: Data = { ...data, photos };
    let node = all;
    for (const key of keys) {
      if (!node[key] || typeof node[key] !== 'object') {
        if (value === null) return;
        node[key] = {};
      }
      node = node[key];
    }
    if (value === null) delete node[last]; else node[last] = structuredClone(value);
    const { photos: nextPhotos, ...rest } = all;
    data = rest;
    apply('photos', nextPhotos ?? null);
  };
  load();
  addEventListener('storage', e => { if (e.key === LOCAL_KEY) { load(); emit(); } }); // другие вкладки
  emit();
  return {
    async set(path, value) { put(path, value); save(); },
    async update(path, values) { for (const [key, value] of Object.entries(values)) put(`${path}/${key}`, value); save(); },
    async once(path) { return path.startsWith('blobs/') ? read(BLOB_KEY + path.slice(6)) : null; },
  };
}

// ---------- Firebase ----------
async function firebaseBackend(name: string): Promise<Backend> {
  const [{ initializeApp }, db] = await Promise.all([import('firebase/app'), import('firebase/database')]);
  const root = db.ref(db.getDatabase(initializeApp(firebaseConfig!)), 'spaces/' + name);
  const waiting = new Set<string>(BRANCHES);
  await Promise.race([
    new Promise<void>((ok, fail) => {
      for (const branch of BRANCHES) {
        db.onValue(db.child(root, branch), snap => {
          apply(branch, snap.val());
          waiting.delete(branch);
          if (waiting.size) return; // первое оповещение — когда пришли все ветки, чтобы ничего не мигало полупустым
          ok();
          emit();
        }, fail);
      }
    }),
    new Promise<never>((_, fail) => setTimeout(() => fail(new Error('timeout')), 15000)),
  ]);
  synced = true;
  return {
    set: (path, value) => db.set(db.child(root, path), value),
    update: (path, values) => db.update(db.child(root, path), values),
    once: async path => (await db.get(db.child(root, path))).val(),
  };
}

const spaceOf = async (password: string): Promise<string> => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('our-little-palace:' + password));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
};

/** Заперто: база настроена, а пароль на этом устройстве ещё не вводили. Данных нет, пока не откроют. */
const locked = online && !space;
const backend: Promise<Backend> = !online
  ? Promise.resolve().then(localBackend)
  : locked
    ? new Promise<Backend>(() => { /* ждём пароль */ })
    : firebaseBackend(space!).catch(err => { console.warn('Firebase is unreachable, working locally', err); return localBackend(); });

export const store = {
  locked,
  /** Можно ли хранить общее (фото, письма): раздел открыт паролем либо сайт работает без базы. */
  unlocked: !locked,
  /** true, когда данные действительно приходят из общей базы, а не из браузера. */
  get synced(): boolean { return synced; },
  /** Завершается, когда данные загружены (если заперто — никогда). */
  ready: backend.then(() => undefined),

  /** Подписка на данные: вызывается сразу, если они уже есть, и потом при каждом изменении. Возвращает отписку. */
  on(fn: Listener): () => void {
    listeners.add(fn);
    if (loaded) guard(() => fn(data));
    return () => { listeners.delete(fn); };
  },
  set: (path: string, value: unknown): Promise<void> => backend.then(b => b.set(path, value)),
  update: (path: string, values: Record<string, unknown>): Promise<void> => backend.then(b => b.update(path, values)),

  /** Наши общие фотографии (ключ → data URL). Вызывается сразу и при каждом изменении. Возвращает отписку. */
  onPhotos(fn: PhotoListener): () => void {
    photoListeners.add(fn);
    guard(() => fn(photos));
    return () => { photoListeners.delete(fn); };
  },

  /** Тяжёлая картинка: кладётся отдельно от остальных данных и читается, только когда нужна. */
  async putBlob(dataUrl: string): Promise<string> {
    const id = newId();
    await (await backend).set('blobs/' + id, dataUrl);
    blobs.set(id, dataUrl);
    return id;
  },
  async getBlob(id: string): Promise<string | null> {
    const cached = blobs.get(id);
    if (cached) return cached;
    const value = await (await backend).once('blobs/' + id);
    if (typeof value !== 'string') return null;
    blobs.set(id, value);
    return value;
  },
  async removeBlob(id: string): Promise<void> {
    blobs.delete(id);
    await (await backend).set('blobs/' + id, null);
  },

  /** Проверить пароль; если раздел с таким паролем есть — запомнить его и перезагрузить страницу. */
  async unlock(password: string): Promise<'wrong' | 'error'> {
    try {
      const name = await spaceOf(password);
      const res = await fetch(`${firebaseConfig!.databaseURL}/spaces/${name}/meta.json`);
      if (!res.ok) return 'error';
      if ((await res.json()) === null) return 'wrong';
      write(SPACE_KEY, name);
      location.reload();
      return await new Promise<never>(() => { /* страница перезагружается */ });
    } catch {
      return 'error';
    }
  },
  /** Забыть пароль на этом устройстве. */
  logout(): void {
    remove(SPACE_KEY);
    location.reload();
  },
};
