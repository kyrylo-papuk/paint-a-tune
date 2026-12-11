// localStorage, который не падает в приватном режиме и при запрете хранения
export const read = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
export const write = (key: string, value: string): boolean => { try { localStorage.setItem(key, value); return true; } catch { return false; } };
export const remove = (key: string): void => { try { localStorage.removeItem(key); } catch { /* нечего удалять */ } };

/** Параметры адресной строки для разработки: ?offline — без базы, ?as=a|b — кто я, ?lang=en|zh. В собранном сайте игнорируются. */
const params = new URLSearchParams(location.search);
export const devParam = (name: string): string | null => (import.meta.env.DEV ? params.get(name) : null);
