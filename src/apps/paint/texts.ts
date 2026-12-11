// Строки «画旋律» на двух языках. Словарь у всех окон комнаты общий, поэтому каждый ключ начинается с paint.
import { addText } from '@/core/i18n';

addText({
  zh: {
    paintH1: '给 Liu Wanqing 画一段旋律。', paintSub: '点亮方块，听听它的声音。',
    paintTime: '时间 →', paintPitch: '高 ↑ · 低 ↓', paintPlay: '▶ 播放', paintStop: '■ 停止', paintClear: '清空',
    paintSound: '音色', paintHandpan: '手碟', paintXylo: '木琴', paintTempo: '速度',
    paintTemplates: '模板', paintNamePh: '名称', paintSave: '保存', paintShare: '🔗 分享链接', paintExamples: '示例',
    paintUntitled: '未命名', paintDel: '删除', paintEmpty: '先画点什么吧 🙂', paintSaved: '已保存 ✓',
    paintCopied: '链接已复制，发给朋友吧 💌', paintCopyPrompt: '复制这个链接：', paintReceived: '有人给你发了一段旋律，点 ▶ 播放',
    paintHeart: '爱心', paintSmile: '笑脸', paintWave: '波浪', paintStairs: '阶梯',
  },
  en: {
    paintH1: 'Paint a tune for Liu Wanqing.', paintSub: 'Draw something. Hear what it sounds like.',
    paintTime: 'time →', paintPitch: 'higher ↑ · lower ↓', paintPlay: '▶ Play', paintStop: '■ Stop', paintClear: 'Clear',
    paintSound: 'Sound', paintHandpan: 'Handpan', paintXylo: 'Xylophone', paintTempo: 'Tempo',
    paintTemplates: 'Templates', paintNamePh: 'Name', paintSave: 'Save', paintShare: '🔗 Share link', paintExamples: 'Examples',
    paintUntitled: 'Untitled', paintDel: 'Delete', paintEmpty: 'Draw something first 🙂', paintSaved: 'Saved ✓',
    paintCopied: 'Link copied — send it 💌', paintCopyPrompt: 'Copy this link:', paintReceived: 'Someone sent you a tune — press ▶',
    paintHeart: 'Heart', paintSmile: 'Smiley', paintWave: 'Wave', paintStairs: 'Stairs',
  },
});
