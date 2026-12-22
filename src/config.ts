// Настройки сайта: как нас зовут и ключи Firebase (без них всё хранится только в браузере этого устройства).
import type { FirebaseOptions } from 'firebase/app';

export const names = { a: 'Kyrylo', b: 'Liu Wanqing' } as const;

/** Часы у каждого свои: на рабочем столе, на стене в доме, в расписании. Пояс — имя из базы IANA; поменяйте, если кто-то переехал. label — подпись под часами на стене. */
export const clocks = [{ who: 'a', zone: 'Europe/Lisbon', label: 'Kyrylo' }, { who: 'b', zone: 'Asia/Shanghai', label: '晚晴' }] as const;

export const firebaseConfig: (FirebaseOptions & { databaseURL: string }) | null = {
  apiKey: 'AIzaSyASqKgbdcWE_159A8DBKm0O17AWnWk8O8I',
  authDomain: 'our-little-palace.firebaseapp.com',
  databaseURL: 'https://our-little-palace-default-rtdb.firebaseio.com',
  projectId: 'our-little-palace',
  storageBucket: 'our-little-palace.firebasestorage.app',
  messagingSenderId: '506690084632',
  appId: '1:506690084632:web:101c32d43e98e1cdc6486d',
};
