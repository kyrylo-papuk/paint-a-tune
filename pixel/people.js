// Пиксельные модельки нас двоих: палитры и спрайты. Каждая строка — ряд пикселей, буква — цвет из палитры, точка — пусто.
// Используются в комнате (room.js) и пригодятся на других страницах. Посмотреть крупно: pixel/index.html
window.PIXEL = {
  // она: длинные тёмные волосы на пробор, светлая кожа; короткая мятная маечка, чёрные шортики, красные тапочки
  her: {
    palette: {
      h: '#2a1c1b', H: '#4b3530', // волосы и блик
      s: '#f8d9c0', S: '#e7bda0', // кожа и тень
      e: '#33201d', w: '#ffffff', // глаза и блик в них
      b: '#f4a3a3', m: '#c9626a', // румянец и губы
      t: '#8fe3cf', T: '#6cc5b1', // маечка
      k: '#23212b', K: '#3b3846', // шортики
      r: '#e5675f', // тапочки
    },
    headAsleep: [ // голова, глаза закрыты — когда она лежит у него на груди
      '....hhhhhh....',
      '..hhhhhhhhhh..',
      '.hhhhhHhhhhhh.',
      '.hhhhhsshhhhh.',
      'hhhhsssssshhhh',
      'hhhsssssssshhh',
      'hhsssssssssshh',
      'hhseesssseeshh',
      'hhsssssssssshh',
      'hhsbssssssbshh',
      'hhhsssmmssshhh',
      'hhhhsssssshhhh',
      'hhhhhsssshhhhh',
    ],
    head: [ // голова, глаза открыты
      '....hhhhhh....',
      '..hhhhhhhhhh..',
      '.hhhhhHhhhhhh.',
      '.hhhhhsshhhhh.',
      'hhhhsssssshhhh',
      'hhhsssssssshhh',
      'hhsssssssssshh',
      'hhsewssssewshh',
      'hhseesssseeshh',
      'hhsbssssssbshh',
      'hhhsssmmssshhh',
      'hhhhsssssshhhh',
      'hhhhhsssshhhhh',
    ],
    stand: [ // в полный рост
      '.....hhhhhh.....',
      '...hhhhhhhhhh...',
      '..hhhhhHhhhhhh..',
      '..hhhhhsshhhhh..',
      '.hhhhsssssshhhh.',
      '.hhhsssssssshhh.',
      '.hhsssssssssshh.',
      '.hhsewssssewshh.',
      '.hhseesssseeshh.',
      '.hhsbssssssbshh.',
      '.hhhsssmmssshhh.',
      '.hhhhsssssshhhh.',
      '.hhhhhsssshhhhh.',
      '..hhh.sSSs.hhh..',
      '..hhsstsstsshh..',
      '..hsttttttttsh..',
      '..hsttttttttsh..',
      '..ssttttttttss..',
      '..ssTTTTTTTTss..',
      '..ss.ssssss.ss..',
      '..ss.kkkkkk.ss..',
      '..sskkkkkkkkss..',
      '..sSkkkkkkkkSs..',
      '....kkkkkkkk....',
      '....kkk..kkk....',
      '....sss..sss....',
      '....sss..sss....',
      '....sss..sss....',
      '....sss..sss....',
      '....ssS..Sss....',
      '.....ss..ss.....',
      '.....ss..ss.....',
      '.....ss..ss.....',
      '.....ss..ss.....',
      '.....sS..Ss.....',
      '....rrr..rrr....',
    ],
  },

  // он: пока условная внешность — подгоним по фотографиям
  him: {
    palette: {
      h: '#5a3d2b', H: '#7d5a40',
      s: '#f3cba8', S: '#dfae8a',
      e: '#3a2420',
      b: '#f0a39a', m: '#b5564f',
      t: '#8fa1c4', T: '#7688ad', // футболка
      k: '#4c5372', K: '#3d4460', // штаны
    },
    headAsleep: [
      '....hhhhhh...',
      '..hhhhhhhhh..',
      '.hhhHHhhhhhh.',
      '.hhHhhhhhhhh.',
      '.hhhhsshhhhh.',
      '.hhssssssshh.',
      '.hsssssssssh.',
      '.hseessseesh.',
      '.hsssssssssh.',
      '..sbsssssbs..',
      '..ssssmmsss..',
      '...sssssss...',
      '....sssss....',
      '.....SSS.....',
    ],
  },

  // нарисовать спрайт: shear наклоняет его (например, голову к плечу)
  draw(ctx, rows, palette, x, y, shear = 0) {
    rows.forEach((row, r) => {
      const dx = Math.round((rows.length - 1 - r) * shear);
      for (let c = 0; c < row.length; c++) {
        if (!palette[row[c]]) continue;
        ctx.fillStyle = palette[row[c]];
        ctx.fillRect(x + c + dx, y + r, 1, 1);
      }
    });
  },
};
