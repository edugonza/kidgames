/* Letter tracing: follow each stroke of a big letter with a finger, in the
   right order and direction. A green dot marks where to start and a moving
   star shows which way to go; the colour only fills in while the finger follows the stroke.
   Going off track never fails, it just pauses until the finger comes back. */
(function () {
  'use strict';

  /* Letters are drawn in a 100 x 100 box: top line y=10, middle y=50, base y=90.
     Each letter = list of strokes; each stroke = list of segments.
     L = straight line; A = elliptical arc (angles in degrees, 0 = right,
     90 = down; the arc runs from a0 to a1, so the sign sets the direction). */
  function L(x1, y1, x2, y2) { return { t: 'L', a: [x1, y1, x2, y2] }; }
  function A(cx, cy, rx, ry, a0, a1) { return { t: 'A', a: [cx, cy, rx, ry, a0, a1] }; }

  var P_BOWL = [L(25, 10, 52, 10), A(52, 30, 20, 20, -90, 90), L(52, 50, 25, 50)];
  var O_RING = [A(50, 50, 30, 40, -90, -450)];

  var LETTERS = {
    A: [[L(50, 10, 20, 90)], [L(50, 10, 80, 90)], [L(32, 62, 68, 62)]],
    B: [[L(25, 10, 25, 90)], [L(25, 10, 55, 10), A(55, 30, 20, 20, -90, 90), L(55, 50, 25, 50)],
      [L(25, 50, 60, 50), A(60, 70, 20, 20, -90, 90), L(60, 90, 25, 90)]],
    C: [[A(55, 50, 32, 40, -40, -320)]],
    D: [[L(25, 10, 25, 90)], [L(25, 10, 45, 10), A(45, 50, 32, 40, -90, 90), L(45, 90, 25, 90)]],
    E: [[L(25, 10, 25, 90)], [L(25, 10, 72, 10)], [L(25, 50, 65, 50)], [L(25, 90, 72, 90)]],
    F: [[L(25, 10, 25, 90)], [L(25, 10, 72, 10)], [L(25, 50, 65, 50)]],
    G: [[A(55, 50, 32, 40, -45, -360), L(87, 50, 60, 50)]],
    H: [[L(25, 10, 25, 90)], [L(75, 10, 75, 90)], [L(25, 50, 75, 50)]],
    I: [[L(50, 10, 50, 90)], [L(30, 10, 70, 10)], [L(30, 90, 70, 90)]],
    J: [[L(65, 10, 65, 65), A(45, 65, 20, 25, 0, 180)]],
    K: [[L(25, 10, 25, 90)], [L(72, 10, 25, 55)], [L(38, 45, 75, 90)]],
    L: [[L(25, 10, 25, 90), L(25, 90, 72, 90)]],
    M: [[L(20, 90, 20, 10), L(20, 10, 50, 60), L(50, 60, 80, 10), L(80, 10, 80, 90)]],
    N: [[L(25, 90, 25, 10), L(25, 10, 75, 90), L(75, 90, 75, 10)]],
    O: [O_RING],
    P: [[L(25, 10, 25, 90)], P_BOWL],
    Q: [O_RING, [L(58, 68, 82, 94)]],
    R: [[L(25, 10, 25, 90)], P_BOWL, [L(45, 50, 75, 90)]],
    S: [[A(50, 30, 25, 20, -20, -270), A(50, 70, 25, 20, -90, 160)]],
    T: [[L(20, 10, 80, 10)], [L(50, 10, 50, 90)]],
    U: [[L(25, 10, 25, 60), A(50, 60, 25, 30, 180, 0), L(75, 60, 75, 10)]],
    V: [[L(20, 10, 50, 90), L(50, 90, 80, 10)]],
    W: [[L(15, 10, 32, 90), L(32, 90, 50, 35), L(50, 35, 68, 90), L(68, 90, 85, 10)]],
    X: [[L(25, 10, 75, 90)], [L(75, 10, 25, 90)]],
    Y: [[L(25, 10, 50, 50)], [L(75, 10, 50, 50), L(50, 50, 50, 90)]],
    Z: [[L(25, 10, 75, 10), L(75, 10, 25, 90), L(25, 90, 75, 90)]]
  };
  var ORDER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  var INKS = ['#e53935', '#fb8c00', '#43a047', '#1e88e5', '#8e24aa', '#ec407a', '#00897b'];

  var TOL = 12;   /* how close (in letter units) the finger must stay */
  var LOOK = 15;  /* how far ahead along the stroke one move can advance */
  var SVGNS = 'http://www.w3.org/2000/svg';
  /* copy mode: how good a freehand letter must be (0..1). Checked after every
     stroke; tapping ✅ is a bit more lenient. */
  var AUTO_COV = 0.8, AUTO_PREC = 0.75, AUTO_STROKE = 0.85;
  /* wait this long after the finger lifts before judging, so there is time
     for the last stroke (longer while there are fewer strokes than the model) */
  var PAUSE_DONE = 1200, PAUSE_MORE = 2500;

  /* Turn a stroke's segments into points ~2 units apart. */
  function sample(segs) {
    var pts = [];
    segs.forEach(function (s) {
      var p = [], a = s.a, n, i;
      if (s.t === 'L') {
        n = Math.max(1, Math.ceil(Math.sqrt((a[2] - a[0]) * (a[2] - a[0]) + (a[3] - a[1]) * (a[3] - a[1])) / 2));
        for (i = 0; i <= n; i++) p.push([a[0] + (a[2] - a[0]) * i / n, a[1] + (a[3] - a[1]) * i / n]);
      } else {
        var r0 = a[4] * Math.PI / 180, r1 = a[5] * Math.PI / 180;
        n = Math.max(2, Math.ceil(Math.abs(r1 - r0) * (a[2] + a[3]) / 2 / 2));
        for (i = 0; i <= n; i++) {
          var ang = r0 + (r1 - r0) * i / n;
          p.push([a[0] + a[2] * Math.cos(ang), a[1] + a[3] * Math.sin(ang)]);
        }
      }
      if (pts.length) p.shift(); /* joint point already added */
      pts = pts.concat(p);
    });
    return pts;
  }

  function polyD(pts, upto) {
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    if (upto < 1) return d + ' L' + (pts[0][0] + 0.01).toFixed(2) + ' ' + pts[0][1].toFixed(1);
    for (var i = 1; i <= upto; i++) d += ' L' + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1);
    return d;
  }

  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function dist(p, q) { var dx = p.x - q[0], dy = p.y - q[1]; return Math.sqrt(dx * dx + dy * dy); }

  function bbox(pts) {
    var b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    pts.forEach(function (p) {
      if (p[0] < b.x0) b.x0 = p[0];
      if (p[0] > b.x1) b.x1 = p[0];
      if (p[1] < b.y0) b.y0 = p[1];
      if (p[1] > b.y1) b.y1 = p[1];
    });
    b.w = b.x1 - b.x0; b.h = b.y1 - b.y0;
    b.cx = (b.x0 + b.x1) / 2; b.cy = (b.y0 + b.y1) / 2;
    return b;
  }

  function nearest(p, list) {
    var best = 1e9;
    for (var i = 0; i < list.length; i++) {
      var dx = p[0] - list[i][0], dy = p[1] - list[i][1], d = dx * dx + dy * dy;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  /* Score one placement of the drawing on the model.
     cov    = how much of the model letter is covered
     stroke = coverage of the least covered stroke (a short Q tail counts
              as much as the big ring)
     gaps = sections of the model with no drawing near them (a missing bar,
            a C drawn for an O...)
     prec = how much of the drawing lies on the model letter */
  function score(modelStrokes, model, mapped) {
    var T = 9, on = 0, i, hits = 0, gaps = 0, worst = 1;
    modelStrokes.forEach(function (st) {
      var run = 0; /* uncovered stretch so far (in ~2-unit samples) */
      var mine = 0;
      for (var k = 0; k < st.length; k++) {
        if (nearest(st[k], mapped) < T) { mine++; run = 0; } else if (++run === GAP_RUN) gaps++;
      }
      hits += mine;
      worst = Math.min(worst, mine / st.length);
    });
    for (i = 0; i < mapped.length; i++) if (nearest(mapped[i], model) < T) on++;
    return { cov: hits / model.length, stroke: worst, gaps: gaps, prec: on / mapped.length };
  }

  function better(a, b) {
    if (!b) return true;
    if (a.gaps !== b.gaps) return a.gaps < b.gaps;
    return a.cov + a.stroke + a.prec > b.cov + b.stroke + b.prec;
  }

  var TILTS = [-24, -16, -8, 0, 8, 16, 24];  /* degrees */
  var GAP_RUN = 5;                           /* uncovered samples (x2 units) that count as a gap */
  var STRETCH = [0.9, 1, 1.1];               /* extra x / y scale to try */

  /* Compare a freehand drawing with the model letter.
     Size, position, a bit of tilt and a somewhat narrower/wider letter don't
     matter: the drawing is straightened, moved and scaled onto the model in
     several ways and the best fit is kept. Only the shape counts.
     Returns null if there's too little to judge, else {cov, gaps, prec, small}. */
  function compare(modelStrokes, drawn) {
    var model = [], pts = [];
    modelStrokes.forEach(function (st) { model = model.concat(st); });
    drawn.forEach(function (st) { pts = pts.concat(st); });
    if (pts.length < 4) return null;
    /* fewer points = faster on old iPads; ~120 is plenty */
    var step = Math.ceil(pts.length / 120);
    pts = pts.filter(function (p, i) { return i % step === 0; });

    var raw = bbox(pts);
    var mb = bbox(model);
    var best = null;
    TILTS.forEach(function (deg) {
      var a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      var rot = pts.map(function (p) {
        var x = p[0] - raw.cx, y = p[1] - raw.cy;
        return [x * ca - y * sa, x * sa + y * ca];
      });
      var db = bbox(rot);
      var sy = mb.h / Math.max(db.h, 1);
      var sx = mb.w / Math.max(db.w, 1);
      /* thin letters (I, L...) or thin drawings: keep proportions sane */
      if (mb.w < 20 || db.w < 10) sx = sy;
      if (mb.h < 20 || db.h < 10) sy = sx;
      sx = Math.max(sy * 0.4, Math.min(sy * 2.5, sx));
      STRETCH.forEach(function (fx) {
        STRETCH.forEach(function (fy) {
          var mapped = rot.map(function (p) {
            return [mb.cx + (p[0] - db.cx) * sx * fx, mb.cy + (p[1] - db.cy) * sy * fy];
          });
          var r = score(modelStrokes, model, mapped);
          if (better(r, best)) best = r;
        });
      });
    });
    best.small = Math.max(raw.h, raw.w) < 18;
    return best;
  }

  KG.register({
    id: 'trace',
    icon: '✍️',
    badge: '✏️ A',
    color: '#90caf9',
    start: function (s) {
      var idx = KG.settings.traceIdx || 0;
      var mode = KG.settings.traceMode === 'copy' ? 'copy' : 'trace';
      var letter, strokes, ink;
      var input = null;  /* {down, move, up} of the current mode */
      var gen = 0;       /* bumps on every new letter; stops old animations */

      var box = KG.el('div', 'trace-box');
      s.stage.appendChild(box);

      /* bottom bar: previous letter, trace mode, copy mode, next letter */
      function navBtn(icon, fn) {
        var b = KG.el('button', 'round-btn trace-nav', icon);
        KG.tap(b, function () { KG.sfx.tap(); fn(); });
        s.answers.appendChild(b);
        return b;
      }
      navBtn('◀️', function () { go(-1); });
      var traceBtn = navBtn('👆', function () { setMode('trace'); });
      var copyBtn = navBtn('✏️', function () { setMode('copy'); });
      navBtn('▶️', function () { go(1); });

      function setMode(m) {
        mode = m;
        KG.settings.traceMode = m;
        KG.save();
        startLetter();
      }

      function go(step) {
        idx = (idx + step + ORDER.length) % ORDER.length;
        KG.settings.traceIdx = idx;
        KG.save();
        startLetter();
      }

      function startLetter() {
        gen++;
        letter = ORDER[idx];
        strokes = LETTERS[letter].map(sample);
        ink = INKS[idx % INKS.length];
        traceBtn.classList.toggle('selected', mode === 'trace');
        copyBtn.classList.toggle('selected', mode === 'copy');
        box.innerHTML = '';
        box.className = 'trace-box mode-' + mode;
        if (mode === 'trace') startTrace(); else startCopy();
      }

      function letterDone(delay) {
        var words = KG.letterWords && (KG.letterWords[KG.settings.lang] || KG.letterWords.en);
        var w = words && words[letter];
        if (w) {
          KG.win(KG.t('letterWin', { x: letter, w: w[1] }) + ' ' + KG.t('praise'));
          KG.bigPop(w[0], 2400);
        } else {
          KG.win(letter + '! ' + KG.t('praise'));
        }
        KG.later(function () { go(1); }, delay || 3600);
      }

      /* A letter-sized SVG with handwriting guide lines. */
      function letterSvg(parent, cls) {
        var svg = svgEl('svg', { viewBox: '0 0 100 100', 'class': cls }, parent);
        svgEl('rect', { x: 1, y: 1, width: 98, height: 98, rx: 8, fill: '#fff' }, svg);
        svgEl('line', { x1: 4, y1: 10, x2: 96, y2: 10, stroke: '#bbdefb', 'stroke-width': 0.8 }, svg);
        svgEl('line', { x1: 4, y1: 50, x2: 96, y2: 50, stroke: '#bbdefb', 'stroke-width': 0.8, 'stroke-dasharray': '3 3' }, svg);
        svgEl('line', { x1: 4, y1: 90, x2: 96, y2: 90, stroke: '#90caf9', 'stroke-width': 1.2 }, svg);
        return svg;
      }

      var ROAD = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
      function merge(a, b) {
        var o = {}, k;
        for (k in a) if (a.hasOwnProperty(k)) o[k] = a[k];
        for (k in b) if (b.hasOwnProperty(k)) o[k] = b[k];
        return o;
      }

      function toLetter(svg, x, y) {
        var m = svg.getScreenCTM();
        if (!m) return null;
        var pt = svg.createSVGPoint();
        pt.x = x; pt.y = y;
        var q = pt.matrixTransform(m.inverse());
        return { x: q.x, y: q.y };
      }

      /* ================= TRACE MODE ================= */
      function startTrace() {
        var current = 0, progress = 0, tracking = false, done = false;
        var myGen = gen;

        var svg = letterSvg(box, 'trace-svg');
        strokes.forEach(function (pts) {
          svgEl('path', merge(ROAD, { d: polyD(pts, pts.length - 1), stroke: '#e3e9ef', 'stroke-width': 15 }), svg);
        });
        strokes.forEach(function (pts) {
          svgEl('path', merge(ROAD, { d: polyD(pts, pts.length - 1), stroke: '#fff', 'stroke-width': 1.2, 'stroke-dasharray': '2 3' }), svg);
        });
        var inkPaths = strokes.map(function () {
          return svgEl('path', merge(ROAD, { d: '', stroke: ink, 'stroke-width': 11 }), svg);
        });
        var demo = svgEl('circle', { r: 3.5, fill: '#ffd54f', stroke: '#f9a825', 'stroke-width': 1, opacity: 0 }, svg);
        var dot = svgEl('circle', { r: 5.5, fill: '#43a047', stroke: '#fff', 'stroke-width': 1.6 }, svg);
        svgEl('animate', { attributeName: 'r', values: '5.5;7;5.5', dur: '1s', repeatCount: 'indefinite' }, dot);
        listen(svg);

        s.prompt(KG.t('tracePrompt', { x: letter }));

        function placeDot() {
          var p = strokes[current][progress];
          dot.setAttribute('cx', p[0]);
          dot.setAttribute('cy', p[1]);
        }

        /* A little star runs along the stroke to show the way, until tracing starts. */
        var demoGen = 0;
        function startDemo() {
          var g = ++demoGen;
          var i = progress;
          function tick() {
            if (g !== demoGen || myGen !== gen) return;
            if (tracking || done) { demo.setAttribute('opacity', 0); return; }
            var pts = strokes[current];
            i += 2;
            if (i >= pts.length) {
              demo.setAttribute('opacity', 0);
              i = progress;
              KG.later(tick, 900);
              return;
            }
            demo.setAttribute('cx', pts[i][0]);
            demo.setAttribute('cy', pts[i][1]);
            demo.setAttribute('opacity', 1);
            KG.later(tick, 30);
          }
          KG.later(tick, 400);
        }

        function showStroke() { placeDot(); startDemo(); }

        function advance(p) {
          var pts = strokes[current];
          var best = progress;
          var end = Math.min(pts.length - 1, progress + LOOK);
          for (var j = progress + 1; j <= end; j++) {
            if (dist(p, pts[j]) < TOL) best = j;
          }
          if (best > progress) {
            progress = best;
            inkPaths[current].setAttribute('d', polyD(pts, progress));
            placeDot();
          } else if (progress === 0) {
            inkPaths[current].setAttribute('d', polyD(pts, 0));
          }
          if (progress >= pts.length - 2) strokeDone();
        }

        function strokeDone() {
          var pts = strokes[current];
          inkPaths[current].setAttribute('d', polyD(pts, pts.length - 1));
          tracking = false;
          current++;
          progress = 0;
          if (current >= strokes.length) {
            done = true;
            demoGen++;
            dot.setAttribute('opacity', 0);
            letterDone();
            return;
          }
          KG.sfx.match();
          showStroke();
        }

        input = {
          down: function (x, y) {
            if (done) return;
            var p = toLetter(svg, x, y);
            if (!p) return;
            if (dist(p, strokes[current][progress]) <= TOL * 1.4) {
              tracking = true;
              demo.setAttribute('opacity', 0);
              advance(p);
            } else {
              startDemo(); /* show again where to start */
            }
          },
          move: function (x, y) {
            if (!tracking) return;
            var p = toLetter(svg, x, y);
            if (!p) return;
            advance(p);
            if (tracking && dist(p, strokes[current][progress]) > TOL * 2.2) {
              tracking = false; /* wandered off: wait until the finger comes back to the dot */
              startDemo();
            }
          },
          up: function () {
            if (tracking) {
              tracking = false;
              if (!done) startDemo();
            }
          }
        };

        showStroke();
      }

      /* ================= COPY MODE ================= */
      function startCopy() {
        var myGen = gen;
        var drawn = [];      /* the child's strokes: arrays of [x, y] */
        var drawing = null;  /* stroke in progress {pts, el} */
        var waitGen = 0;     /* pending automatic check */
        var done = false;

        /* model letter, which writes itself stroke by stroke */
        var modelWrap = KG.el('div', 'copy-model');
        box.appendChild(modelWrap);
        var model = letterSvg(modelWrap, 'copy-model-svg');
        strokes.forEach(function (pts) {
          svgEl('path', merge(ROAD, { d: polyD(pts, pts.length - 1), stroke: '#eceff1', 'stroke-width': 11 }), model);
        });
        var modelInk = strokes.map(function () {
          return svgEl('path', merge(ROAD, { d: '', stroke: ink, 'stroke-width': 9 }), model);
        });
        var pen = svgEl('circle', { r: 3, fill: '#ffd54f', stroke: '#f9a825', 'stroke-width': 1, opacity: 0 }, model);
        KG.tap(modelWrap, function () { if (!done) animateModel(); });

        var animGen = 0;
        function animateModel() {
          var g = ++animGen;
          var k = 0, i = 0;
          modelInk.forEach(function (p) { p.setAttribute('d', ''); });
          function tick() {
            if (g !== animGen || myGen !== gen) return;
            var pts = strokes[k];
            i = Math.min(i + 2, pts.length - 1);
            modelInk[k].setAttribute('d', polyD(pts, i));
            pen.setAttribute('cx', pts[i][0]);
            pen.setAttribute('cy', pts[i][1]);
            pen.setAttribute('opacity', 1);
            if (i >= pts.length - 1) {
              k++; i = 0;
              if (k >= strokes.length) { pen.setAttribute('opacity', 0); return; }
              KG.later(tick, 350); /* little pause between strokes */
              return;
            }
            KG.later(tick, 30);
          }
          KG.later(tick, 300);
        }

        /* the writing pad */
        var padWrap = KG.el('div', 'copy-pad');
        box.appendChild(padWrap);
        var pad = letterSvg(padWrap, 'copy-pad-svg');
        var ghost = svgEl('g', { opacity: 0 }, pad);
        strokes.forEach(function (pts) {
          svgEl('path', merge(ROAD, { d: polyD(pts, pts.length - 1), stroke: '#90caf9', 'stroke-width': 9, 'stroke-dasharray': '1 5' }), ghost);
        });
        var inkLayer = svgEl('g', {}, pad);
        listen(pad);

        var tools = KG.el('div', 'copy-tools');
        var clearBtn = KG.el('button', 'round-btn', '🗑️');
        var checkBtn = KG.el('button', 'round-btn check-btn', '✅');
        KG.tap(clearBtn, function () { KG.sfx.flip(); clearPad(); });
        KG.tap(checkBtn, function () { check(true); });
        tools.appendChild(clearBtn);
        tools.appendChild(checkBtn);
        padWrap.appendChild(tools);

        s.prompt(KG.t('copyPrompt', { x: letter }));
        animateModel();

        function clearPad() {
          drawn = [];
          while (inkLayer.firstChild) inkLayer.removeChild(inkLayer.firstChild);
        }

        function showHint() {
          ghost.setAttribute('opacity', 1);
          KG.later(function () { ghost.setAttribute('opacity', 0); }, 2500);
        }

        /* Checked automatically after a short pause (strict), or with ✅ (a bit more lenient). */
        function check(asked) {
          if (done) return;
          waitGen++;
          var r = compare(strokes, drawn);
          var good = r && !r.small && !r.gaps && (asked ?
            r.cov >= AUTO_COV - 0.15 && r.prec >= AUTO_PREC - 0.1 && r.stroke >= AUTO_STROKE - 0.05 :
            r.cov >= AUTO_COV && r.prec >= AUTO_PREC && r.stroke >= AUTO_STROKE);
          if (good) {
            done = true;
            animGen++;
            letterDone(4000);
            return;
          }
          if (!asked) return; /* keep drawing */
          KG.sfx.bad();
          if (!r) { KG.say(KG.t('copyPrompt', { x: letter })); animateModel(); return; }
          if (r.small) { KG.say(KG.t('copyBigger')); return; }
          KG.say(KG.t('tryAgain'));
          showHint();
          animateModel();
        }

        input = {
          down: function (x, y) {
            if (done) return;
            waitGen++; /* still writing: cancel a pending automatic check */
            var p = toLetter(pad, x, y);
            if (!p) return;
            var el = svgEl('path', merge(ROAD, { d: '', stroke: ink, 'stroke-width': 7 }), inkLayer);
            drawing = { pts: [[p.x, p.y]], el: el };
            el.setAttribute('d', polyD(drawing.pts, 0));
          },
          move: function (x, y) {
            if (!drawing) return;
            var p = toLetter(pad, x, y);
            if (!p) return;
            var last = drawing.pts[drawing.pts.length - 1];
            var dx = p.x - last[0], dy = p.y - last[1];
            if (dx * dx + dy * dy < 2) return;
            drawing.pts.push([p.x, p.y]);
            drawing.el.setAttribute('d', polyD(drawing.pts, drawing.pts.length - 1));
          },
          up: function () {
            if (!drawing) return;
            drawn.push(drawing.pts);
            drawing = null;
            var g = ++waitGen;
            KG.later(function () { if (g === waitGen) check(false); },
              drawn.length >= strokes.length ? PAUSE_DONE : PAUSE_MORE);
          }
        };
      }

      /* ---------------- shared touch / mouse input ---------------- */
      var touchId = null;
      function findTouch(e) {
        for (var j = 0; j < e.changedTouches.length; j++) {
          if (e.changedTouches[j].identifier === touchId) return e.changedTouches[j];
        }
        return null;
      }
      function listen(el) {
        touchId = null;
        el.addEventListener('touchstart', function (e) {
          if (e.cancelable) e.preventDefault();
          if (touchId !== null) return;
          var t = e.changedTouches[0];
          touchId = t.identifier;
          if (input) input.down(t.clientX, t.clientY);
        }, false);
        el.addEventListener('touchmove', function (e) {
          var t = findTouch(e);
          if (t && input) input.move(t.clientX, t.clientY);
        }, false);
        function end(e) {
          if (findTouch(e)) { touchId = null; if (input) input.up(); }
        }
        el.addEventListener('touchend', end, false);
        el.addEventListener('touchcancel', end, false);
        el.addEventListener('mousedown', function (e) {
          mouseDown = true;
          if (input) input.down(e.clientX, e.clientY);
        }, false);
      }
      var mouseDown = false;
      function onMouseMove(e) { if (mouseDown && input) input.move(e.clientX, e.clientY); }
      function onMouseUp() { if (mouseDown) { mouseDown = false; if (input) input.up(); } }
      document.addEventListener('mousemove', onMouseMove, false);
      document.addEventListener('mouseup', onMouseUp, false);

      startLetter();

      return {
        destroy: function () {
          gen++;
          input = null;
          document.removeEventListener('mousemove', onMouseMove, false);
          document.removeEventListener('mouseup', onMouseUp, false);
        }
      };
    }
  });
})();
