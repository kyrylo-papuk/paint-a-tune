// Общие строки интерфейса. Свои строки каждая часть сайта добавляет сама.
import { addText } from '@/core/i18n';

addText({
  zh: {
    brand: '小小紫禁城', roomTitle: '我们的小屋',
    appNotes: '便签墙', appTier: '兴趣榜', appPaint: '画旋律', appHalves: '拼一张合照', appFlowers: '给我的小老鼠', appLetter: '给小老鼠的信', appPhotos: '我们的照片', appPlans: '今天的安排',
    whoAmI: '你是谁？', whoHint: '选一次就好，这台设备会记住。',
    synced: '☁ 已同步', local: '💾 只存在这台设备',
    gateTitle: '请输入密码', gateHint: '这是一个私密的小屋，只有知道密码的人才能进来。',
    gatePh: '密码', gateBtn: '进入', gateWrong: '密码不对，再试一次', gateError: '连不上服务器，请检查网络',
    logout: '退出这台设备', photos: '🖼 我们的照片',
    close: '关闭', backToRoom: '回到小屋', loading: '加载中……', loadFailed: '没打开，请检查网络后再试一次',
    computer: '电脑', desktopOff: '⏻ 回到小屋', roomHint: '点一点房间里发光的东西 ✨', dragHint: '← 拖动看看房间 →',
    homeEnter: '回家走走',
  },
  en: {
    brand: 'Our Little Palace', roomTitle: 'Our little room',
    appNotes: 'Notes', appTier: 'Tier list', appPaint: 'Paint a tune', appHalves: 'Two halves', appFlowers: 'For my little mouse', appLetter: 'A letter for my mouse', appPhotos: 'Our photos', appPlans: 'Today’s plans',
    whoAmI: 'Who are you?', whoHint: 'Pick once, this device will remember.',
    synced: '☁ Synced', local: '💾 This device only',
    gateTitle: 'Enter the password', gateHint: 'This is a private little room. Only people with the password can come in.',
    gatePh: 'Password', gateBtn: 'Enter', gateWrong: 'Wrong password, try again', gateError: "Can't reach the server, check your connection",
    logout: 'Log out on this device', photos: '🖼 Our photos',
    close: 'Close', backToRoom: 'Back to the room', loading: 'Loading…', loadFailed: "Couldn't open it. Check your connection and try again",
    computer: 'Computer', desktopOff: '⏻ Back to the room', roomHint: 'Tap the glowing things in the room ✨', dragHint: '← drag to look around →',
    homeEnter: 'Walk around home',
  },
});
