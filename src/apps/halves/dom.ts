// Мелочи для разметки. Тексты кладём только через textContent: названия заданий пишут люди.

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Кнопка; label — имя для читалок, когда на самой кнопке только значок или картинка. */
export function btn(className: string, text?: string, label?: string): HTMLButtonElement {
  const node = el('button', className, text);
  node.type = 'button';
  if (label) node.setAttribute('aria-label', label);
  return node;
}

// значки рисуем сами: «зеркало» и «поворот» есть в шрифтах не каждого телефона, а ♥ местами превращается в цветной эмодзи
const LINE = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const svg = (attrs: string, body: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" ${attrs}>${body}</svg>`;

export const ICON = {
  heart: svg('fill="currentColor"', '<path d="M12 20.6 10.7 19.4C5.9 15.1 2.8 12.3 2.8 8.8a4.9 4.9 0 0 1 9.2-2.4 4.9 4.9 0 0 1 9.2 2.4c0 3.5-3.1 6.3-7.9 10.6z"/>'),
  mirror: svg(LINE, '<path d="M12 3v18" stroke-dasharray="2.4 3.2"/><path d="M8.5 7.5 3.5 17h5z"/><path d="M15.5 7.5l5 9.5h-5z" fill="currentColor" fill-opacity=".3"/>'),
  rotate: svg(LINE, '<path d="M20 5v5h-5"/><path d="M19.4 14.5A7.8 7.8 0 1 1 17.6 6.6L20 10"/>'),
  pencil: svg(LINE, '<path d="M4.5 19.5l.9-4.1L15.7 5.1a1.6 1.6 0 0 1 2.3 0l.9.9a1.6 1.6 0 0 1 0 2.3L8.6 18.6z"/><path d="M14 6.8l3.2 3.2"/>'),
  flip: svg(LINE, '<path d="M3.5 8.5A2 2 0 0 1 5.5 6.5h2l1.4-2h6.2l1.4 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M9 12.2a3.2 3.2 0 0 1 5.6-1.6l.9 1"/><path d="M15.6 9.6v2.1h-2.1"/><path d="M15 14a3.2 3.2 0 0 1-5.6 1.4l-.9-1"/><path d="M8.4 16.6v-2.1h2.1"/>'),
  timer: svg(LINE, '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V9.8"/><path d="M9.8 3.5h4.4"/><path d="M12 3.5v3"/><path d="M17.6 7.4l1.3-1.3"/>'),
} as const;
