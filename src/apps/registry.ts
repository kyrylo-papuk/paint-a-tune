// Всё, что можно открыть в комнате: где оно живёт (компьютер или стена), как выглядит окно и откуда грузится код.
import type { AppModule } from './types';

export type AppId = 'notes' | 'tier' | 'paint' | 'halves' | 'flowers' | 'letter' | 'plans';

export interface AppDef {
  id: AppId;
  /** ключ названия в словаре */
  title: string;
  icon: string;
  /** desktop — ярлык на рабочем столе компьютера; wall — висит на стене слева; home — открывается часами в доме */
  place: 'desktop' | 'wall' | 'home';
  /** window — окно с заголовком; full — на весь экран, со своим фоном; panel — панель по размеру содержимого посреди экрана */
  frame: 'window' | 'full' | 'panel';
  /** на рабочем столе выглядит папкой, а не значком программы */
  folder?: boolean;
  load: () => Promise<AppModule>;
}

export const APPS: Record<AppId, AppDef> = {
  notes: { id: 'notes', title: 'appNotes', icon: '📝', place: 'desktop', frame: 'window', load: () => import('./notes') },
  tier: { id: 'tier', title: 'appTier', icon: '🏆', place: 'desktop', frame: 'window', load: () => import('./tier') },
  paint: { id: 'paint', title: 'appPaint', icon: '🎵', place: 'desktop', frame: 'window', load: () => import('./paint') },
  halves: { id: 'halves', title: 'appHalves', icon: '💞', place: 'desktop', frame: 'window', folder: true, load: () => import('./halves') },
  flowers: { id: 'flowers', title: 'appFlowers', icon: '🌸', place: 'wall', frame: 'full', load: () => import('./flowers') },
  letter: { id: 'letter', title: 'appLetter', icon: '💌', place: 'wall', frame: 'full', load: () => import('./letter') },
  plans: { id: 'plans', title: 'appPlans', icon: '🕰', place: 'home', frame: 'panel', load: () => import('./plans') },
};

export const isAppId = (id: string): id is AppId => id in APPS;
