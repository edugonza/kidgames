/* Colouring book: pick a picture, pick a colour, tap an area to fill it.
   Pictures are simple original line art defined below as SVG paths, so they
   are sharp on any screen and cost nothing to store offline.
   Fills and brush strokes are saved automatically per picture. */
(function () {
  'use strict';

  /* ---------- path helpers (400 x 300 canvas) ---------- */
  function E(cx, cy, rx, ry) {
    return 'M' + (cx - rx) + ' ' + cy + ' A' + rx + ' ' + ry + ' 0 1 0 ' + (cx + rx) + ' ' + cy +
      ' A' + rx + ' ' + ry + ' 0 1 0 ' + (cx - rx) + ' ' + cy + ' Z';
  }
  function C(cx, cy, r) { return E(cx, cy, r, r); }
  function R(x, y, w, h) { return 'M' + x + ' ' + y + ' H' + (x + w) + ' V' + (y + h) + ' H' + x + ' Z'; }
  function P() {
    var a = arguments, d = 'M' + a[0] + ' ' + a[1];
    for (var i = 2; i < a.length; i += 2) d += ' L' + a[i] + ' ' + a[i + 1];
    return d + ' Z';
  }
  function STAR(cx, cy, r) {
    var d = '';
    for (var i = 0; i < 10; i++) {
      var rr = i % 2 ? r * 0.45 : r, a = Math.PI / 5 * i - Math.PI / 2;
      d += (i ? ' L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1);
    }
    return d + ' Z';
  }
  function ink(d) { return { d: d, ink: '#263238' }; }
  var BG = R(0, 0, 400, 300);

  /* ---------- the pictures ----------
     regions: fillable areas, drawn in order (later ones on top).
              {d, ink} entries are fixed dark details (pupils etc).
     lines:   outline-only details that can't be filled. */
  var PICTURES = [];

  PICTURES.push({
    id: 'fish', en: 'the fish', es: 'el pez', nl: 'de vis', it: 'il pesce',
    regions: [
      BG,
      'M0 262 C 100 240, 300 285, 400 255 L400 300 L0 300 Z',
      'M40 300 C 20 250, 60 220, 40 170 C 30 140, 70 130, 60 100 L 80 110 C 85 140, 50 160, 65 190 C 80 230, 50 260, 70 300 Z',
      C(335, 60, 13), C(355, 28, 8), C(312, 95, 7),
      'M122 150 L50 95 L62 150 L50 205 Z',
      'M168 95 C 185 48, 240 52, 252 98 Z',
      E(200, 150, 95, 62),
      'M195 90 C 178 120, 178 180, 195 210 L 218 208 C 200 180, 200 120, 218 92 Z',
      E(185, 178, 24, 13),
      C(256, 135, 16), ink(C(261, 135, 7))
    ],
    lines: ['M292 165 Q 280 175 268 166']
  });

  PICTURES.push({
    id: 'house', en: 'the house', es: 'la casa', nl: 'het huis', it: 'la casa',
    regions: [
      BG,
      C(60, 55, 32),
      'M280 80 C 258 80, 258 55, 282 55 C 285 35, 315 32, 322 48 C 335 35, 368 45, 358 62 C 380 65, 376 86, 355 85 Z',
      R(0, 240, 400, 60),
      R(238, 68, 28, 60),
      R(110, 140, 180, 110),
      P(95, 145, 200, 60, 305, 145),
      R(180, 185, 40, 65),
      R(127, 165, 38, 34), R(235, 165, 38, 34),
      P(180, 250, 220, 250, 240, 300, 160, 300),
      ink(C(212, 220, 3.5))
    ],
    lines: ['M146 165 V199', 'M127 182 H165', 'M254 165 V199', 'M235 182 H273']
  });

  (function () {
    var regions = [
      BG,
      R(0, 255, 400, 45),
      C(342, 52, 26),
      'M196 150 C 190 200, 205 230, 198 258 L206 258 C 212 230, 197 200, 204 150 Z',
      'M203 215 C 230 185, 265 190, 277 200 C 257 226, 226 229, 203 215 Z',
      'M199 232 C 170 202, 135 207, 123 217 C 143 242, 174 245, 199 232 Z'
    ];
    for (var i = 0; i < 6; i++) {
      var a = Math.PI / 3 * i - Math.PI / 2;
      regions.push(C(Math.round(200 + 46 * Math.cos(a)), Math.round(108 + 46 * Math.sin(a)), 30));
    }
    regions.push(C(200, 108, 27));
    PICTURES.push({ id: 'flower', en: 'the flower', es: 'la flor', nl: 'de bloem', it: 'il fiore', regions: regions, lines: [] });
  })();

  PICTURES.push({
    id: 'cat', en: 'the cat', es: 'el gato', nl: 'de kat', it: 'il gatto',
    regions: [
      BG,
      E(200, 272, 150, 24),
      'M265 245 C 330 250, 342 190, 310 168 L 299 178 C 322 200, 310 234, 262 230 Z',
      E(200, 212, 75, 60),
      E(200, 226, 38, 40),
      P(146, 92, 142, 28, 192, 64), P(254, 92, 258, 28, 208, 64),
      P(155, 78, 152, 45, 178, 64), P(245, 78, 248, 45, 222, 64),
      C(200, 122, 62),
      E(178, 110, 11, 14), E(222, 110, 11, 14),
      ink(E(180, 113, 5, 8)), ink(E(224, 113, 5, 8)),
      P(192, 134, 208, 134, 200, 144),
      E(168, 270, 20, 11), E(232, 270, 20, 11)
    ],
    lines: [
      'M200 144 Q 192 158 180 151', 'M200 144 Q 208 158 220 151',
      'M160 135 L120 128', 'M160 142 L118 146', 'M240 135 L280 128', 'M240 142 L282 146'
    ]
  });

  PICTURES.push({
    id: 'car', en: 'the car', es: 'el coche', nl: 'de auto', it: 'la macchina',
    regions: [
      BG,
      C(340, 55, 28),
      R(0, 238, 400, 62),
      R(20, 264, 50, 9), R(175, 264, 50, 9), R(330, 264, 50, 9),
      'M60 205 L60 168 C 60 156, 70 150, 85 150 L 120 150 L 150 105 C 155 98, 160 95, 170 95 L 255 95 C 265 95, 272 100, 278 108 L 305 150 L 330 152 C 345 154, 350 162, 350 175 L 350 205 Z',
      P(160, 145, 178, 108, 210, 108, 210, 145),
      P(222, 145, 222, 108, 258, 108, 282, 145),
      E(340, 170, 8, 10),
      C(125, 208, 30), C(290, 208, 30),
      C(125, 208, 12), C(290, 208, 12)
    ],
    lines: ['M216 152 V198', 'M198 165 H210']
  });

  PICTURES.push({
    id: 'butterfly', en: 'the butterfly', es: 'la mariposa', nl: 'de vlinder', it: 'la farfalla',
    regions: [
      BG,
      'M195 140 C 150 60, 70 40, 60 90 C 55 130, 120 150, 195 152 Z',
      'M205 140 C 250 60, 330 40, 340 90 C 345 130, 280 150, 205 152 Z',
      'M195 156 C 130 160, 90 200, 110 235 C 130 262, 180 222, 195 172 Z',
      'M205 156 C 270 160, 310 200, 290 235 C 270 262, 220 222, 205 172 Z',
      C(112, 96, 17), C(288, 96, 17), C(142, 206, 12), C(258, 206, 12),
      E(200, 162, 11, 62),
      C(200, 92, 15),
      C(158, 44, 7), C(242, 44, 7)
    ],
    lines: ['M194 80 C 185 56, 172 46, 163 46', 'M206 80 C 215 56, 228 46, 237 46']
  });

  PICTURES.push({
    id: 'rocket', en: 'the rocket', es: 'el cohete', nl: 'de raket', it: 'il razzo',
    regions: [
      BG,
      STAR(60, 200, 14), STAR(340, 60, 16), STAR(320, 180, 10), STAR(100, 40, 10),
      C(80, 110, 34),
      C(335, 250, 28),
      'M157 150 L118 216 L160 200 Z', 'M243 150 L282 216 L240 200 Z',
      'M165 200 C 170 240, 190 260, 200 288 C 210 260, 230 240, 235 200 Z',
      'M180 200 C 185 225, 195 240, 200 258 C 205 240, 215 225, 220 200 Z',
      'M200 28 C 240 60, 252 120, 246 202 L 154 202 C 148 120, 160 60, 200 28 Z',
      'M172 62 C 190 52, 210 52, 228 62 L 233 75 C 212 66, 188 66, 167 75 Z',
      C(200, 118, 24),
      C(200, 118, 14)
    ],
    lines: []
  });

  PICTURES.push({
    id: 'icecream', en: 'the ice cream', es: 'el helado', nl: 'het ijsje', it: 'il gelato',
    regions: [
      BG,
      P(148, 150, 252, 150, 200, 288),
      C(166, 128, 40), C(234, 128, 40),
      C(200, 84, 42),
      C(200, 34, 13)
    ],
    lines: ['M164 180 L222 226', 'M236 180 L178 226', 'M190 172 L230 202', 'M210 172 L170 202', 'M206 30 Q 214 12 226 10']
  });

  PICTURES.push({
    id: 'turtle', en: 'the turtle', es: 'la tortuga', nl: 'de schildpad', it: 'la tartaruga',
    regions: [
      BG,
      C(340, 55, 28),
      R(0, 245, 400, 55),
      E(132, 214, 19, 15), E(268, 214, 19, 15),
      P(102, 196, 68, 208, 104, 210),
      C(322, 170, 30),
      'M100 205 C 100 118, 300 118, 300 205 Z',
      'M160 140 C 185 127, 215 127, 240 140 L225 152 L175 152 Z',
      'M110 205 C 112 172, 130 152, 160 140 L175 152 L160 180 L175 205 Z',
      'M290 205 C 288 172, 270 152, 240 140 L225 152 L240 180 L225 205 Z',
      P(175, 152, 225, 152, 240, 180, 225, 205, 175, 205, 160, 180),
      'M92 204 H308 V212 C 308 222, 92 222, 92 212 Z',
      ink(C(331, 162, 5))
    ],
    lines: ['M318 182 Q 330 190 342 180']
  });

  (function () {
    var regions = [BG, C(345, 55, 30)];
    for (var k = 0; k < 5; k++) {
      var ro = 150 - k * 18, ri = ro - 18;
      regions.push('M' + (200 - ro) + ' 240 A' + ro + ' ' + ro + ' 0 0 1 ' + (200 + ro) + ' 240 L' + (200 + ri) +
        ' 240 A' + ri + ' ' + ri + ' 0 0 0 ' + (200 - ri) + ' 240 Z');
    }
    regions.push(R(0, 250, 400, 50));
    regions.push('M20 255 C 5 255, 5 230, 25 230 C 30 212, 62 210, 68 228 C 88 222, 102 240, 92 255 Z');
    regions.push('M308 255 C 298 255, 298 230, 318 230 C 323 212, 355 210, 361 228 C 381 222, 395 240, 385 255 Z');
    PICTURES.push({ id: 'rainbow', en: 'the rainbow', es: 'el arcoíris', nl: 'de regenboog', it: 'l\'arcobaleno', regions: regions, lines: [] });
  })();

  var COLOURS = ['#e53935', '#fb8c00', '#fdd835', '#9ccc65', '#43a047', '#4fc3f7', '#1e88e5',
    '#8e24aa', '#f48fb1', '#ffcc80', '#8d6e63', '#9e9e9e', '#263238', '#ffffff'];
  COLOURS = COLOURS.concat(KG.GLITTER_KEYS);
  var WHITE = '#ffffff';

  /* fill/stroke value for a colour (glitter = a pattern defined in the SVG) */
  function paint(c, uid) {
    return KG.GLITTER[c] ? 'url(#' + uid + c.replace(':', '-') + ')' : c;
  }
  var STORE_KEY = 'kidgames-colouring';
  var BRUSH_SIZES = [6, 14, 28]; /* in picture units (picture is 400 x 300) */
  var SVGNS = 'http://www.w3.org/2000/svg';

  var BUCKET_ICON = '<svg viewBox="0 0 100 100" class="tool-svg">' +
    '<path d="M18 46 L50 14 L84 48 L52 80 Z" fill="#cfd8dc" stroke="#37474f" stroke-width="6" stroke-linejoin="round"/>' +
    '<path d="M18 46 L84 48" stroke="#37474f" stroke-width="5"/>' +
    '<path d="M84 48 C 94 62, 96 76, 89 84 C 82 90, 73 83, 78 72 C 81 64, 84 56, 84 48 Z" fill="#1e88e5"/>' +
    '</svg>';

  /* Saved state per picture: { fills: [...], strokes: [{i, c, w, p:[x,y,...]}] } */
  function loadAll() {
    try { return JSON.parse(window.localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveAll(all) {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(all)); } catch (e) { }
  }

  function stateFor(all, pic) {
    var st = all[pic.id];
    if (st && st.push) st = { fills: st, strokes: [] }; /* older format: just fills */
    if (!st || !st.fills || st.fills.length !== pic.regions.length) {
      st = { fills: [], strokes: [] };
      for (var i = 0; i < pic.regions.length; i++) st.fills.push(WHITE);
    }
    return { fills: st.fills.slice(), strokes: (st.strokes || []).slice() };
  }

  function strokeD(s) {
    var p = s.p, d = 'M' + p[0] + ' ' + p[1];
    if (p.length === 2) return d + ' L' + (p[0] + 0.01) + ' ' + p[1]; /* a dot */
    for (var i = 2; i < p.length; i += 2) d += ' L' + p[i] + ' ' + p[i + 1];
    return d;
  }

  var STROKE = 'stroke="#263238" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';

  /* interactive: adds per-region brush layers (clipped to the region) */
  function svgMarkup(pic, st, cls, uid, interactive) {
    var byRegion = {};
    st.strokes.forEach(function (s) { (byRegion[s.i] = byRegion[s.i] || []).push(s); });
    var defs = '';
    var body = '';
    pic.regions.forEach(function (r, i) {
      if (typeof r !== 'string') {
        body += '<path d="' + r.d + '" fill="' + r.ink + '" pointer-events="none"/>';
        return;
      }
      body += '<path data-i="' + i + '" d="' + r + '" fill="' + paint(st.fills[i], uid) + '" ' + STROKE + '/>';
      if (interactive || byRegion[i]) {
        defs += '<clipPath id="' + uid + 'c' + i + '"><path d="' + r + '"/></clipPath>';
        body += '<g data-g="' + i + '" clip-path="url(#' + uid + 'c' + i + ')" pointer-events="none">';
        (byRegion[i] || []).forEach(function (s) {
          body += '<path d="' + strokeD(s) + '" fill="none" stroke="' + paint(s.c, uid) + '" stroke-width="' + s.w +
            '" stroke-linecap="round" stroke-linejoin="round"/>';
        });
        /* outline again on top of the brush strokes */
        body += '</g><path d="' + r + '" fill="none" pointer-events="none" ' + STROKE + '/>';
      }
    });
    pic.lines.forEach(function (d) {
      body += '<path d="' + d + '" fill="none" pointer-events="none" ' + STROKE + '/>';
    });
    /* glitter patterns: all of them when colouring, only the used ones in thumbnails */
    KG.GLITTER_KEYS.forEach(function (g) {
      var used = interactive || st.fills.indexOf(g) >= 0 ||
        st.strokes.some(function (s) { return s.c === g; });
      if (used) defs += KG.glitterPattern(uid + g.replace(':', '-'), g);
    });
    return '<svg viewBox="0 0 400 300" class="' + cls + '"><defs>' + defs + '</defs>' + body + '</svg>';
  }

  KG.data.pictures = PICTURES;

  KG.register({
    id: 'colouring',
    icon: '🖍️',
    badge: '🐟 🏠',
    color: '#ffd54f',
    start: function (s) {
      var promptBox = s.root.querySelector('.prompt');
      var promptKids = [];
      for (var i = 0; i < promptBox.childNodes.length; i++) promptKids.push(promptBox.childNodes[i]);
      var all = loadAll();
      var view = null; /* input handlers of the colouring view (null in the picker) */

      /* ---------------- picture picker ---------------- */
      function showPicker() {
        view = null;
        promptBox.innerHTML = '';
        promptBox.className = 'prompt';
        promptKids.forEach(function (k) { promptBox.appendChild(k); });
        s.clear();
        s.prompt(KG.t('colourPick'));

        var grid = KG.el('div', 'pic-grid');
        PICTURES.forEach(function (pic) {
          var card = KG.el('div', 'pic-card');
          card.innerHTML = svgMarkup(pic, stateFor(all, pic), 'pic-thumb', 'th-' + pic.id + '-', false);
          KG.tap(card, function () { KG.sfx.tap(); showColouring(pic); });
          grid.appendChild(card);
        });
        s.stage.appendChild(grid);
      }

      /* ---------------- colouring ---------------- */
      function showColouring(pic) {
        var st = stateFor(all, pic);
        var history = [];   /* {fill: i, prev} | {stroke, el} | {reset: oldState} */
        var colour = KG.pick(COLOURS.slice(0, 10));
        var mode = 'fill';
        var size = 1;
        var celebrated = isDone();

        KG.say(KG.cap(KG.L(pic)) + '!');
        s.clear();

        /* top bar: back, undo, reset (work is saved automatically) */
        promptBox.innerHTML = '';
        promptBox.className = 'prompt draw-actions';
        function action(icon, fn) {
          var b = KG.el('button', 'round-btn', icon);
          KG.tap(b, fn);
          promptBox.appendChild(b);
          return b;
        }
        action('📚', function () { KG.sfx.tap(); showPicker(); });
        var undoBtn = action('↩️', function () {
          var h = history.pop();
          if (!h) return;
          KG.sfx.flip();
          if (h.reset) {
            st = h.reset;
            renderPicture();
          } else if (h.stroke) {
            st.strokes.splice(st.strokes.lastIndexOf(h.stroke), 1);
            if (h.el.parentNode) h.el.parentNode.removeChild(h.el);
          } else {
            st.fills[h.fill] = h.prev;
            paintFills();
          }
          changed();
        });
        var armed = false;
        var resetBtn = action('🗑️', function () {
          if (!armed) {
            armed = true;
            resetBtn.classList.add('armed');
            KG.sfx.bad();
            KG.later(function () { armed = false; resetBtn.classList.remove('armed'); }, 2500);
            return;
          }
          armed = false;
          resetBtn.classList.remove('armed');
          history.push({ reset: { fills: st.fills.slice(), strokes: st.strokes.slice() } });
          for (var j = 0; j < st.fills.length; j++) st.fills[j] = WHITE;
          st.strokes = [];
          renderPicture();
          KG.sfx.flip();
          celebrated = false;
          changed();
        });

        /* layout: tools | picture | colours */
        var layout = KG.el('div', 'colour-layout');
        var tools = KG.el('div', 'colour-tools');
        var picBox = KG.el('div', 'colour-pic');
        var palette = KG.el('div', 'draw-palette colour-palette');
        layout.appendChild(tools);
        layout.appendChild(picBox);
        layout.appendChild(palette);
        s.stage.appendChild(layout);

        var fillBtn = KG.el('div', 'tool-btn');
        fillBtn.innerHTML = BUCKET_ICON;
        var brushBtn = KG.el('div', 'tool-btn', '🖌️');
        KG.tap(fillBtn, function () { KG.sfx.tap(); mode = 'fill'; refreshTools(); });
        KG.tap(brushBtn, function () { KG.sfx.tap(); mode = 'brush'; refreshTools(); });
        tools.appendChild(fillBtn);
        tools.appendChild(brushBtn);
        var sizeBox = KG.el('div', 'colour-sizes');
        var sizeBtns = BRUSH_SIZES.map(function (w, k) {
          var b = KG.el('div', 'size-btn');
          b.dot = KG.el('span', 'size-dot size-' + k);
          b.appendChild(b.dot);
          KG.tap(b, function () { KG.sfx.tap(); size = k; mode = 'brush'; refreshTools(); });
          sizeBox.appendChild(b);
          return b;
        });
        tools.appendChild(sizeBox);

        function refreshTools() {
          fillBtn.classList.toggle('selected', mode === 'fill');
          brushBtn.classList.toggle('selected', mode === 'brush');
          sizeBox.classList.toggle('dim', mode !== 'brush');
          var dot = colour === WHITE ? '#e0e0e0' : KG.colourBase(colour);
          sizeBtns.forEach(function (b, k) {
            b.classList.toggle('selected', mode === 'brush' && k === size);
            b.dot.style.backgroundColor = dot;
          });
        }

        function renderPalette() {
          palette.innerHTML = '';
          COLOURS.forEach(function (c) {
            var b = KG.el('div', 'swatch' + (c === colour ? ' selected' : ''));
            KG.paintSwatch(b, c);
            KG.tap(b, function () { KG.sfx.tap(); colour = c; renderPalette(); refreshTools(); });
            palette.appendChild(b);
          });
        }

        /* ---- picture ---- */
        var svg, paths, groups;
        function renderPicture() {
          picBox.innerHTML = svgMarkup(pic, st, 'colour-svg', 'cp-', true);
          svg = picBox.firstChild;
          paths = svg.querySelectorAll('path[data-i]');
          groups = {};
          var gs = svg.querySelectorAll('g[data-g]');
          for (var j = 0; j < gs.length; j++) groups[gs[j].getAttribute('data-g')] = gs[j];
          svg.addEventListener('touchstart', onTouchStart, false);
          svg.addEventListener('touchmove', onTouchMove, false);
          svg.addEventListener('touchend', onTouchEnd, false);
          svg.addEventListener('touchcancel', onTouchEnd, false);
          svg.addEventListener('mousedown', onMouseDown, false);
        }

        function paintFills() {
          for (var j = 0; j < paths.length; j++) {
            paths[j].setAttribute('fill', paint(st.fills[+paths[j].getAttribute('data-i')], 'cp-'));
          }
        }

        function isDone() {
          /* every area except the background has a colour (filled or brushed) */
          var brushed = {};
          st.strokes.forEach(function (x) { brushed[x.i] = true; });
          for (var j = 1; j < pic.regions.length; j++) {
            if (typeof pic.regions[j] === 'string' && st.fills[j] === WHITE && !brushed[j]) return false;
          }
          return true;
        }

        function changed() {
          undoBtn.classList.toggle('disabled', !history.length);
          all[pic.id] = { fills: st.fills, strokes: st.strokes };
          saveAll(all);
          if (!celebrated && isDone()) {
            celebrated = true;
            KG.later(function () { KG.win(KG.t('colourDone'), { big: true }); }, 300);
          }
        }

        /* ---- input: tap to fill, or paint with the brush ---- */
        function toPicture(x, y) {
          var m = svg.getScreenCTM();
          if (!m) return null;
          var pt = svg.createSVGPoint();
          pt.x = x; pt.y = y;
          var q = pt.matrixTransform(m.inverse());
          return { x: Math.round(q.x), y: Math.round(q.y) };
        }

        var active = null;   /* brush stroke in progress */
        var pendingFill = -1;

        function down(target, x, y) {
          var idx = target && target.getAttribute ? target.getAttribute('data-i') : null;
          if (idx === null) return;
          idx = +idx;
          if (mode === 'fill') { pendingFill = idx; return; }
          var p = toPicture(x, y);
          if (!p || !groups[idx]) return;
          var stroke = { i: idx, c: colour, w: BRUSH_SIZES[size], p: [p.x, p.y] };
          var el = document.createElementNS(SVGNS, 'path');
          el.setAttribute('fill', 'none');
          el.setAttribute('stroke', paint(colour, 'cp-'));
          el.setAttribute('stroke-width', stroke.w);
          el.setAttribute('stroke-linecap', 'round');
          el.setAttribute('stroke-linejoin', 'round');
          el.setAttribute('d', strokeD(stroke));
          groups[idx].appendChild(el);
          active = { stroke: stroke, el: el };
        }

        function move(x, y) {
          if (!active) return;
          var p = toPicture(x, y);
          if (!p) return;
          var a = active.stroke.p, n = a.length;
          var dx = p.x - a[n - 2], dy = p.y - a[n - 1];
          if (dx * dx + dy * dy < 4) return;
          a.push(p.x, p.y);
          active.el.setAttribute('d', strokeD(active.stroke));
        }

        function up() {
          if (active) {
            st.strokes.push(active.stroke);
            history.push({ stroke: active.stroke, el: active.el });
            active = null;
            changed();
          } else if (pendingFill >= 0) {
            var idx = pendingFill;
            if (st.fills[idx] !== colour) {
              history.push({ fill: idx, prev: st.fills[idx] });
              st.fills[idx] = colour;
              KG.sfx.tap();
              paintFills();
              changed();
            }
          }
          pendingFill = -1;
        }

        var touchId = null;
        function findTouch(e) {
          for (var j = 0; j < e.changedTouches.length; j++) {
            if (e.changedTouches[j].identifier === touchId) return e.changedTouches[j];
          }
          return null;
        }
        function onTouchStart(e) {
          if (e.cancelable) e.preventDefault();
          if (touchId !== null) return; /* one finger at a time */
          var t = e.changedTouches[0];
          touchId = t.identifier;
          down(e.target, t.clientX, t.clientY);
        }
        function onTouchMove(e) {
          var t = findTouch(e);
          if (t) move(t.clientX, t.clientY);
        }
        function onTouchEnd(e) {
          if (findTouch(e)) { touchId = null; up(); }
        }
        var mouseDown = false;
        function onMouseDown(e) { mouseDown = true; down(e.target, e.clientX, e.clientY); }
        view = {
          mousemove: function (e) { if (mouseDown) move(e.clientX, e.clientY); },
          mouseup: function () { if (mouseDown) { mouseDown = false; up(); } }
        };

        renderPicture();
        renderPalette();
        refreshTools();
        changed();
      }

      function docMove(e) { if (view) view.mousemove(e); }
      function docUp(e) { if (view) view.mouseup(e); }
      document.addEventListener('mousemove', docMove, false);
      document.addEventListener('mouseup', docUp, false);

      showPicker();

      return {
        destroy: function () {
          view = null;
          document.removeEventListener('mousemove', docMove, false);
          document.removeEventListener('mouseup', docUp, false);
        }
      };
    }
  });
})();
