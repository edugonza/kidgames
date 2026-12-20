/* Colors and shapes: "Tap the red one!" / "Tap the star!" */
(function () {
  'use strict';

  var COLORS = [
    { hex: '#e53935', en: 'red', es: 'rojo', nl: 'rood', it: 'rosso' },
    { hex: '#1e88e5', en: 'blue', es: 'azul', nl: 'blauw', it: 'blu' },
    { hex: '#fdd835', en: 'yellow', es: 'amarillo', nl: 'geel', it: 'giallo' },
    { hex: '#43a047', en: 'green', es: 'verde', nl: 'groen', it: 'verde' },
    { hex: '#fb8c00', en: 'orange', es: 'naranja', nl: 'oranje', it: 'arancione' },
    { hex: '#8e24aa', en: 'purple', es: 'morado', nl: 'paars', it: 'viola' },
    { hex: '#f48fb1', en: 'pink', es: 'rosa', nl: 'roze', it: 'rosa' },
    { hex: '#6d4c41', en: 'brown', es: 'marrón', nl: 'bruin', it: 'marrone' }
  ];

  function starPoints() {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var r = i % 2 === 0 ? 47 : 20;
      var a = Math.PI / 5 * i - Math.PI / 2;
      pts.push((50 + r * Math.cos(a)).toFixed(1) + ',' + (54 + r * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  }

  /* Shape names include the article so the prompt reads "¡Toca la estrella!",
     "Tik op de ster!", "Tocca la stella!" */
  var SHAPES = [
    { svg: '<circle cx="50" cy="50" r="44"/>', en: 'circle', es: 'el círculo', nl: 'de cirkel', it: 'il cerchio' },
    { svg: '<rect x="9" y="9" width="82" height="82" rx="4"/>', en: 'square', es: 'el cuadrado', nl: 'het vierkant', it: 'il quadrato' },
    { svg: '<polygon points="50,6 95,90 5,90" stroke-linejoin="round"/>', en: 'triangle', es: 'el triángulo', nl: 'de driehoek', it: 'il triangolo' },
    { svg: '<polygon points="' + starPoints() + '" stroke-linejoin="round"/>', en: 'star', es: 'la estrella', nl: 'de ster', it: 'la stella' },
    { svg: '<path d="M50 90 C 20 68, 3 48, 14 26 C 24 8, 44 10, 50 28 C 56 10, 76 8, 86 26 C 97 48, 80 68, 50 90 Z"/>', en: 'heart', es: 'el corazón', nl: 'het hart', it: 'il cuore' },
    { svg: '<rect x="3" y="24" width="94" height="52" rx="4"/>', en: 'rectangle', es: 'el rectángulo', nl: 'de rechthoek', it: 'il rettangolo' }
  ];

  /* level: [number of choices, colors to use, shapes to use] */
  var LEVELS = {
    1: [3, 4, 3],
    2: [4, 6, 5],
    3: [5, 8, 6]
  };

  function shapeHTML(shape, color) {
    return '<svg viewBox="0 0 100 100" class="shape-svg"><g fill="' + color.hex +
      '" stroke="rgba(0,0,0,0.18)" stroke-width="3">' + shape.svg + '</g></svg>';
  }

  KG.data.colors = COLORS;
  KG.data.shapes = SHAPES;

  KG.register({
    id: 'colors',
    icon: '🔺',
    badge: '🔴 🔷',
    color: '#4fc3f7',
    start: function (s) {
      var askColor = Math.random() < 0.5;
      var lastTarget = null;

      function round() {
        var cfg = LEVELS[KG.level('colors')];
        var nChoices = cfg[0];
        var colors = COLORS.slice(0, cfg[1]);
        var shapes = SHAPES.slice(0, cfg[2]);
        askColor = !askColor; /* alternate between color and shape questions */
        nChoices = Math.min(nChoices, askColor ? colors.length : shapes.length);

        var items = [];
        var target;
        if (askColor) {
          var cs = KG.sample(colors, nChoices);
          for (var i = 0; i < cs.length; i++) items.push({ color: cs[i], shape: KG.pick(shapes), key: cs[i] });
        } else {
          var ss = KG.sample(shapes, nChoices);
          for (var j = 0; j < ss.length; j++) items.push({ color: KG.pick(colors), shape: ss[j], key: ss[j] });
        }
        /* choose a target that differs from last round when possible */
        target = items[0];
        for (var t = 0; t < items.length; t++) {
          if (items[t].key !== lastTarget) { target = items[t]; break; }
        }
        lastTarget = target.key;
        items = KG.shuffle(items);

        var name = KG.L(target.key);
        var question = askColor ? KG.t('colorPrompt', { x: name }) : KG.t('shapePrompt', { x: name });
        var mistakes = 0;
        var done = false;

        s.clear();
        s.prompt(question);

        var field = KG.el('div', 'shape-field n' + items.length);
        items.forEach(function (it) {
          var btn = KG.el('div', 'shape-btn');
          btn.innerHTML = shapeHTML(it.shape, it.color);
          KG.tap(btn, function () {
            if (done || btn.classList.contains('wrong')) return;
            if (it === target) {
              done = true;
              btn.classList.add('correct');
              KG.result('colors', mistakes === 0);
              KG.win(KG.cap(name) + '! ' + KG.t('praise'));
              KG.later(round, 2400);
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
