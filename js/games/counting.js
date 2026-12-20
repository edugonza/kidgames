/* Counting: "How many apples?" – tap the objects to count them out loud,
   then tap the right number. */
(function () {
  'use strict';

  /* Only emoji from Unicode 6 so they show up on old iOS versions too. */
  var THINGS = [
    { e: '🍎', en: 'How many apples?', es: '¿Cuántas manzanas hay?',
      nl: "Hoeveel appels?", it: "Quante mele?" },
    { e: '🐟', en: 'How many fish?', es: '¿Cuántos peces hay?',
      nl: "Hoeveel vissen?", it: "Quanti pesci?" },
    { e: '🎈', en: 'How many balloons?', es: '¿Cuántos globos hay?',
      nl: "Hoeveel ballonnen?", it: "Quanti palloncini?" },
    { e: '🐶', en: 'How many puppies?', es: '¿Cuántos perritos hay?',
      nl: "Hoeveel puppy's?", it: "Quanti cagnolini?" },
    { e: '🍓', en: 'How many strawberries?', es: '¿Cuántas fresas hay?',
      nl: "Hoeveel aardbeien?", it: "Quante fragole?" },
    { e: '🚗', en: 'How many cars?', es: '¿Cuántos coches hay?',
      nl: "Hoeveel auto's?", it: "Quante macchine?" },
    { e: '🌸', en: 'How many flowers?', es: '¿Cuántas flores hay?',
      nl: "Hoeveel bloemen?", it: "Quanti fiori?" },
    { e: '🐢', en: 'How many turtles?', es: '¿Cuántas tortugas hay?',
      nl: "Hoeveel schildpadden?", it: "Quante tartarughe?" },
    { e: '🍌', en: 'How many bananas?', es: '¿Cuántos plátanos hay?',
      nl: "Hoeveel bananen?", it: "Quante banane?" },
    { e: '🐝', en: 'How many bees?', es: '¿Cuántas abejas hay?',
      nl: "Hoeveel bijen?", it: "Quante api?" },
    { e: '🐞', en: 'How many ladybugs?', es: '¿Cuántas mariquitas hay?',
      nl: "Hoeveel lieveheersbeestjes?", it: "Quante coccinelle?" },
    { e: '⭐', en: 'How many stars?', es: '¿Cuántas estrellas hay?',
      nl: "Hoeveel sterren?", it: "Quante stelle?" }
  ];

  var MAX_BY_LEVEL = { 1: 3, 2: 5, 3: 10 };

  KG.data.counting = THINGS;

  KG.register({
    id: 'count',
    icon: '🍎',
    badge: '1 2 3',
    color: '#ff8a65',
    start: function (s) {
      var lastThing = null;

      function round() {
        var max = MAX_BY_LEVEL[KG.level('count')];
        var n = KG.randInt(1, max);
        var thing = KG.pickNot(THINGS, lastThing);
        lastThing = thing;
        var question = KG.L(thing);
        var mistakes = 0;
        var counted = 0;
        var done = false;

        s.clear();
        s.prompt(question);

        var field = KG.el('div', 'count-field ' + (n <= 3 ? 'size-l' : n <= 6 ? 'size-m' : 'size-s'));
        for (var i = 0; i < n; i++) {
          var item = KG.el('div', 'count-item', thing.e);
          item.style.transform = 'rotate(' + KG.randInt(-15, 15) + 'deg)';
          item.style.webkitTransform = item.style.transform;
          KG.tap(item, onItem);
          field.appendChild(item);
        }
        s.stage.appendChild(field);

        /* Tapping an object counts it out loud: "one", "two", ... */
        function onItem() {
          if (this.getAttribute('data-n')) {
            KG.say(this.getAttribute('data-n'));
            return;
          }
          counted++;
          this.setAttribute('data-n', counted);
          this.classList.add('counted');
          this.appendChild(KG.el('span', 'count-badge', counted));
          KG.sfx.tap();
          KG.say(String(counted));
        }

        /* Three number choices, always in order like a number line. */
        var choices = [n];
        while (choices.length < Math.min(3, max)) {
          var c = KG.randInt(Math.max(1, n - 3), Math.min(max, n + 3));
          if (choices.indexOf(c) < 0) choices.push(c);
        }
        choices.sort(function (a, b) { return a - b; });

        choices.forEach(function (c) {
          var btn = KG.el('button', 'answer number-btn', c);
          KG.tap(btn, function () {
            if (done || btn.classList.contains('wrong')) return;
            if (c === n) {
              done = true;
              btn.classList.add('correct');
              KG.result('count', mistakes === 0);
              KG.win(KG.t('countWin', { n: n }) + ' ' + KG.t('praise'));
              KG.later(round, 2600);
            } else {
              mistakes++;
              KG.wrong(btn, question);
            }
          });
          s.answers.appendChild(btn);
        });
      }

      round();
    }
  });
})();
