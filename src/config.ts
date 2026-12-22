// Настройки сайта: как нас зовут и ключи Firebase (без них всё хранится только в браузере этого устройства).
import type { FirebaseOptions } from 'firebase/app';

export const names = { a: 'Kyrylo', b: 'Liu Wanqing' } as const;

/** Часы у каждого свои: на рабочем столе, в доме, в расписании. Пояс — имя из базы IANA; поменяйте, если кто-то переехал. */
export const clocks = [{ who: 'a', zone: 'Europe/Lisbon' }, { who: 'b', zone: 'Asia/Shanghai' }] as const;

export const firebaseConfig: (FirebaseOptions & { databaseURL: string }) | null = {
  apiKey: 'AIzaSyASqKgbdcWE_159A8DBKm0O17AWnWk8O8I',
  authDomain: 'our-little-palace.firebaseapp.com',
  databaseURL: 'https://our-little-palace-default-rtdb.firebaseio.com',
  projectId: 'our-little-palace',
  storageBucket: 'our-little-palace.firebasestorage.app',
  messagingSenderId: '506690084632',
  appId: '1:506690084632:web:101c32d43e98e1cdc6486d',
};
