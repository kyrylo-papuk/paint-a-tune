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

  // он: тёмно-русые волосы с чёлкой до очков, прямоугольные очки, голубые глаза; тёмная футболка с маленьким рисунком, шорты. Чуть выше неё
  him: {
    palette: {
      h: '#a67f4c', H: '#cda66d', // волосы и блик
      s: '#f0c4a2', S: '#dba886', // кожа и тень
      e: '#3a2a22', E: '#3f86dc', w: '#ffffff', // закрытые глаза; голубые глаза и белок
      g: '#4a5072', // оправа очков
      b: '#f0a39a', m: '#b5564f', // румянец и губы
      t: '#4f5469', T: '#3d4154', // футболка
      p: '#f08a3c', // рисунок на футболке
      k: '#5d6f9c', K: '#4a5a84', // шорты
      r: '#3a3d4a', // шлёпанцы
    },
    head: [ // голова: глаза открыты, в очках
      '....hhhhhh...',
      '..hhhhhhhhh..',
      '.hhhHHhhhHhh.',
      '.hhHhhhhhhhh.',
      '.hhhhhhhhhhh.',
      '.hhhhhshhhhh.',
      '.hhhhhshhhhh.',
      '.hgEwgggEwgh.',
      '.hsggsssggsh.',
      '.hsbsssssbsh.',
      '..ssssmmsss..',
      '...sssssss...',
      '....sssss....',
      '.....SSS.....',
    ],
    headAsleep: [ // голова: глаза закрыты, без очков
      '....hhhhhh...',
      '..hhhhhhhhh..',
      '.hhhHHhhhHhh.',
      '.hhHhhhhhhhh.',
      '.hhhhhhhhhhh.',
      '.hhhhhshhhhh.',
      '.hhssssssshh.',
      '.hseessseesh.',
      '.hsssssssssh.',
      '.hsbsssssbsh.',
      '..ssssmmsss..',
      '...sssssss...',
      '....sssss....',
      '.....SSS.....',
    ],
    stand: [ // в полный рост
      '.....hhhhhh.....',
      '...hhhhhhhhh....',
      '..hhhHHhhhHhh...',
      '..hhHhhhhhhhh...',
      '..hhhhhhhhhhh...',
      '..hhhhhshhhhh...',
      '..hhhhhshhhhh...',
      '..hgEwgggEwgh...',
      '..hsggsssggsh...',
      '..hsbsssssbsh...',
      '...ssssmmsss....',
      '....sssssss.....',
      '.....sssss......',
      '......SSS.......',
      '..ttttttttttt...',
      '.ttttttttttttt..',
      '.ttttttttttttt..',
      '.ttTtttttpttTt..',
      '.sstttttttttss..',
      '.sstttttttttss..',
      '.sstttttttttss..',
      '.sstttttttttss..',
      '.sSTTTTTTTTTSs..',
      '...kkkkkkkkk....',
      '...kkkkkkkkk....',
      '...kkkkkkkkk....',
      '...kkkk.kkkk....',
      '...kkkk.kkkk....',
      '...KKKK.KKKK....',
      '....sss.sss.....',
      '....sss.sss.....',
      '....sss.sss.....',
      '....sss.sss.....',
      '....sss.sss.....',
      '....sss.sss.....',
      '....ssS.Sss.....',
      '....sss.sss.....',
      '...rrrr.rrrr....',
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
