/* Memory: flip two cards, find matching animal pairs. Says the animal names. */
(function () {
  'use strict';

  var ANIMALS = [
    { e: '🐶', en: 'dog', es: 'perro', nl: 'hond', it: 'cane' },
    { e: '🐱', en: 'cat', es: 'gato', nl: 'kat', it: 'gatto' },
    { e: '🐷', en: 'pig', es: 'cerdo', nl: 'varken', it: 'maiale' },
    { e: '🐮', en: 'cow', es: 'vaca', nl: 'koe', it: 'mucca' },
    { e: '🐸', en: 'frog', es: 'rana', nl: 'kikker', it: 'rana' },
    { e: '🐵', en: 'monkey', es: 'mono', nl: 'aap', it: 'scimmia' },
    { e: '🐔', en: 'chicken', es: 'gallina', nl: 'kip', it: 'gallina' },
    { e: '🐧', en: 'penguin', es: 'pingüino', nl: 'pinguïn', it: 'pinguino' },
    { e: '🐰', en: 'rabbit', es: 'conejo', nl: 'konijn', it: 'coniglio' },
    { e: '🐻', en: 'bear', es: 'oso', nl: 'beer', it: 'orso' },
    { e: '🐘', en: 'elephant', es: 'elefante', nl: 'olifant', it: 'elefante' },
    { e: '🐢', en: 'turtle', es: 'tortuga', nl: 'schildpad', it: 'tartaruga' }
  ];

  /* Sizes to choose from: number of cards, and how the picker draws it. */
  var SIZES = [[4, 2], [6, 3], [8, 4], [12, 4], [16, 4], [20, 5], [24, 6]];

  KG.data.animals = ANIMALS;

  KG.register({
    id: 'memory',
    icon: '🃏',
    badge: '🐶 🐶',
    color: '#ce93d8',
    start: function (s) {
      var cards = 0;      /* cards in the current game */
      var relayout = null;

      /* A small picture of a grid of cards. */
      function miniGrid(n, cols, cls) {
        var g = KG.el('div', 'mini-grid ' + (cls || ''));
        g.style.width = (cols * 1.15) + 'em';
        for (var i = 0; i < n; i++) g.appendChild(KG.el('span'));
        return g;
      }

      /* ---------- choosing the size ---------- */
      function picker() {
        relayout = null;
        s.clear();
        s.prompt(KG.t('memorySize'));
        var box = KG.el('div', 'size-picker');
        SIZES.forEach(function (sz) {
          var b = KG.el('div', 'size-option' + (sz[0] === KG.settings.memoryCards ? ' selected' : ''));
          b.appendChild(miniGrid(sz[0], sz[1]));
          KG.tap(b, function () {
            KG.sfx.tap();
            KG.settings.memoryCards = sz[0];
            KG.save();
            round(sz[0]);
          });
          box.appendChild(b);
        });
        s.stage.appendChild(box);
      }

      /* Columns x rows that make the cards as big as possible here. */
      function arrange(n) {
        var W = s.stage.clientWidth, H = s.stage.clientHeight;
        var best = null;
        for (var c = 2; c <= n; c++) {
          if (n % c) continue;
          var r = n / c;
          if (r < 2 && n > 3) continue;
          var size = Math.min(W / c, H / r);
          if (!best || size > best.size) best = { c: c, r: r, size: size };
        }
        return best;
      }

      /* ---------- playing ---------- */
      function round(n) {
        cards = n;
        var pairs = n / 2;
        var animals = KG.sample(ANIMALS, pairs);
        var deck = KG.shuffle(animals.concat(animals));
        var first = null;
        var locked = false;
        var found = 0;

        s.clear();
        s.prompt(KG.t('memoryPrompt'));

        var grid = KG.el('div', 'memory-grid');
        var els = deck.map(function (animal) {
          var card = KG.el('div', 'card');
          card.appendChild(KG.el('div', 'card-back', '?'));
          card.appendChild(KG.el('div', 'card-face', animal.e));
          card.animal = animal;
          KG.tap(card, function () { flip(card); });
          grid.appendChild(card);
          return card;
        });
        s.stage.appendChild(grid);

        /* change the size: a little grid button under the board */
        var change = KG.el('button', 'round-btn size-btn');
        change.appendChild(miniGrid(4, 2, 'tiny'));
        KG.tap(change, function () { KG.sfx.tap(); picker(); });
        s.answers.appendChild(change);

        relayout = function () {
          var vmin = Math.min(window.innerWidth, window.innerHeight) / 100;
          var a = arrange(n);
          var gap = Math.round(vmin * 1.2);
          var size = Math.floor(Math.min(a.size - 2 * gap, vmin * 24));
          grid.style.width = (a.c * (size + 2 * gap) + 2) + 'px'; /* +2: rounding must not wrap a row */
          els.forEach(function (card) {
            card.style.width = card.style.height = size + 'px';
            card.style.margin = gap + 'px';
            card.style.borderRadius = (size * 0.2) + 'px';
            card.firstChild.style.fontSize = (size * 0.5) + 'px';
            card.lastChild.style.fontSize = (size * 0.6) + 'px';
            card.firstChild.style.lineHeight = card.lastChild.style.lineHeight = size + 'px';
            card.firstChild.style.borderRadius = card.lastChild.style.borderRadius = (size * 0.2) + 'px';
          });
        };
        relayout();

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
              KG.later(function () {
                KG.win(KG.t('memoryWin') + ' ' + KG.t('praise'), { big: true });
              }, 900);
              KG.later(function () { round(n); }, 4200);
            }
          } else {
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

      function onResize() { if (relayout) relayout(); }
      window.addEventListener('resize', onResize, false);

      picker();
      return { destroy: function () { window.removeEventListener('resize', onResize, false); } };
    }
  });
})();
