/* Words: drag each picture onto its written name.
   Tapping a word reads it aloud, so pre-readers can match by sound
   while learning what the written word looks like. */
(function () {
  'use strict';

  /* Short words only (they must fit on small cards). Unicode 6 emoji. */
  var WORDS = [
    { e: '🐱', en: 'cat', es: 'gato', nl: 'kat', it: 'gatto' },
    { e: '🐶', en: 'dog', es: 'perro', nl: 'hond', it: 'cane' },
    { e: '☀️', en: 'sun', es: 'sol', nl: 'zon', it: 'sole' },
    { e: '🐷', en: 'pig', es: 'cerdo', nl: 'varken', it: 'maiale' },
    { e: '🐮', en: 'cow', es: 'vaca', nl: 'koe', it: 'mucca' },
    { e: '🚗', en: 'car', es: 'coche', nl: 'auto', it: 'auto' },
    { e: '🐟', en: 'fish', es: 'pez', nl: 'vis', it: 'pesce' },
    { e: '🐝', en: 'bee', es: 'abeja', nl: 'bij', it: 'ape' },
    { e: '🎂', en: 'cake', es: 'tarta', nl: 'taart', it: 'torta' },
    { e: '🌳', en: 'tree', es: 'árbol', nl: 'boom', it: 'albero' },
    { e: '🌙', en: 'moon', es: 'luna', nl: 'maan', it: 'luna' },
    { e: '🐸', en: 'frog', es: 'rana', nl: 'kikker', it: 'rana' },
    { e: '🚂', en: 'train', es: 'tren', nl: 'trein', it: 'treno' },
    { e: '🏠', en: 'house', es: 'casa', nl: 'huis', it: 'casa' },
    { e: '🔑', en: 'key', es: 'llave', nl: 'sleutel', it: 'chiave' },
    { e: '🐻', en: 'bear', es: 'oso', nl: 'beer', it: 'orso' },
    { e: '⛵', en: 'boat', es: 'barco', nl: 'boot', it: 'barca' }
  ];

  var PAIRS_BY_LEVEL = { 1: 2, 2: 3, 3: 4 };

  function point(e) {
    var t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]) || e;
    return { x: t.clientX, y: t.clientY };
  }

  KG.data.words = WORDS;

  KG.register({
    id: 'words',
    icon: '✋',
    badge: '🐱 ➜ Aa',
    color: '#ffb74d',
    start: function (s) {
      var drag = null;   /* the picture currently being dragged */
      var zones = [];    /* word cards of the current round */
      var onDrop = null; /* set by each round */

      function zoneAt(x, y) {
        var pad = 20; /* forgiving drop area for little fingers */
        for (var i = 0; i < zones.length; i++) {
          var r = zones[i].getBoundingClientRect();
          if (x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad) return zones[i];
        }
        return null;
      }

      function highlight(zone) {
        for (var i = 0; i < zones.length; i++) {
          if (zones[i] === zone) zones[i].classList.add('over');
          else zones[i].classList.remove('over');
        }
      }

      function startDrag(e, pic) {
        if (drag || pic.placed) return;
        if (e.cancelable) e.preventDefault();
        var p = point(e);
        var r = pic.getBoundingClientRect();
        var ghost = KG.el('div', pic.className + ' ghost', pic.item.e);
        ghost.style.left = r.left + 'px';
        ghost.style.top = r.top + 'px';
        ghost.style.width = r.width + 'px';
        ghost.style.height = r.height + 'px';
        document.body.appendChild(ghost);
        pic.classList.add('lifted');
        KG.sfx.tap();
        drag = { pic: pic, ghost: ghost, dx: p.x - r.left, dy: p.y - r.top, rect: r };
      }

      function onMove(e) {
        if (!drag) return;
        var p = point(e);
        drag.ghost.style.left = (p.x - drag.dx) + 'px';
        drag.ghost.style.top = (p.y - drag.dy) + 'px';
        highlight(zoneAt(p.x, p.y));
      }

      function onEnd(e) {
        if (!drag) return;
        var d = drag;
        drag = null;
        var p = point(e);
        highlight(null);
        if (onDrop) onDrop(d, zoneAt(p.x, p.y));
      }

      /* Slide the picture back to where it came from. */
      function sendBack(d) {
        d.ghost.classList.add('return');
        d.ghost.style.left = d.rect.left + 'px';
        d.ghost.style.top = d.rect.top + 'px';
        setTimeout(function () {
          if (d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
          d.pic.classList.remove('lifted');
        }, 260);
      }

      function round() {
        var n = PAIRS_BY_LEVEL[KG.level('words')];
        var items = KG.sample(WORDS, n);
        var placed = 0;
        var mistakes = 0;

        s.clear();
        s.prompt(KG.t('wordsPrompt'));

        var board = KG.el('div', 'words-board n' + n);
        var pics = KG.el('div', 'words-pics');
        var zoneRow = KG.el('div', 'words-zones');
        zones = [];

        KG.shuffle(items).forEach(function (it) {
          var pic = KG.el('div', 'word-pic', it.e);
          pic.item = it;
          pic.addEventListener('touchstart', function (e) { startDrag(e, pic); }, false);
          pic.addEventListener('mousedown', function (e) { startDrag(e, pic); }, false);
          pics.appendChild(pic);
        });

        KG.shuffle(items).forEach(function (it) {
          var zone = KG.el('div', 'word-zone');
          zone.appendChild(KG.el('div', 'word-slot'));
          var word = KG.L(it).toUpperCase();
          zone.appendChild(KG.el('div', 'word-label' + (word.length >= 7 ? ' long' : ''), word));
          zone.item = it;
          KG.tap(zone, function () { if (!drag) KG.say(KG.L(it)); });
          zoneRow.appendChild(zone);
          zones.push(zone);
        });

        board.appendChild(pics);
        board.appendChild(zoneRow);
        s.stage.appendChild(board);

        onDrop = function (d, zone) {
          if (zone && !zone.filled && zone.item === d.pic.item) {
            zone.filled = true;
            d.pic.placed = true;
            zone.classList.add('filled');
            zone.firstChild.textContent = d.pic.item.e;
            if (d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
            d.pic.classList.remove('lifted');
            d.pic.classList.add('gone');
            KG.sfx.match();
            KG.say(KG.L(d.pic.item));
            placed++;
            if (placed === items.length) {
              KG.result('words', mistakes === 0);
              KG.later(function () { KG.win(KG.t('praise'), { big: n >= 3 }); }, 900);
              KG.later(round, 3600);
            }
          } else {
            if (zone && !zone.filled) {
              /* Wrong word: say what that word says, so the mistake teaches something. */
              mistakes++;
              KG.sfx.bad();
              zone.classList.add('nope');
              KG.say(KG.L(zone.item) + '?');
              setTimeout(function () { zone.classList.remove('nope'); }, 500);
            }
            sendBack(d);
          }
        };
      }

      document.addEventListener('touchmove', onMove, false);
      document.addEventListener('touchend', onEnd, false);
      document.addEventListener('touchcancel', onEnd, false);
      document.addEventListener('mousemove', onMove, false);
      document.addEventListener('mouseup', onEnd, false);

      round();

      return {
        destroy: function () {
          document.removeEventListener('touchmove', onMove, false);
          document.removeEventListener('touchend', onEnd, false);
          document.removeEventListener('touchcancel', onEnd, false);
          document.removeEventListener('mousemove', onMove, false);
          document.removeEventListener('mouseup', onEnd, false);
          if (drag && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
          drag = null;
        }
      };
    }
  });
})();
