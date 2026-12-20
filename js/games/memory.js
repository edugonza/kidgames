/* Memory: flip two cards, find matching animal pairs. Says the animal names. */
(function () {
  'use strict';

  var ANIMALS = [
    { e: '🐶', en: 'dog', es: 'perro' },
    { e: '🐱', en: 'cat', es: 'gato' },
    { e: '🐷', en: 'pig', es: 'cerdo' },
    { e: '🐮', en: 'cow', es: 'vaca' },
    { e: '🐸', en: 'frog', es: 'rana' },
    { e: '🐵', en: 'monkey', es: 'mono' },
    { e: '🐔', en: 'chicken', es: 'gallina' },
    { e: '🐧', en: 'penguin', es: 'pingüino' },
    { e: '🐰', en: 'rabbit', es: 'conejo' },
    { e: '🐻', en: 'bear', es: 'oso' },
    { e: '🐘', en: 'elephant', es: 'elefante' },
    { e: '🐢', en: 'turtle', es: 'tortuga' }
  ];

  /* level: [pairs, columns] */
  var LEVELS = { 1: [3, 3], 2: [4, 4], 3: [6, 4] };

  KG.register({
    id: 'memory',
    icon: '🃏',
    badge: '🐶 🐶',
    color: '#ce93d8',
    start: function (s) {

      function round() {
        var cfg = LEVELS[KG.level('memory')];
        var pairs = cfg[0];
        var animals = KG.sample(ANIMALS, pairs);
        var deck = KG.shuffle(animals.concat(animals));
        var first = null;
        var locked = false;
        var found = 0;
        var mistakes = 0;

        s.clear();
        s.prompt(KG.t('memoryPrompt'));

        var grid = KG.el('div', 'memory-grid cols-' + cfg[1] + ' rows-' + Math.ceil(deck.length / cfg[1]));
        deck.forEach(function (animal) {
          var card = KG.el('div', 'card');
          card.appendChild(KG.el('div', 'card-back', '?'));
          card.appendChild(KG.el('div', 'card-face', animal.e));
          card.animal = animal;
          KG.tap(card, function () { flip(card); });
          grid.appendChild(card);
        });
        s.stage.appendChild(grid);

        function flip(card) {
          if (locked || card.classList.contains('open')) return;
          card.classList.add('open');
          KG.sfx.flip();
          KG.say(KG.L(card.animal));

          if (!first) { first = card; return; }

          var second = card;
          if (first.animal === second.animal) {
            first.classList.add('matched');
            second.classList.add('matched');
            first = null;
            found++;
            KG.later(KG.sfx.match, 300);
            if (found === pairs) {
              KG.result('memory', mistakes <= pairs);
              KG.later(function () {
                KG.win(KG.t('memoryWin') + ' ' + KG.t('praise'), { big: true });
              }, 900);
              KG.later(round, 4200);
            }
          } else {
            mistakes++;
            locked = true;
            var a = first;
            first = null;
            KG.later(function () {
              a.classList.remove('open');
              second.classList.remove('open');
              locked = false;
            }, 1300);
          }
        }
      }

      round();
    }
  });
})();
