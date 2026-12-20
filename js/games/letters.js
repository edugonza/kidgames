/* Letters: "Find the letter B!" – then "B is for ball!" with a picture. */
(function () {
  'use strict';

  var ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  /* letter -> [emoji, word]. Letters without a good picture are left out;
     the game then just says the letter. */
  var WORDS = {
    en: {
      A: ['🍎', 'apple'], B: ['🏀', 'ball'], C: ['🐱', 'cat'], D: ['🐶', 'dog'],
      E: ['🐘', 'elephant'], F: ['🐟', 'fish'], G: ['🍇', 'grapes'], H: ['🏠', 'house'],
      I: ['🍦', 'ice cream'], J: ['👖', 'jeans'], K: ['🔑', 'key'], L: ['🍋', 'lemon'],
      M: ['🐵', 'monkey'], N: ['👃', 'nose'], O: ['🐙', 'octopus'], P: ['🐷', 'pig'],
      Q: ['👑', 'queen'], R: ['🐰', 'rabbit'], S: ['☀️', 'sun'], T: ['🌳', 'tree'],
      U: ['☔', 'umbrella'], V: ['🎻', 'violin'], W: ['🐳', 'whale'], Y: ['💛', 'yellow']
    },
    es: {
      A: ['🌳', 'árbol'], B: ['🐳', 'ballena'], C: ['🏠', 'casa'], D: ['🎲', 'dado'],
      E: ['🐘', 'elefante'], F: ['🍓', 'fresa'], G: ['🐱', 'gato'], H: ['🍦', 'helado'],
      I: ['⛪', 'iglesia'], K: ['🐨', 'koala'], L: ['🌙', 'luna'], M: ['🍎', 'manzana'],
      N: ['☁️', 'nube'], O: ['🐻', 'oso'], P: ['🐶', 'perro'], Q: ['🧀', 'queso'],
      R: ['🐭', 'ratón'], S: ['☀️', 'sol'], T: ['🐢', 'tortuga'], U: ['🍇', 'uvas'],
      V: ['🐮', 'vaca'], Z: ['👞', 'zapato']
    },
    nl: {
      A: ['🐵', 'aap'], B: ['🏀', 'bal'], C: ['🍋', 'citroen'], D: ['🐬', 'dolfijn'],
      E: ['🐿️', 'eekhoorn'], F: ['🚲', 'fiets'], G: ['🎸', 'gitaar'], H: ['🏠', 'huis'],
      I: ['🍦', 'ijsje'], J: ['👗', 'jurk'], K: ['🐱', 'kat'], L: ['💡', 'lamp'],
      M: ['🌙', 'maan'], N: ['👃', 'neus'], O: ['🐘', 'olifant'], P: ['🍐', 'peer'],
      R: ['🚀', 'raket'], S: ['🐌', 'slak'], T: ['🍅', 'tomaat'], V: ['🐟', 'vis'],
      W: ['🐳', 'walvis'], Z: ['☀️', 'zon']
    },
    it: {
      A: ['🐝', 'ape'], B: ['🍌', 'banana'], C: ['🐶', 'cane'], D: ['🎲', 'dado'],
      E: ['🐘', 'elefante'], F: ['🍓', 'fragola'], G: ['🐱', 'gatto'], H: ['🏨', 'hotel'],
      I: ['🏝️', 'isola'], L: ['🌙', 'luna'], M: ['🍎', 'mela'], N: ['🚢', 'nave'],
      O: ['🐻', 'orso'], P: ['🐟', 'pesce'], Q: ['🖼️', 'quadro'], R: ['🚀', 'razzo'],
      S: ['☀️', 'sole'], T: ['🚂', 'treno'], U: ['🍇', 'uva'], V: ['🌋', 'vulcano'],
      Z: ['🎃', 'zucca']
    }
  };

  KG.letterWords = WORDS; /* shared with the tracing game */

  /* level: [number of choices, show lowercase?] */
  var LEVELS = { 1: [3, false], 2: [4, false], 3: [4, true] };

  KG.register({
    id: 'letters',
    icon: '🔤',
    badge: 'A B C',
    color: '#aed581',
    start: function (s) {
      var lastLetter = null;

      function round() {
        var cfg = LEVELS[KG.level('letters')];
        var target = KG.pickNot(ALPHABET, lastLetter);
        lastLetter = target;
        var others = KG.sample(ALPHABET.filter(function (l) { return l !== target; }), cfg[0] - 1);
        var choices = KG.shuffle([target].concat(others));
        var question = KG.t('letterPrompt', { x: target });
        var mistakes = 0;
        var done = false;

        s.clear();
        s.prompt(question);

        var field = KG.el('div', 'letter-field');
        choices.forEach(function (letter) {
          var btn = KG.el('div', 'letter-btn', cfg[1] ? letter.toLowerCase() : letter);
          KG.tap(btn, function () {
            if (done || btn.classList.contains('wrong')) return;
            if (letter === target) {
              done = true;
              btn.classList.add('correct');
              KG.result('letters', mistakes === 0);
              var list = WORDS[KG.settings.lang] || WORDS.en;
              var w = list[target];
              if (w) {
                KG.win(KG.t('letterWin', { x: target, w: w[1] }) + ' ' + KG.t('praise'));
                KG.bigPop(w[0], 2400);
              } else {
                KG.win(target + '! ' + KG.t('praise'));
              }
              KG.later(round, 3000);
            } else {
              mistakes++;
              KG.wrong(btn, question);
            }
          });
          field.appendChild(btn);
        });
        s.stage.appendChild(field);
      }

      round();
    }
  });
})();
