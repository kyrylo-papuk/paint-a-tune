// Строки «двух половинок» и готовые задания. Словарь у всех окон комнаты общий, поэтому каждый ключ начинается с halves.
import { addText } from '@/core/i18n';

/** Готовые задания в том порядке, в каком они идут на экране. Идентификаторы менять нельзя: по ним в базе лежат фото. */
export const BUILTIN = [
  { id: 'heart', emoji: '🫶' },
  { id: 'kiss', emoji: '😘' },
  { id: 'highfive', emoji: '🖐️' },
  { id: 'pinky', emoji: '🤙' },
  { id: 'cheers', emoji: '🥂' },
  { id: 'face', emoji: '🙂' },
  { id: 'hug', emoji: '🤗' },
  { id: 'sky', emoji: '🌙' },
] as const;
/** Значок заданий, которые мы придумали сами. */
export const OWN_EMOJI = '✨';

addText({
  zh: {
    halvesIntro: '隔着千山万水，一人拍一半，拼成一张合照。',
    halvesSub: '左边是 {a}，右边是 {b}。拍的时候，把动作贴紧中间那条边，两半就能接上。',
    halvesCount: '已拼好 {n} / {total}',

    halvesT_heart: '半颗心', halvesH_heart: '一只手比出半颗心，贴紧中间那条边。',
    halvesT_kiss: '隔空亲亲', halvesH_kiss: '嘟起嘴，朝中间那条边亲过来。',
    halvesT_highfive: '击个掌', halvesH_highfive: '手掌摊开，平平地贴在中间那条边上。',
    halvesT_pinky: '拉钩', halvesH_pinky: '伸出小拇指，在中间那条边上勾一勾。',
    halvesT_cheers: '干杯', halvesH_cheers: '举起杯子，让它碰到中间那条边。',
    halvesT_face: '半张脸', halvesH_face: '只露半张脸，贴紧中间那条边，我们拼成一张。',
    halvesT_hug: '抱一个', halvesH_hug: '伸出一只手臂，越过中间那条边抱过来。',
    halvesT_sky: '同一片天', halvesH_sky: '拍下此刻你头顶的那片天。',
    halvesOwnBy: '{name} 想的点子',

    halvesAdd: '加上我的一半', halvesAddFor: '加上我的一半：{title}',
    halvesWaiting: '等待中……', halvesWhole: '拼好啦',
    halvesHalfOf: '{name} 的那一半',
    halvesEdit: '我的那一半（{title}）：换一张或拿掉', halvesOpen: '看大图：{title}',
    halvesLoadFailed: '没加载出来', halvesRetry: '再试一次',

    halvesOwnTitle: '加一个我们自己的', halvesOwnSub: '想到新的姿势？写下来，一人拍一半。',
    halvesOwnPh: '比如：一起比个耶', halvesOwnLabel: '新挑战的名字', halvesOwnBtn: '加上',
    halvesDel: '删掉「{title}」', halvesDelAsk: '确定删掉「{title}」吗？两边的照片也会一起删掉。', halvesDelete: '删掉',
    halvesCancel: '取消', halvesClose: '关闭',

    halvesMine: '我的这一半', halvesReplace: '换一张', halvesRemove: '拿掉', halvesRemoveAsk: '确定拿掉你的这一半吗？',

    halvesCrop: '摆好我的这一半', halvesCropHint: '把你的这一半贴紧虚线那条边。',
    halvesCropTip: '拖动照片 · 双指或滚轮缩放',
    halvesFrame: '我的照片。拖动来移动，双指或滚轮缩放，方向键微调。',
    halvesEdge: '这条边和 {name} 相接', halvesGhost: '{name} 的那一半会出现在这里',
    halvesZoom: '缩放', halvesMirror: '镜像', halvesRotate: '旋转 90°',
    halvesSave: '保存', halvesSaving: '保存中……',
    halvesSaveSlow: '网络有点慢，还在保存，请再等一下……', halvesSaveFailed: '没存上，请再试一次。',
    halvesOpening: '正在打开照片……', halvesOpenFailed: '这张照片打不开，换一张试试。',
    halvesCam: '拍下我的这一半', halvesShoot: '拍照', halvesGallery: '从相册选',
    halvesCamFlip: '换镜头', halvesCamTimer: '3 秒',
    halvesCamStart: '正在打开相机……', halvesCamOff: '相机没有打开',
    halvesCamDenied: '没有相机权限。请在浏览器里允许这个网站使用相机，或者从相册里选一张。',
    halvesCamNone: '这里没有找到相机，从相册里选一张吧。',
    halvesCamBusy: '相机没能打开，可能正被别的应用占用。再试一次，或者从相册里选一张。',
    halvesSaved: '你的这一半放好啦', halvesJoined: '拼好啦 ♥',
    halvesGone: '这个小挑战已经被删掉了。', halvesFailed: '没成功，请再试一次。',

    halvesViewSave: '保存这张合照', halvesViewHold: '也可以长按图片保存', halvesViewChange: '换我的那一半',
    halvesViewAlt: '{a} 和 {b} 拼成的合照：{title}', halvesViewFailed: '照片没加载出来，请检查网络后再试一次。',
  },
  en: {
    halvesIntro: 'Far apart, one half each, and together it makes one picture.',
    halvesSub: 'Left half: {a}. Right half: {b}. Keep your pose right at the inner edge, so the two halves meet.',
    halvesCount: '{n} of {total} joined',

    halvesT_heart: 'Half a heart', halvesH_heart: 'One hand makes half a heart, right at the inner edge.',
    halvesT_kiss: 'A kiss across the distance', halvesH_kiss: 'Pucker up, lips toward the inner edge.',
    halvesT_highfive: 'High five', halvesH_highfive: 'Palm flat against the inner edge.',
    halvesT_pinky: 'Pinky promise', halvesH_pinky: 'Little finger hooked at the inner edge.',
    halvesT_cheers: 'Cheers', halvesH_cheers: 'A cup or a glass touching the inner edge.',
    halvesT_face: 'Half a face', halvesH_face: 'Half of your face at the inner edge, so together we make one.',
    halvesT_hug: 'A hug', halvesH_hug: 'An arm reaching across the inner edge.',
    halvesT_sky: 'The same sky', halvesH_sky: 'The sky above you right now.',
    halvesOwnBy: "{name}'s idea",

    halvesAdd: 'add my half', halvesAddFor: 'Add my half: {title}',
    halvesWaiting: 'waiting…', halvesWhole: 'Joined',
    halvesHalfOf: "{name}'s half",
    halvesEdit: 'My half of “{title}”: replace or remove', halvesOpen: 'Open the picture: {title}',
    halvesLoadFailed: "Couldn't load", halvesRetry: 'Try again',

    halvesOwnTitle: 'Add our own', halvesOwnSub: 'Thought of a new pose? Write it down, one half each.',
    halvesOwnPh: 'e.g. Peace signs together', halvesOwnLabel: 'Name of the new challenge', halvesOwnBtn: 'Add',
    halvesDel: 'Delete “{title}”', halvesDelAsk: 'Delete “{title}”? Both halves will be deleted with it.', halvesDelete: 'Delete',
    halvesCancel: 'Cancel', halvesClose: 'Close',

    halvesMine: 'My half', halvesReplace: 'Replace', halvesRemove: 'Remove', halvesRemoveAsk: 'Take your half away?',

    halvesCrop: 'Line up my half', halvesCropHint: 'Bring your half right up to the dashed edge.',
    halvesCropTip: 'Drag to move · pinch or scroll to zoom',
    halvesFrame: 'My photo. Drag to move, pinch or scroll to zoom, arrow keys to nudge.',
    halvesEdge: 'this edge meets {name}', halvesGhost: "{name}'s half will appear here",
    halvesZoom: 'Zoom', halvesMirror: 'Mirror', halvesRotate: 'Rotate 90°',
    halvesSave: 'Save', halvesSaving: 'Saving…',
    halvesSaveSlow: 'The connection is slow, still saving. Hang on…', halvesSaveFailed: "Couldn't save it. Please try again.",
    halvesOpening: 'Opening the photo…', halvesOpenFailed: "Couldn't open this photo. Try another one.",
    halvesCam: 'Take my half', halvesShoot: 'Take the photo', halvesGallery: 'From gallery',
    halvesCamFlip: 'Flip', halvesCamTimer: '3 s',
    halvesCamStart: 'Starting the camera…', halvesCamOff: 'The camera is off',
    halvesCamDenied: 'Camera access is off. Allow the camera for this site in your browser, or choose a photo from the gallery.',
    halvesCamNone: 'No camera found here. Choose a photo from the gallery instead.',
    halvesCamBusy: "The camera didn't start. Another app may be using it. Try again, or choose a photo from the gallery.",
    halvesSaved: 'Your half is in', halvesJoined: 'Joined ♥',
    halvesGone: 'This challenge has been deleted.', halvesFailed: "That didn't work. Please try again.",

    halvesViewSave: 'Save the picture', halvesViewHold: 'You can also press and hold the picture to save it', halvesViewChange: 'Change my half',
    halvesViewAlt: '{title}: one picture made by {a} and {b}', halvesViewFailed: "The photos didn't load. Check your connection and try again.",
  },
});
