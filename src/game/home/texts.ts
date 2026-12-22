// Строки квартиры. Кнопка входа в неё живёт в комнате, поэтому её подпись — в общих строках (ui/texts.ts).
import { addText } from '@/core/i18n';

addText({
  zh: {
    homeLeave: '回到画里', homeHint: '点地板走过去 · 点 TA 亲一下 · 点床、沙发、桌子，一起待一会儿',
    homeKiss: '亲一下', homeBed: '去床上', homeUp: '起来',
    homeToCity: '去城里的家', homeToVillage: '回乡下小屋',
    homeMovedCity: '{name} 带你来到了城里的家 🌃', homeMovedVillage: '{name} 带你回到了乡下小屋 🏡',
    homeOn: '{name} 也在家', homeOff: '{name} 不在线 · 那边 {time}', homeNight: '{name} 那边 {time}，睡着啦',
    homeBack: '{name} 回家了 ♥', homeGone: '{name} 先出门了',
    homeKissed: '你不在的时候，{name} 亲了你 {n} 下 💋',
    homeFind: '去找 {name}',
    emoteHeart: '爱心', emoteSmile: '开心', emoteStar: '星星', emoteAsk: '问号', emoteZzz: '困了',
    homeClock: '{name} 的时间 · 点开看今天的安排',
    music: '音乐', musicPlay: '播放', musicPause: '暂停', musicNext: '下一首', musicPrev: '上一首', musicVolume: '音量',
    music_fireside: '炉火边的八音盒', music_river: '春江古筝', music_rain: '雨夜 lo-fi', music_neon: '城市霓虹',
  },
  en: {
    homeLeave: 'Back to the picture', homeHint: 'Tap the floor to walk · tap your love for a kiss · tap the bed, the sofa, a table to stay there together',
    homeKiss: 'Kiss', homeBed: 'To bed', homeUp: 'Get up',
    homeToCity: 'To the city flat', homeToVillage: 'To the cottage',
    homeMovedCity: '{name} took us to the city flat 🌃', homeMovedVillage: '{name} took us back to the cottage 🏡',
    homeOn: '{name} is home too', homeOff: '{name} is away · {time} there', homeNight: '{time} for {name} — fast asleep',
    homeBack: '{name} came home ♥', homeGone: '{name} stepped out',
    homeKissed: 'While you were away, {name} kissed you ×{n} 💋',
    homeFind: 'Go to {name}',
    emoteHeart: 'Heart', emoteSmile: 'Happy', emoteStar: 'Star', emoteAsk: 'Question', emoteZzz: 'Sleepy',
    homeClock: '{name}’s time · tap for today’s plans',
    music: 'Music', musicPlay: 'Play', musicPause: 'Pause', musicNext: 'Next', musicPrev: 'Previous', musicVolume: 'Volume',
    music_fireside: 'Music box by the fire', music_river: 'Guzheng by the river', music_rain: 'Rainy night lo-fi', music_neon: 'City neon',
  },
});
