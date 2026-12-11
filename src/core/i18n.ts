// Язык интерфейса: китайский по умолчанию, английский — по кнопке. Каждая часть сайта добавляет свои строки через addText.
import { devParam, read, write } from './storage';

export type Lang = 'zh' | 'en';
type Dict = Record<string, string>;

const LANG_KEY = 'paint-a-tune-lang';
const forced = devParam('lang');
export const lang: Lang = (forced ?? read(LANG_KEY)) === 'en' ? 'en' : 'zh';
document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';

const dict: Record<Lang, Dict> = { zh: {}, en: {} };

/** Строка на текущем языке; {name} в ней заменяется значением из vars. Неизвестный ключ возвращается как есть. */
export function t(key: string, vars?: Record<string, string | number>): string {
  let text = dict[lang][key] ?? key;
  if (vars) for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
  return text;
}

export function addText(texts: Record<Lang, Dict>): void {
  Object.assign(dict.zh, texts.zh);
  Object.assign(dict.en, texts.en);
}

/** Подставляет строки в разметку: data-i18n — текст, data-i18n-ph — placeholder, data-i18n-label — aria-label, data-i18n-title — title. */
export function translate(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n!); });
  root.querySelectorAll<HTMLInputElement>('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh!); });
  root.querySelectorAll<HTMLElement>('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nLabel!)); });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle!); });
}

/** Переключить язык: страница перезагружается, чтобы всё перерисовалось на новом языке. */
export function switchLang(): void {
  write(LANG_KEY, lang === 'zh' ? 'en' : 'zh');
  location.reload();
}
