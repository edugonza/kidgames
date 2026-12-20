/* Music: a full piano (88 keys, A0 to C8) with several instruments, all
   synthesized with the Web Audio API (no sound files). Free play, or pick a
   song and follow the shining keys; 👂 plays the song first.
   Several fingers at once work (chords), and sliding along the keys plays
   each one (glissando). */
(function () {
  'use strict';

  /* ---------- songs (all traditional / public domain) ----------
     Notes are "C4", "F#4", ...; ":2" = 2 beats (default 1). */
  var SONGS = [
    { id: 'twinkle', icon: '⭐',
      en: 'Twinkle, Twinkle, Little Star', es: 'Estrellita', nl: 'Twinkel twinkel kleine ster', it: 'Brilla brilla la stellina',
      notes: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 ' +
             'G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
    { id: 'mary', icon: '🐑',
      en: 'Mary Had a Little Lamb', es: 'María tenía un corderito', nl: 'Mary had a little lamb', it: 'Mary aveva un agnellino',
      notes: 'E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:4' },
    { id: 'jacques', icon: '😴',
      en: 'Are You Sleeping, Brother John', es: 'Martinillo', nl: 'Vader Jacob', it: 'Fra Martino',
      notes: 'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 ' +
             'G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 C4 G3 C4:2 C4 G3 C4:2' },
    { id: 'birthday', icon: '🎂',
      en: 'Happy Birthday', es: 'Cumpleaños feliz', nl: 'Happy Birthday', it: 'Tanti auguri a te',
      notes: 'C4:.75 C4:.25 D4 C4 F4 E4:2 C4:.75 C4:.25 D4 C4 G4 F4:2 ' +
             'C4:.75 C4:.25 C5 A4 F4 E4 D4:2 A#4:.75 A#4:.25 A4 F4 G4 F4:2' },
    { id: 'ode', icon: '🎵',
      en: 'Ode to Joy', es: 'Himno de la alegría', nl: 'Ode an die Freude', it: 'Inno alla gioia',
      notes: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2 ' +
             'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2' },
    { id: 'jingle', icon: '🎄',
      en: 'Jingle Bells', es: 'Cascabel', nl: 'Jingle Bells', it: 'Jingle Bells',
      notes: 'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 ' +
             'E4 D4 D4 E4 D4:2 G4:2 E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 ' +
             'F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 G4 G4 F4 D4 C4:4' }
  ];
  KG.data.songs = SONGS;

  var INSTRUMENTS = [
    { id: 'piano', icon: '🎹' },
    { id: 'guitar', icon: '🎸' },
    { id: 'trumpet', icon: '🎺' },
    { id: 'violin', icon: '🎻' },
    { id: 'bells', icon: '🔔' },
    { id: 'cat', icon: '🐱' }
  ];

  var NOTE_NAMES = {
    en: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
    es: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'],
    nl: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
    it: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si']
  };
  var NOTE_COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#ec407a'];

  var LOW = 21, HIGH = 108;          /* A0 .. C8: the 88 keys of a piano */
  var BEAT = 0.45;                   /* seconds per beat when 👂 plays a song */
  var SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var WHITE_OF = [0, -1, 1, -1, 2, 3, -1, 4, -1, 5, -1, 6]; /* C..B -> 0..6, black = -1 */

  function isBlack(m) { return WHITE_OF[m % 12] < 0; }
  function freq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* white keys 0..51 */
  var whiteNotes = [], whiteIndex = {};
  for (var m0 = LOW; m0 <= HIGH; m0++) {
    if (!isBlack(m0)) { whiteIndex[m0] = whiteNotes.length; whiteNotes.push(m0); }
  }
  function whiteOf(m) { return isBlack(m) ? whiteIndex[m - 1] : whiteIndex[m]; }

  function parseSong(str) {
    return str.split(/\s+/).map(function (tok) {
      var p = /^([A-G])(#?)(\d)(?::([\d.]+))?$/.exec(tok);
      return { m: 12 * (+p[3] + 1) + SEMI[p[1]] + (p[2] ? 1 : 0), beats: p[4] ? +p[4] : 1 };
    });
  }

  /* ---------- sound ---------- */
  var ctx = null, master = null;

  function setup() {
    var c = KG.audioContext && KG.audioContext();
    if (!c) return null;
    if (c !== ctx) {
      ctx = c;
      master = ctx.createGain ? ctx.createGain() : ctx.createGainNode();
      master.gain.value = 0.7;
      if (ctx.createDynamicsCompressor) {
        var comp = ctx.createDynamicsCompressor();
        master.connect(comp);
        comp.connect(ctx.destination);
      } else {
        master.connect(ctx.destination);
      }
    }
    return ctx;
  }
  function gainNode() { return ctx.createGain ? ctx.createGain() : ctx.createGainNode(); }
  function startNode(n, t) { if (n.start) n.start(t); else n.noteOn(t); }
  function stopNode(n, t) { try { if (n.stop) n.stop(t); else n.noteOff(t); } catch (e) { } }
  function target(param, v, t, tau) {
    if (param.setTargetAtTime) param.setTargetAtTime(v, t, tau);
    else if (param.setTargetValueAtTime) param.setTargetValueAtTime(v, t, tau);
    else param.linearRampToValueAtTime(v, t + tau * 3);
  }

  /* A voice made of oscillators.
     o.parts: [[wave, frequency multiple, volume], ...]
     o.attack, o.peak: how fast and how loud it starts
     o.decay: time constant it fades with (null: it holds while the key is down)
     o.sustain: level it fades to; o.release: fade after the key is let go
     o.hold: whether letting go of the key stops it
     o.filter: [type, start multiple, end multiple, time constant, Q]
     o.vibrato: [rate Hz, depth (fraction), delay s] */
  function synth(f, o) {
    var t = ctx.currentTime + 0.005;
    var out = gainNode();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(o.peak, t + o.attack);
    if (o.decay) target(out.gain, o.sustain || 0.0001, t + o.attack, o.decay);
    else if (o.sustain) target(out.gain, o.sustain, t + o.attack, 0.1);
    var dest = out;
    var nodes = [];
    if (o.filter) {
      var fl = ctx.createBiquadFilter();
      try { fl.type = o.filter[0]; } catch (e) { }
      fl.frequency.setValueAtTime(Math.min(f * o.filter[1], 16000), t);
      target(fl.frequency, Math.min(f * o.filter[2], 16000), t, o.filter[3]);
      fl.Q.value = o.filter[4] || 1;
      fl.connect(out);
      dest = fl;
    }
    var lfo = null, lfoGain = null;
    if (o.vibrato) {
      lfo = ctx.createOscillator();
      lfo.frequency.value = o.vibrato[0];
      lfoGain = gainNode();
      lfoGain.gain.setValueAtTime(0, t);
      lfoGain.gain.linearRampToValueAtTime(f * o.vibrato[1], t + o.vibrato[2] + 0.3);
      lfo.connect(lfoGain);
      startNode(lfo, t);
      nodes.push(lfo);
    }
    o.parts.forEach(function (p) {
      var osc = ctx.createOscillator();
      try { osc.type = p[0]; } catch (e) { }
      osc.frequency.value = f * p[1];
      var g = gainNode();
      g.gain.value = p[2];
      osc.connect(g);
      g.connect(dest);
      if (lfoGain) lfoGain.connect(osc.frequency);
      startNode(osc, t);
      nodes.push(osc);
    });
    out.connect(master);
    var done = false;
    function end(after) {
      if (done) return;
      done = true;
      var r = ctx.currentTime;
      out.gain.cancelScheduledValues(r);
      out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), r);
      target(out.gain, 0.0001, r, after);
      nodes.forEach(function (n) { stopNode(n, r + after * 7 + 0.05); });
    }
    /* sounds that fade on their own still need stopping */
    var life = o.decay ? o.decay * 7 + o.attack : 8;
    var timer = setTimeout(function () { end(0.05); }, life * 1000);
    return {
      release: function () {
        if (o.hold) { clearTimeout(timer); end(o.release); }
      },
      stop: function () { clearTimeout(timer); end(0.03); }
    };
  }

  /* Guitar: a plucked string (Karplus-Strong), made once per note. */
  var plucks = {};
  function pluckBuffer(m) {
    if (plucks[m]) return plucks[m];
    var sr = ctx.sampleRate;
    var f = freq(m);
    var n = Math.max(2, Math.round(sr / f));
    var len = Math.floor(sr * 3);
    var buf = ctx.createBuffer(1, len, sr);
    var d = buf.getChannelData(0);
    var ring = new Float32Array(n);
    for (var i = 0; i < n; i++) ring[i] = Math.random() * 2 - 1;
    var damp = 0.996 - Math.max(0, m - 60) * 0.0004;
    for (var k = 0, j = 0; k < len; k++) {
      var nx = j + 1 === n ? 0 : j + 1;
      d[k] = ring[j] * 0.5;
      ring[j] = damp * 0.5 * (ring[j] + ring[nx]);
      j = nx;
    }
    buf.kgRate = f * (n + 0.5) / sr; /* fixes the tuning lost by rounding n */
    plucks[m] = buf;
    return buf;
  }
  function guitar(m) {
    var t = ctx.currentTime + 0.005;
    var src = ctx.createBufferSource();
    src.buffer = pluckBuffer(m);
    src.playbackRate.value = src.buffer.kgRate;
    var out = gainNode();
    out.gain.value = 0.9;
    src.connect(out);
    out.connect(master);
    startNode(src, t);
    var done = false;
    function end(after) {
      if (done) return;
      done = true;
      var r = ctx.currentTime;
      target(out.gain, 0.0001, r, after);
      stopNode(src, r + after * 7);
    }
    return { release: function () { end(0.35); }, stop: function () { end(0.03); } };
  }

  /* Cat: a "meow" sung at the note. */
  function meow(m) {
    var f = freq(m);
    var t = ctx.currentTime + 0.005;
    var osc = ctx.createOscillator();
    try { osc.type = 'sawtooth'; } catch (e) { }
    osc.frequency.setValueAtTime(f * 0.82, t);
    osc.frequency.linearRampToValueAtTime(f * 1.03, t + 0.14);
    osc.frequency.linearRampToValueAtTime(f, t + 0.32);
    osc.frequency.linearRampToValueAtTime(f * 0.78, t + 0.62);
    var bp = ctx.createBiquadFilter();
    try { bp.type = 'bandpass'; } catch (e) { }
    bp.Q.value = 3;
    bp.frequency.setValueAtTime(650, t);
    bp.frequency.linearRampToValueAtTime(1700, t + 0.15);
    bp.frequency.linearRampToValueAtTime(900, t + 0.62);
    var out = gainNode();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(0.9, t + 0.06);
    out.gain.setValueAtTime(0.9, t + 0.4);
    out.gain.linearRampToValueAtTime(0.0001, t + 0.68);
    osc.connect(bp);
    bp.connect(out);
    out.connect(master);
    startNode(osc, t);
    stopNode(osc, t + 0.75);
    return { release: function () { }, stop: function () { stopNode(osc, 0); } };
  }

  function play(inst, m) {
    if (!setup()) return null;
    var f = freq(m);
    try {
      switch (inst) {
        case 'guitar': return guitar(m);
        case 'cat': return meow(m);
        case 'trumpet':
          return synth(f, { parts: [['sawtooth', 1, 0.55], ['sawtooth', 1.003, 0.3]], attack: 0.04, peak: 0.32,
            decay: 0.4, sustain: 0.22, hold: true, release: 0.06,
            filter: ['lowpass', 1.2, 5, 0.06, 2], vibrato: [5, 0.006, 0.25] });
        case 'violin':
          return synth(f, { parts: [['sawtooth', 1, 0.4], ['sawtooth', 1.004, 0.4]], attack: 0.12, peak: 0.26,
            sustain: 0.24, hold: true, release: 0.15,
            filter: ['lowpass', 5, 4, 0.2, 1], vibrato: [5.5, 0.008, 0.2] });
        case 'bells':
          f *= 2; /* a glockenspiel sounds an octave up */
          return synth(f, { parts: [['sine', 1, 0.6], ['sine', 2.76, 0.25], ['sine', 5.4, 0.12], ['sine', 8.93, 0.05]],
            attack: 0.002, peak: 0.45, decay: 0.55, hold: false });
        default: /* piano */
          var tau = Math.max(0.35, Math.min(1.6, 1.3 - (m - 60) * 0.02));
          return synth(f, { parts: [['triangle', 1, 0.8], ['sine', 2, 0.3], ['sine', 3.01, 0.1]], attack: 0.004, peak: 0.5,
            decay: tau, hold: true, release: 0.3,
            filter: ['lowpass', 9, 3, 0.4, 0.7] });
      }
    } catch (e) { return null; }
  }

  KG.register({
    id: 'music',
    icon: '🎹',
    badge: '🎸 🎺 🎻',
    color: '#9575cd',
    start: function (s) {
      var inst = KG.settings.musicInst || 'piano';
      var song = null, notes = null, pos = 0, listening = 0;
      var first = 0, count = 12;           /* white keys on screen */
      var keyEls = {};                     /* midi -> element on screen */
      var active = {};                     /* touch id -> { m, voice } */
      var held = {};                       /* midi -> number of fingers on it */

      var wrap = KG.el('div', 'music-wrap');
      s.stage.appendChild(wrap);

      /* instruments */
      var instRow = KG.el('div', 'music-row');
      var instBtns = {};
      INSTRUMENTS.forEach(function (it) {
        var b = KG.el('button', 'round-btn music-btn', it.icon);
        KG.tap(b, function () {
          inst = it.id;
          KG.settings.musicInst = inst;
          KG.save();
          refreshButtons();
          [60, 64, 67, 72].forEach(function (m, i) {
            KG.later(function () { var v = play(inst, m); if (v) KG.later(v.release, 250); }, i * 130);
          });
        });
        instBtns[it.id] = b;
        instRow.appendChild(b);
      });
      wrap.appendChild(instRow);

      /* songs */
      var songRow = KG.el('div', 'music-row');
      var freeBtn = KG.el('button', 'round-btn music-btn', '🎹');
      KG.tap(freeBtn, function () { KG.sfx.tap(); chooseSong(null); });
      songRow.appendChild(freeBtn);
      var songBtns = {};
      SONGS.forEach(function (sg) {
        var b = KG.el('button', 'round-btn music-btn', sg.icon);
        KG.tap(b, function () { chooseSong(sg); });
        songBtns[sg.id] = b;
        songRow.appendChild(b);
      });
      var listenBtn = KG.el('button', 'round-btn music-btn listen-btn', '👂');
      KG.tap(listenBtn, function () { if (listening) stopListening(); else listen(); });
      songRow.appendChild(listenBtn);
      wrap.appendChild(songRow);

      var progress = KG.el('div', 'song-progress');
      var progressBar = KG.el('div');
      progress.appendChild(progressBar);
      wrap.appendChild(progress);

      /* the whole keyboard, small, to move around */
      var mapRow = KG.el('div', 'music-row map-row');
      var leftBtn = KG.el('button', 'round-btn music-btn', '◀️');
      var rightBtn = KG.el('button', 'round-btn music-btn', '▶️');
      var map = KG.el('div', 'piano-map');
      var mapWin = KG.el('div', 'piano-map-window');
      (function drawMap() {
        var nW = whiteNotes.length, html = '';
        for (var m = LOW; m <= HIGH; m++) {
          if (!isBlack(m)) continue;
          var x = (whiteOf(m) + 1) / nW * 100;
          html += '<div class="map-black" style="left:' + (x - 0.6) + '%"></div>';
        }
        map.innerHTML = html;
        map.appendChild(mapWin);
      })();
      KG.tap(leftBtn, function () { KG.sfx.tap(); moveTo(first - 7); });
      KG.tap(rightBtn, function () { KG.sfx.tap(); moveTo(first + 7); });
      function mapJump(e) {
        var pt = e.touches ? e.touches[0] : e;
        var r = map.getBoundingClientRect();
        var w = Math.floor((pt.clientX - r.left) / r.width * whiteNotes.length);
        moveTo(w - Math.floor(count / 2));
        if (e.cancelable) e.preventDefault();
      }
      map.addEventListener('touchstart', mapJump, false);
      map.addEventListener('touchmove', mapJump, false);
      map.addEventListener('mousedown', mapJump, false);
      mapRow.appendChild(leftBtn);
      mapRow.appendChild(map);
      mapRow.appendChild(rightBtn);
      wrap.appendChild(mapRow);

      var kb = KG.el('div', 'keyboard');
      wrap.appendChild(kb);

      function refreshButtons() {
        INSTRUMENTS.forEach(function (it) { instBtns[it.id].classList.toggle('selected', it.id === inst); });
        freeBtn.classList.toggle('selected', !song);
        SONGS.forEach(function (sg) { songBtns[sg.id].classList.toggle('selected', song === sg); });
        listenBtn.style.visibility = song ? 'visible' : 'hidden';
        listenBtn.classList.toggle('selected', !!listening);
        progress.style.visibility = song ? 'visible' : 'hidden';
        progressBar.style.width = song ? (pos / notes.length * 100) + '%' : '0';
      }

      /* ---------- keyboard ---------- */
      function measure() {
        var vmin = Math.min(window.innerWidth, window.innerHeight) / 100;
        count = Math.max(7, Math.min(24, Math.round(kb.clientWidth / (vmin * 7.5))));
      }
      function moveTo(f) {
        first = Math.max(0, Math.min(whiteNotes.length - count, f));
        render();
      }
      function render() {
        kb.innerHTML = '';
        keyEls = {};
        var wk = kb.clientWidth / count;
        var names = KG.L(NOTE_NAMES);
        for (var w = first; w < first + count; w++) {
          var m = whiteNotes[w];
          var k = KG.el('div', 'key white');
          k.setAttribute('data-m', m);
          k.style.left = ((w - first) * wk) + 'px';
          k.style.width = wk + 'px';
          var n = WHITE_OF[m % 12];
          var lab = KG.el('div', 'note-label', names[n]);
          lab.style.backgroundColor = NOTE_COLORS[n];
          k.appendChild(lab);
          if (n === 0) k.appendChild(KG.el('div', 'octave-mark', String(Math.floor(m / 12) - 1)));
          kb.appendChild(k);
          keyEls[m] = k;
        }
        for (var w2 = first; w2 < first + count; w2++) {
          var mb = whiteNotes[w2] + 1;
          if (mb > HIGH || !isBlack(mb)) continue;
          if (w2 === first + count - 1) continue; /* would hang off the right edge */
          var kbk = KG.el('div', 'key black');
          kbk.setAttribute('data-m', mb);
          kbk.style.left = ((w2 - first + 1) * wk - wk * 0.31) + 'px';
          kbk.style.width = (wk * 0.62) + 'px';
          kb.appendChild(kbk);
          keyEls[mb] = kbk;
        }
        for (var hm in held) if (held[hm] > 0 && keyEls[hm]) keyEls[hm].classList.add('down');
        var nW = whiteNotes.length;
        mapWin.style.left = (first / nW * 100) + '%';
        mapWin.style.width = (count / nW * 100) + '%';
        leftBtn.classList.toggle('disabled', first === 0);
        rightBtn.classList.toggle('disabled', first >= nW - count);
        markNext();
      }
      function showNote(m) {
        var w = whiteOf(m);
        if (w < first || w >= first + count - (isBlack(m) ? 1 : 0)) moveTo(w - Math.floor(count / 2) + 1);
      }
      function markNext() {
        var old = kb.querySelectorAll('.next');
        for (var i = 0; i < old.length; i++) old[i].classList.remove('next');
        if (song && !listening && pos < notes.length && keyEls[notes[pos].m]) keyEls[notes[pos].m].classList.add('next');
      }

      /* ---------- playing ---------- */
      function keyAt(x, y) {
        var el = document.elementFromPoint(x, y);
        while (el && el !== kb && !(el.getAttribute && el.getAttribute('data-m'))) el = el.parentNode;
        return el && el !== kb ? +el.getAttribute('data-m') : null;
      }
      function press(id, m) {
        active[id] = null;
        if (m === null) return;
        if (listening) stopListening();
        var v = play(inst, m);
        active[id] = { m: m, voice: v };
        held[m] = (held[m] || 0) + 1;
        if (keyEls[m]) keyEls[m].classList.add('down');
        if (song && pos < notes.length && notes[pos].m === m) advance();
      }
      function release(id) {
        var a = active[id];
        delete active[id];
        if (!a) return;
        if (a.voice) a.voice.release();
        held[a.m] = Math.max(0, (held[a.m] || 1) - 1);
        if (!held[a.m] && keyEls[a.m]) keyEls[a.m].classList.remove('down');
      }
      function onTouch(e) {
        if (e.cancelable) e.preventDefault();
        for (var i = 0; i < e.changedTouches.length; i++) {
          var t = e.changedTouches[i];
          var id = 't' + t.identifier;
          if (e.type === 'touchstart') press(id, keyAt(t.clientX, t.clientY));
          else if (e.type === 'touchmove') {
            if (!(id in active)) continue;
            var m = keyAt(t.clientX, t.clientY);
            var cur = active[id] ? active[id].m : null;
            if (m !== cur) { release(id); press(id, m); }
          } else release(id);
        }
      }
      kb.addEventListener('touchstart', onTouch, false);
      kb.addEventListener('touchmove', onTouch, false);
      kb.addEventListener('touchend', onTouch, false);
      kb.addEventListener('touchcancel', onTouch, false);
      var mouseDown = false;
      kb.addEventListener('mousedown', function (e) { mouseDown = true; press('mouse', keyAt(e.clientX, e.clientY)); }, false);
      function onMouseMove(e) {
        if (!mouseDown) return;
        var m = keyAt(e.clientX, e.clientY);
        if (m !== (active.mouse ? active.mouse.m : null)) { release('mouse'); press('mouse', m); }
      }
      function onMouseUp() { if (mouseDown) { mouseDown = false; release('mouse'); } }
      document.addEventListener('mousemove', onMouseMove, false);
      document.addEventListener('mouseup', onMouseUp, false);

      /* ---------- songs ---------- */
      function chooseSong(sg) {
        stopListening();
        song = sg;
        notes = sg ? parseSong(sg.notes) : null;
        pos = 0;
        refreshButtons();
        if (sg) {
          var title = KG.L(sg);
          s.prompt(title, true);
          KG.say(KG.t('songIntro', { x: title }) + ' ' + KG.t('songPrompt'));
          showNote(notes[0].m);
          markNext();
        } else {
          s.prompt(KG.t('musicPrompt'));
          markNext();
        }
      }
      function advance() {
        pos++;
        refreshButtons();
        if (pos >= notes.length) {
          markNext();
          var done = song;
          KG.later(function () { KG.win(KG.t('songDone') + ' ' + KG.t('praise'), { big: true }); }, 500);
          KG.later(function () { if (song === done) { pos = 0; refreshButtons(); showNote(notes[0].m); markNext(); } }, 3500);
          return;
        }
        showNote(notes[pos].m);
        markNext();
      }
      function listen() {
        if (!song) return;
        KG.hush();
        listening++;
        var gen = listening;
        refreshButtons();
        markNext();
        var t = 400;
        notes.forEach(function (n, i) {
          KG.later(function () {
            if (listening !== gen) return;
            showNote(n.m);
            var v = play(inst, n.m);
            var el = keyEls[n.m];
            if (el) el.classList.add('down');
            KG.later(function () {
              if (v) v.release();
              if (keyEls[n.m] && !held[n.m]) keyEls[n.m].classList.remove('down');
            }, n.beats * BEAT * 900);
            if (i === notes.length - 1) {
              KG.later(function () {
                if (listening !== gen) return;
                listening = 0;
                pos = 0;
                refreshButtons();
                showNote(notes[0].m);
                s.prompt(KG.L(song), true);
                KG.say(KG.t('songPrompt'));
                markNext();
              }, n.beats * BEAT * 1000 + 300);
            }
          }, t);
          t += n.beats * BEAT * 1000;
        });
      }
      function stopListening() {
        if (!listening) return;
        listening = 0;
        var downs = kb.querySelectorAll('.down');
        for (var i = 0; i < downs.length; i++) {
          var m = +downs[i].getAttribute('data-m');
          if (!held[m]) downs[i].classList.remove('down');
        }
        refreshButtons();
        markNext();
      }

      function onResize() {
        var mid = first + count / 2;
        measure();
        moveTo(Math.round(mid - count / 2));
      }
      window.addEventListener('resize', onResize, false);

      measure();
      /* start with middle C a little left of centre */
      moveTo(whiteIndex[60] - Math.max(0, Math.floor((count - 10) / 2)));
      refreshButtons();
      s.prompt(KG.t('musicPrompt'));

      return {
        destroy: function () {
          listening = 0;
          for (var id in active) release(id);
          window.removeEventListener('resize', onResize, false);
          document.removeEventListener('mousemove', onMouseMove, false);
          document.removeEventListener('mouseup', onMouseUp, false);
        }
      };
    }
  });
})();
