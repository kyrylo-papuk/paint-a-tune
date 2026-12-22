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
type Watcher = (value: unknown) => void;

interface Backend {
  set(path: string, value: unknown): Promise<void>;
  update(path: string, values: Record<string, unknown>): Promise<void>;
  once(path: string): Promise<unknown>;
  watch(path: string, fn: Watcher): () => void;
  onLeave(path: string, value: unknown): void;
}

const SPACE_KEY = 'courtyard-key', LOCAL_KEY = 'courtyard-data', BLOB_KEY = 'courtyard-blob-', LIVE_KEY = 'courtyard-live-';
/** Ветки раздела, которые держим синхронными. Тяжёлые картинки (blobs) сюда не входят: они читаются по одной, когда нужны. */
const BRANCHES = ['notes', 'seeded', 'tiers', 'tunes', 'letters', 'halves', 'photos', 'plans'] as const;
/** Живые ветки: меняются много раз в минуту (кто где ходит по квартире). За ними следят через watch, а не on — остальным частям сайта они не мешают. */
const LIVE = ['home'];

const online = !!firebaseConfig && devParam('offline') === null;
const space = online ? read(SPACE_KEY) : null;

let data: Data = {}, photos: PhotoMap = {}, loaded = false, synced = false, queued = false, skew = 0;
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
  // живые ветки лежат отдельными записями: они переписываются часто, и тянуть ради них всё остальное (с фотографиями) незачем
  const live = new Map<string, unknown>(), watchers = new Set<{ path: string; fn: Watcher }>(), leaving = new Map<string, unknown>();
  const branchOf = (path: string): string => path.split('/')[0];
  const liveLoad = (branch: string): void => {
    try { live.set(branch, JSON.parse(read(LIVE_KEY + branch) ?? 'null')); } catch { live.set(branch, null); }
  };
  const at = (path: string): unknown => {
    let node = live.get(branchOf(path)) as Data | null | undefined;
    for (const key of path.split('/').slice(1)) node = node && typeof node === 'object' ? node[key] : undefined;
    return node ?? null;
  };
  const tell = (branch: string): void => {
    for (const w of [...watchers]) if (branchOf(w.path) === branch) guard(() => w.fn(at(w.path)));
  };
  const putLive = (path: string, value: unknown): void => {
    const [branch, ...keys] = path.split('/');
    if (!keys.length) { live.set(branch, value === null ? null : structuredClone(value)); return; }
    const root: Data = (live.get(branch) as Data | null) ?? {};
    const last = keys.pop()!;
    let node = root;
    for (const key of keys) {
      if (!node[key] || typeof node[key] !== 'object') {
        if (value === null) return;
        node[key] = {};
      }
      node = node[key];
    }
    if (value === null) delete node[last]; else node[last] = structuredClone(value);
    live.set(branch, root);
  };
  const saveLive = (branch: string): void => { write(LIVE_KEY + branch, JSON.stringify(live.get(branch) ?? null)); tell(branch); };
  /** Изменить живую ветку. Она пишется целиком, поэтому сначала перечитываем: второе окно могло только что её поменять, и мы затёрли бы его запись своей старой копией. */
  const editLive = (branch: string, work: () => void): void => {
    liveLoad(branch);
    work();
    saveLive(branch);
  };
  const isLive = (path: string): boolean => LIVE.includes(branchOf(path));
  for (const branch of LIVE) liveLoad(branch);

  load();
  addEventListener('storage', e => { // другие вкладки
    if (e.key === LOCAL_KEY) { load(); emit(); }
    else if (e.key?.startsWith(LIVE_KEY)) { const branch = e.key.slice(LIVE_KEY.length); liveLoad(branch); tell(branch); }
  });
  addEventListener('pagehide', () => { // без сервера «связь пропала» — это закрытая вкладка
    const branches = new Set([...leaving.keys()].map(branchOf));
    for (const branch of branches) liveLoad(branch);
    for (const [path, value] of leaving) putLive(path, value);
    for (const branch of branches) write(LIVE_KEY + branch, JSON.stringify(live.get(branch) ?? null));
  });
  emit();
  return {
    async set(path, value) {
      if (isLive(path)) return editLive(branchOf(path), () => putLive(path, value));
      put(path, value);
      save();
    },
    async update(path, values) {
      if (isLive(path)) return editLive(branchOf(path), () => { for (const [key, value] of Object.entries(values)) putLive(`${path}/${key}`, value); });
      for (const [key, value] of Object.entries(values)) put(`${path}/${key}`, value);
      save();
    },
    async once(path) { return path.startsWith('blobs/') ? read(BLOB_KEY + path.slice(6)) : null; },
    watch(path, fn) {
      const w = { path, fn };
      watchers.add(w);
      guard(() => fn(at(path)));
      return () => { watchers.delete(w); };
    },
    onLeave(path, value) { leaving.set(path, value); },   // повторная просьба про тот же путь заменяет прежнюю
  };
}

// ---------- Firebase ----------
async function firebaseBackend(name: string): Promise<Backend> {
  const [{ initializeApp }, db] = await Promise.all([import('firebase/app'), import('firebase/database')]);
  const base = db.getDatabase(initializeApp(firebaseConfig!));
  const root = db.ref(base, 'spaces/' + name);
  // часы у телефонов расходятся; сервер сообщает поправку, и «сейчас» у обоих становится одним и тем же
  db.onValue(db.ref(base, '.info/serverTimeOffset'), snap => { skew = Number(snap.val()) || 0; });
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
    watch: (path, fn) => db.onValue(db.child(root, path), snap => guard(() => fn(snap.val())), err => console.warn(err)),
    onLeave: (path, value) => { db.onDisconnect(db.child(root, path)).set(value).catch(err => console.warn(err)); },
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

  /** Живые данные по пути (например «home»): значение приходит сразу и при каждом изменении, от нас и от второго устройства. Возвращает отписку. */
  watch(path: string, fn: Watcher): () => void {
    let off = (): void => {}, gone = false;
    void backend.then(b => { if (!gone) off = b.watch(path, fn); });
    return () => { gone = true; off(); };
  },
  /** Что записать по пути, когда это устройство пропадёт: закроют вкладку или оборвётся связь. */
  onLeave(path: string, value: unknown): void { void backend.then(b => b.onLeave(path, value)); },
  /** Текущее время по часам сервера — одинаковое на обоих устройствах, даже если их собственные часы расходятся. */
  now: (): number => Date.now() + skew,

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
