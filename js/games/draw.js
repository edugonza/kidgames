/* Drawing board: pens, crayon, spray, rainbow brush, stamps, eraser,
   colors, sizes, undo, clear, save to an in-app gallery, share/export.

   Every stroke is stored as data (not pixels) so "undo" just replays the
   remaining strokes. Random-looking pens (crayon, spray) use a seeded random
   generator so a replay looks exactly the same. */
(function () {
  'use strict';

  var COLORS = ['#212121', '#ffffff', '#e53935', '#fb8c00', '#fdd835', '#43a047',
    '#4fc3f7', '#1e88e5', '#8e24aa', '#f48fb1', '#6d4c41', '#9e9e9e'];
  COLORS = COLORS.concat(KG.GLITTER_KEYS);
  var STAMPS = ['⭐', '❤️', '🌸', '🐶', '🐱', '🐟', '🍎', '🎈', '☀️', '🌈', '🚗', '👑'];
  var SIZES = [5, 12, 24];

  var ERASER_ICON = '<svg viewBox="0 0 100 100" class="tool-svg"><g transform="rotate(-35 50 50)">' +
    '<rect x="18" y="32" width="64" height="36" rx="8" fill="#f48fb1" stroke="#ad1457" stroke-width="4"/>' +
    '<rect x="18" y="32" width="22" height="36" rx="6" fill="#fff" stroke="#ad1457" stroke-width="4"/></g></svg>';

  var TOOLS = [
    { id: 'pencil', icon: '✏️' },
    { id: 'marker', icon: '🖌️' },
    { id: 'crayon', icon: '🖍️' },
    { id: 'spray', icon: '💨' },
    { id: 'rainbow', icon: '🌈' },
    { id: 'stamp', icon: null },     /* shows the current stamp */
    { id: 'eraser', html: ERASER_ICON }
  ];

  var CUR_KEY = 'kidgames-draw-current';
  var GAL_KEY = 'kidgames-draw-gallery';
  var MAX_GALLERY = 12;

  /* ---------- storage (localStorage; may be full or unavailable) ---------- */
  function load(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }
  function store(key, val) { try { window.localStorage.setItem(key, val); return true; } catch (e) { return false; } }
  function forget(key) { try { window.localStorage.removeItem(key); } catch (e) { } }
  function readGallery() {
    try { return JSON.parse(load(GAL_KEY)) || []; } catch (e) { return []; }
  }
  /* Newest first. If storage is full, drop the oldest drawings until it fits. */
  function writeGallery(list) {
    for (;;) {
      if (store(GAL_KEY, JSON.stringify(list))) return true;
      if (list.length <= 1) return false;
      list.pop();
    }
  }

  /* Small seeded random generator (LCG): same seed -> same "random" dots. */
  function rng(seed) {
    return function () {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
  }

  function dataURLtoFile(url, name) {
    var parts = url.split(',');
    var mime = parts[0].match(/:(.*?);/)[1];
    var bin = atob(parts[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new File([arr], name, { type: mime });
  }

  KG.register({
    id: 'draw',
    icon: '🎨',
    badge: '✏️ 🖍️',
    color: '#f06292',
    start: function (s) {
      /* ---------------- layout ---------------- */
      var actions = s.root.querySelector('.prompt');
      actions.innerHTML = '';
      actions.className = 'prompt draw-actions';

      var layout = KG.el('div', 'draw-layout');
      var toolsCol = KG.el('div', 'draw-tools');
      var board = KG.el('div', 'board');
      var palette = KG.el('div', 'draw-palette');
      layout.appendChild(toolsCol);
      layout.appendChild(board);
      layout.appendChild(palette);
      s.stage.appendChild(layout);

      var canvas = document.createElement('canvas');
      board.appendChild(canvas);
      var ctx = canvas.getContext('2d');
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var S = 0; /* canvas is a square as big as the longest screen side,
                    so rotating the device never cuts the drawing off */

      var state = { tool: 'marker', lastPen: 'marker', color: COLORS[2], size: 1, stamp: STAMPS[0] };
      var ops = [];          /* strokes, images and "clear" markers */
      var stroke = null;     /* stroke in progress */
      var saveTimer = null;

      /* ---------------- canvas & rendering ---------------- */
      function sizeCanvas() {
        var need = Math.max(window.innerWidth, window.innerHeight);
        if (need <= S) return false;
        S = need;
        canvas.width = Math.round(S * dpr);
        canvas.height = Math.round(S * dpr);
        canvas.style.width = S + 'px';
        canvas.style.height = S + 'px';
        return true;
      }

      function resetCtx() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = 1;
      }

      function redraw() {
        resetCtx();
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, S, S);
        var from = 0;
        for (var i = ops.length - 1; i >= 0; i--) {
          if (ops[i].type === 'clear') { from = i + 1; break; }
        }
        for (var j = from; j < ops.length; j++) renderOp(ops[j]);
        resetCtx();
      }

      function renderOp(op) {
        if (op.type === 'image') {
          ctx.globalAlpha = 1;
          ctx.drawImage(op.img, 0, 0, op.w, op.h);
        } else if (op.type === 'stroke') {
          op.rand = rng(op.seed);
          op.dist = 0;
          op.sp = 0;
          for (var i = 0; i < op.pts.length; i += 2) renderPoint(op, i);
          glitterCatchUp(op, true);
        }
      }

      function line(x1, y1, x2, y2, width, color, alpha) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        /* a zero-length line draws nothing on some browsers: nudge it */
        ctx.lineTo(x2 + (x1 === x2 && y1 === y2 ? 0.01 : 0), y2);
        ctx.stroke();
      }

      function along(x1, y1, x2, y2, step, fn) {
        var d = Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1));
        var n = Math.max(1, Math.ceil(d / step));
        for (var j = 1; j <= n; j++) fn(x1 + (x2 - x1) * j / n, y1 + (y2 - y1) * j / n);
      }

      function scatter(op, cx, cy, count, radius, dot, alpha) {
        var r = op.rand;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = KG.colourBase(op.color);
        for (var k = 0; k < count; k++) {
          var a = r() * 6.2832;
          var rr = Math.sqrt(r()) * radius;
          ctx.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, dot, dot);
        }
      }

      /* Draw point i of a stroke (the segment from the previous point to it). */
      function renderPoint(op, i) {
        var x = op.pts[i], y = op.pts[i + 1];
        var px = i ? op.pts[i - 2] : x, py = i ? op.pts[i - 1] : y;
        var w = SIZES[op.size];
        switch (op.tool) {
          case 'stamp':
            if (i === 0) {
              ctx.globalAlpha = 1;
              ctx.font = (w * 3 + 26) + 'px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(op.stamp, x, y);
            }
            break;
          case 'pencil':
            line(px, py, x, y, Math.max(2, w * 0.4), KG.colourBase(op.color), 1);
            break;
          case 'marker':
            line(px, py, x, y, w * 1.3, KG.colourBase(op.color), 1);
            break;
          case 'eraser':
            line(px, py, x, y, w * 2.6, '#fff', 1);
            break;
          case 'rainbow':
            op.dist += Math.sqrt((x - px) * (x - px) + (y - py) * (y - py));
            line(px, py, x, y, w * 1.3, 'hsl(' + Math.round(op.dist * 1.5 % 360) + ',90%,55%)', 1);
            break;
          case 'crayon':
            along(px, py, x, y, 2, function (cx, cy) {
              scatter(op, cx, cy, Math.round(w * 0.9) + 3, w * 0.6, 1.6, 0.55);
            });
            break;
          case 'spray':
            along(px, py, x, y, Math.max(2, w * 0.6), function (cx, cy) {
              scatter(op, cx, cy, Math.round(w * 1.5) + 4, w * 1.8, 1.4, 0.8);
            });
            break;
        }
        glitterCatchUp(op, false);
      }

      /* ---------------- glitter ----------------
         Sparkles are added a little behind the fingertip: the pen's round end
         would otherwise paint over them as the line grows. */
      function glitterSpread(op) {
        var w = SIZES[op.size];
        switch (op.tool) {
          case 'pencil': return Math.max(1.2, w * 0.2);
          case 'marker': return w * 0.6;
          case 'crayon': return w * 0.6;
          case 'spray': return w * 1.8;
        }
        return 0;
      }

      function sparkle(op, x1, y1, x2, y2) {
        var g = KG.GLITTER[op.color], r = op.rand, spread = glitterSpread(op);
        var n = spread > 6 ? 2 : 1;
        along(x1, y1, x2, y2, 3, function (cx, cy) {
          for (var k = 0; k < n; k++) {
            if (r() > 0.6) continue;
            var a = r() * 6.2832, rr = Math.sqrt(r()) * spread;
            var sx = cx + Math.cos(a) * rr, sy = cy + Math.sin(a) * rr;
            var sz = 0.7 + r() * 1.5;
            ctx.globalAlpha = 1;
            ctx.fillStyle = r() < 0.5 ? '#fff' : g.light;
            ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
            if (r() < 0.06) { /* a little twinkle star */
              var L = 2.5 + r() * 2.5;
              ctx.strokeStyle = '#fff';
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(sx - L, sy); ctx.lineTo(sx + L, sy);
              ctx.moveTo(sx, sy - L); ctx.lineTo(sx, sy + L);
              ctx.stroke();
            }
          }
        });
      }

      function glitterCatchUp(op, final) {
        if (!KG.GLITTER[op.color] || !glitterSpread(op)) return;
        var p = op.pts, tip = p.length - 2, limit = tip;
        if (final && tip === 0) { sparkle(op, p[0], p[1], p[0], p[1]); return; }
        if (!final) {
          var need = SIZES[op.size] * 2 + glitterSpread(op) + 2, acc = 0;
          while (limit > op.sp && acc < need) {
            acc += Math.sqrt((p[limit] - p[limit - 2]) * (p[limit] - p[limit - 2]) +
              (p[limit + 1] - p[limit - 1]) * (p[limit + 1] - p[limit - 1]));
            limit -= 2;
          }
        }
        while (op.sp < limit) {
          sparkle(op, p[op.sp], p[op.sp + 1], p[op.sp + 2], p[op.sp + 3]);
          op.sp += 2;
        }
      }

      /* ---------------- input ---------------- */
      function pos(t) {
        var r = canvas.getBoundingClientRect();
        return { x: t.clientX - r.left, y: t.clientY - r.top };
      }

      function begin(p) {
        var op = {
          type: 'stroke', tool: state.tool, color: state.color, size: state.size,
          stamp: state.stamp, seed: Math.floor(Math.random() * 4294967296),
          pts: [p.x, p.y], dist: 0, sp: 0
        };
        op.rand = rng(op.seed);
        ops.push(op);
        resetCtx();
        renderPoint(op, 0);
        refreshButtons();
        if (op.tool === 'stamp') { KG.sfx.tap(); scheduleAutosave(); return; }
        stroke = op;
      }

      function move(p) {
        if (!stroke) return;
        var n = stroke.pts.length;
        var dx = p.x - stroke.pts[n - 2], dy = p.y - stroke.pts[n - 1];
        if (dx * dx + dy * dy < 4) return; /* ignore tiny moves */
        stroke.pts.push(p.x, p.y);
        renderPoint(stroke, n);
      }

      function end() {
        if (!stroke) return;
        glitterCatchUp(stroke, true);
        stroke = null;
        scheduleAutosave();
      }

      var touchId = null;
      function findTouch(e) {
        for (var i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === touchId) return e.changedTouches[i];
        }
        return null;
      }
      board.addEventListener('touchstart', function (e) {
        if (e.cancelable) e.preventDefault();
        if (touchId !== null) return; /* one finger draws; ignore a resting palm */
        var t = e.changedTouches[0];
        touchId = t.identifier;
        begin(pos(t));
      }, false);
      board.addEventListener('touchmove', function (e) {
        if (e.cancelable) e.preventDefault();
        var t = findTouch(e);
        if (t) move(pos(t));
      }, false);
      function touchEnd(e) {
        if (findTouch(e)) { end(); touchId = null; }
      }
      board.addEventListener('touchend', touchEnd, false);
      board.addEventListener('touchcancel', touchEnd, false);

      var mouseDown = false;
      board.addEventListener('mousedown', function (e) { mouseDown = true; begin(pos(e)); }, false);
      function onMouseMove(e) { if (mouseDown) move(pos(e)); }
      function onMouseUp() { if (mouseDown) { mouseDown = false; end(); } }
      document.addEventListener('mousemove', onMouseMove, false);
      document.addEventListener('mouseup', onMouseUp, false);

      /* ---------------- autosave of the current drawing ---------------- */
      function hasContent() {
        return ops.length > 0 && ops[ops.length - 1].type !== 'clear';
      }

      function autosave() {
        if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
        if (!hasContent()) { forget(CUR_KEY); return; }
        try {
          var tmp = document.createElement('canvas');
          tmp.width = S; tmp.height = S;
          tmp.getContext('2d').drawImage(canvas, 0, 0, S, S);
          store(CUR_KEY, tmp.toDataURL('image/jpeg', 0.85));
        } catch (e) { }
      }
      function scheduleAutosave() {
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(autosave, 2500);
      }
      function onHide() { if (document.hidden) autosave(); }
      document.addEventListener('visibilitychange', onHide, false);

      function loadImageOp(url, cb) {
        var img = new Image();
        img.onload = function () { cb({ type: 'image', img: img, w: img.width, h: img.height }); };
        img.src = url;
      }

      /* ---------------- toolbar ---------------- */
      var toolBtns = {};
      var sizeBtns = [];

      TOOLS.forEach(function (tool) {
        var b = KG.el('div', 'tool-btn');
        if (tool.html) b.innerHTML = tool.html;
        else b.textContent = tool.icon || state.stamp;
        KG.tap(b, function () {
          KG.sfx.tap();
          state.tool = tool.id;
          if (tool.id !== 'eraser' && tool.id !== 'stamp') state.lastPen = tool.id;
          renderPalette();
          refreshButtons();
        });
        toolsCol.appendChild(b);
        toolBtns[tool.id] = b;
      });

      var sizeRow = KG.el('div', 'size-row');
      SIZES.forEach(function (px, i) {
        var b = KG.el('div', 'size-btn');
        var dot = KG.el('span', 'size-dot size-' + i);
        b.appendChild(dot);
        b.dot = dot;
        KG.tap(b, function () { KG.sfx.tap(); state.size = i; refreshButtons(); });
        sizeRow.appendChild(b);
        sizeBtns.push(b);
      });
      toolsCol.appendChild(sizeRow);

      function renderPalette() {
        palette.innerHTML = '';
        if (state.tool === 'stamp') {
          STAMPS.forEach(function (st) {
            var b = KG.el('div', 'stamp-btn' + (st === state.stamp ? ' selected' : ''), st);
            KG.tap(b, function () {
              KG.sfx.tap();
              state.stamp = st;
              toolBtns.stamp.textContent = st;
              renderPalette();
            });
            palette.appendChild(b);
          });
        } else {
          COLORS.forEach(function (c) {
            var b = KG.el('div', 'swatch' + (c === state.color && state.tool !== 'eraser' ? ' selected' : ''));
            KG.paintSwatch(b, c);
            KG.tap(b, function () {
              KG.sfx.tap();
              state.color = c;
              if (state.tool === 'eraser') state.tool = state.lastPen; /* picking a color means "draw" */
              renderPalette();
              refreshButtons();
            });
            palette.appendChild(b);
          });
        }
      }

      /* ---------------- actions (top bar) ---------------- */
      function actionBtn(icon, fn) {
        var b = KG.el('button', 'round-btn', icon);
        KG.tap(b, fn);
        actions.appendChild(b);
        return b;
      }

      var undoBtn = actionBtn('↩️', function () {
        if (!ops.length) return;
        KG.sfx.flip();
        ops.pop();
        redraw();
        refreshButtons();
        scheduleAutosave();
      });

      /* Trash needs two taps, so one accidental tap doesn't wipe the drawing. */
      var armed = false;
      var trashBtn = actionBtn('🗑️', function () {
        if (!hasContent()) return;
        if (!armed) {
          armed = true;
          trashBtn.classList.add('armed');
          KG.sfx.bad();
          KG.later(function () { armed = false; trashBtn.classList.remove('armed'); }, 2500);
          return;
        }
        armed = false;
        trashBtn.classList.remove('armed');
        ops.push({ type: 'clear' });
        KG.sfx.flip();
        redraw();
        refreshButtons();
        autosave();
      });

      actionBtn('💾', function () {
        if (!hasContent()) { KG.sfx.bad(); return; }
        var w = board.clientWidth, h = board.clientHeight;
        try {
          var tmp = document.createElement('canvas');
          tmp.width = w; tmp.height = h;
          tmp.getContext('2d').drawImage(canvas, 0, 0, w * dpr, h * dpr, 0, 0, w, h);
          var list = readGallery();
          list.unshift({ id: Date.now(), img: tmp.toDataURL('image/jpeg', 0.85) });
          if (list.length > MAX_GALLERY) list.length = MAX_GALLERY;
          if (!writeGallery(list)) { KG.sfx.bad(); return; }
        } catch (e) { KG.sfx.bad(); return; }
        board.classList.remove('flash');
        void board.offsetWidth;
        board.classList.add('flash');
        KG.win(KG.t('saved') + ' ' + KG.t('praise'));
      });

      actionBtn('🖼️', function () { KG.sfx.tap(); openGallery(); });

      function refreshButtons() {
        for (var id in toolBtns) {
          if (toolBtns.hasOwnProperty(id)) toolBtns[id].classList.toggle('selected', id === state.tool);
        }
        var dotColor = state.tool === 'eraser' ? '#bdbdbd' : state.tool === 'rainbow' ? '#ab47bc' : KG.colourBase(state.color);
        if (dotColor === '#ffffff') dotColor = '#e0e0e0';
        sizeBtns.forEach(function (b, i) {
          b.classList.toggle('selected', i === state.size);
          b.dot.style.backgroundColor = dotColor;
        });
        undoBtn.classList.toggle('disabled', !ops.length);
      }

      /* ---------------- gallery ---------------- */
      var overlays = [];
      function overlay(cls) {
        var ov = KG.el('div', 'overlay ' + cls);
        document.body.appendChild(ov);
        overlays.push(ov);
        return ov;
      }
      function closeOverlay(ov) {
        if (ov.parentNode) ov.parentNode.removeChild(ov);
        var i = overlays.indexOf(ov);
        if (i >= 0) overlays.splice(i, 1);
      }

      function openGallery() {
        var ov = overlay('gallery-overlay');
        var panel = KG.el('div', 'panel gallery-panel');
        ov.appendChild(panel);

        var head = KG.el('div', 'gallery-head');
        head.appendChild(KG.el('h2', null, '🖼️ ' + KG.t('galleryTitle')));
        var close = KG.el('button', 'round-btn', '✖️');
        KG.tap(close, function () { KG.sfx.tap(); closeOverlay(ov); });
        head.appendChild(close);
        panel.appendChild(head);

        var grid = KG.el('div', 'gallery-grid');
        var list = readGallery();
        if (!list.length) grid.appendChild(KG.el('div', 'gallery-empty', KG.t('galleryEmpty')));
        list.forEach(function (item) {
          var img = KG.el('img', 'thumb');
          img.src = item.img;
          KG.tap(img, function () {
            KG.sfx.tap();
            openViewer(item, function () { closeOverlay(ov); openGallery(); }, function () { closeOverlay(ov); });
          });
          grid.appendChild(img);
        });
        panel.appendChild(grid);
      }

      function openViewer(item, onDeleted, onDrawOn) {
        var ov = overlay('viewer-overlay');
        var panel = KG.el('div', 'panel viewer-panel');
        ov.appendChild(panel);

        var img = KG.el('img', 'viewer-img');
        img.src = item.img;
        panel.appendChild(img);

        var row = KG.el('div', 'viewer-buttons');
        function btn(label, cls, fn) {
          var b = KG.el('button', 'opt ' + cls, label);
          KG.tap(b, fn);
          row.appendChild(b);
          return b;
        }

        btn('✏️ ' + KG.t('drawOnIt'), 'go', function () {
          loadImageOp(item.img, function (op) {
            ops = [op];
            redraw();
            refreshButtons();
            autosave();
          });
          KG.sfx.tap();
          closeOverlay(ov);
          onDrawOn();
        });

        /* Share sheet (iOS 15+) lets a grown-up save to Photos, AirDrop, etc. */
        var file = null;
        try { file = dataURLtoFile(item.img, 'drawing-' + item.id + '.jpg'); } catch (e) { }
        var canShare = !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
        var hint = KG.el('div', 'viewer-hint', KG.t('holdToSave'));
        btn('📤 ' + KG.t('share'), '', function () {
          if (canShare) {
            navigator.share({ files: [file] }).catch(function () { });
          } else {
            hint.classList.remove('bump');
            void hint.offsetWidth;
            hint.classList.add('bump');
          }
        });

        var delArmed = false;
        var del = btn('🗑️ ' + KG.t('delete'), 'danger', function () {
          if (!delArmed) {
            delArmed = true;
            del.classList.add('armed');
            setTimeout(function () { delArmed = false; del.classList.remove('armed'); }, 2500);
            return;
          }
          writeGallery(readGallery().filter(function (x) { return x.id !== item.id; }));
          KG.sfx.flip();
          closeOverlay(ov);
          onDeleted();
        });

        btn('✖️ ' + KG.t('close'), '', function () { KG.sfx.tap(); closeOverlay(ov); });

        panel.appendChild(row);
        panel.appendChild(hint);
      }

      /* ---------------- start ---------------- */
      function onResize() { if (sizeCanvas()) redraw(); }
      window.addEventListener('resize', onResize, false);

      sizeCanvas();
      redraw();
      renderPalette();
      refreshButtons();

      var saved = load(CUR_KEY);
      if (saved) {
        loadImageOp(saved, function (op) {
          ops.unshift(op); /* goes under anything drawn while it was loading */
          redraw();
          refreshButtons();
        });
      }

      return {
        destroy: function () {
          autosave();
          window.removeEventListener('resize', onResize, false);
          document.removeEventListener('mousemove', onMouseMove, false);
          document.removeEventListener('mouseup', onMouseUp, false);
          document.removeEventListener('visibilitychange', onHide, false);
          while (overlays.length) closeOverlay(overlays[0]);
        }
      };
    }
  });
})();
