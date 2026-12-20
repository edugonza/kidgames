/* Kid Games core.
   Written in plain ES5 (no let/const/arrow functions/classes) on purpose,
   so it also runs on old iPads stuck on iOS 9 / 10 / 12. */
(function () {
  'use strict';

  var I18N = window.KG_I18N;
  var KG = window.KG = { games: [] };

  /* ------------------------------------------------------------------ */
  /* Settings (saved in localStorage)                                    */
  /* ------------------------------------------------------------------ */
  var STORE_KEY = 'kidgames-v1';

  function guessLang() {
    var l = ((navigator.language || 'en') + '').slice(0, 2).toLowerCase();
    return I18N[l] ? l : 'en';
  }

  var settings = { lang: guessLang(), voice: true, sound: true, stars: 0, levels: {} };
  try {
    var saved = JSON.parse(window.localStorage.getItem(STORE_KEY));
    if (saved) {
      for (var k in saved) {
        if (saved.hasOwnProperty(k)) settings[k] = saved[k];
      }
    }
  } catch (e) { /* private mode or corrupt data: use defaults */ }
  if (!I18N[settings.lang]) settings.lang = 'en';
  if (!settings.levels) settings.levels = {};

  KG.settings = settings;
  KG.save = function () {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch (e) { }
  };

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */
  KG.randInt = function (min, max) { return min + Math.floor(Math.random() * (max - min + 1)); };
  KG.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  KG.shuffle = function (arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  KG.sample = function (arr, n) { return KG.shuffle(arr).slice(0, n); };
  /* pick a random item that is not `avoid` (to avoid repeating rounds) */
  KG.pickNot = function (arr, avoid) {
    if (arr.length < 2) return arr[0];
    var x;
    do { x = KG.pick(arr); } while (x === avoid);
    return x;
  };

  KG.el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  };

  /* Strings in the current language (falls back to English). */
  KG.strings = function () { return I18N[settings.lang] || I18N.en; };
  KG.t = function (key, vars) {
    var s = KG.strings()[key];
    if (s === undefined) s = I18N.en[key];
    if (s && s.push) s = KG.pick(s); /* arrays = random variant */
    s = String(s === undefined ? key : s);
    if (vars) {
      for (var v in vars) {
        if (vars.hasOwnProperty(v)) s = s.split('{' + v + '}').join(vars[v]);
      }
    }
    return s;
  };
  /* For data objects like {en: 'apple', es: 'manzana'} */
  KG.L = function (obj) {
    return obj[settings.lang] !== undefined ? obj[settings.lang] : obj.en;
  };
  KG.cap = function (s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); };
  /* Word lists of each game, read by tools/phrases.js to record the voice. */
  KG.data = {};

  /* Glitter colours, shared by the drawing and colouring games.
     A colour is either a plain '#rrggbb' or one of these keys. */
  KG.GLITTER = {
    'glitter:gold': { base: '#d4a017', light: '#fff3a0' },
    'glitter:silver': { base: '#9eacb6', light: '#ffffff' },
    'glitter:pink': { base: '#e91e63', light: '#ffc1dc' },
    'glitter:blue': { base: '#1976d2', light: '#b3e5fc' },
    'glitter:purple': { base: '#7b1fa2', light: '#e8c4f5' },
    'glitter:green': { base: '#2e7d32', light: '#ccf5a6' }
  };
  KG.GLITTER_KEYS = ['glitter:gold', 'glitter:silver', 'glitter:pink', 'glitter:blue', 'glitter:purple', 'glitter:green'];
  KG.colourBase = function (c) { var g = KG.GLITTER[c]; return g ? g.base : c; };

  /* Colour a palette swatch; glitter ones get sparkles and a shine. */
  KG.paintSwatch = function (el, c) {
    var g = KG.GLITTER[c];
    el.style.backgroundColor = g ? g.base : c;
    if (!g) return;
    el.classList.add('glitter');
    var L = g.light, clear = 'rgba(255,255,255,0)';
    function spark(x, y, col, size) {
      return 'radial-gradient(circle at ' + x + '% ' + y + '%, ' + col + ' 0, ' + col + ' ' + size + '%, ' + clear + ' ' + (size + 4) + '%)';
    }
    el.style.backgroundImage = [
      spark(28, 30, '#fff', 7), spark(68, 24, L, 5), spark(55, 62, '#fff', 5),
      spark(25, 72, L, 6), spark(80, 75, L, 4), spark(45, 40, L, 3),
      'linear-gradient(135deg, rgba(255,255,255,0.55) 0%, ' + clear + ' 45%, rgba(255,255,255,0.3) 100%)'
    ].join(', ');
  };

  /* SVG <pattern> that fills an area with glitter (picture units). */
  KG.glitterPattern = function (id, c) {
    var g = KG.GLITTER[c], L = g.light;
    return '<pattern id="' + id + '" patternUnits="userSpaceOnUse" width="22" height="18">' +
      '<rect width="22" height="18" fill="' + g.base + '"/>' +
      '<circle cx="5" cy="9" r="1.2" fill="#000" opacity="0.12"/><circle cx="16" cy="4" r="1" fill="#000" opacity="0.12"/>' +
      '<circle cx="3" cy="4" r="1.1" fill="#fff"/><circle cx="12" cy="2.5" r="0.7" fill="' + L + '"/>' +
      '<circle cx="17" cy="9" r="1.3" fill="' + L + '"/><circle cx="7" cy="13" r="0.8" fill="#fff"/>' +
      '<circle cx="19" cy="15.5" r="0.7" fill="#fff"/><circle cx="13" cy="14" r="1" fill="' + L + '"/>' +
      '<circle cx="1.5" cy="16" r="0.6" fill="' + L + '"/><circle cx="10" cy="10.5" r="0.5" fill="#fff"/>' +
      '<path d="M9 5 L9.5 6.5 L11 7 L9.5 7.5 L9 9 L8.5 7.5 L7 7 L8.5 6.5 Z" fill="#fff"/>' +
      '</pattern>';
  };

  /* Timers that are cleared automatically when leaving a screen. */
  var timers = [];
  KG.later = function (fn, ms) {
    var id = setTimeout(function () {
      var i = timers.indexOf(id);
      if (i >= 0) timers.splice(i, 1);
      fn();
    }, ms);
    timers.push(id);
    return id;
  };
  function clearTimers() {
    for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
    timers = [];
  }

  /* ------------------------------------------------------------------ */
  /* Touch handling: fast taps without the old iOS 300ms click delay     */
  /* ------------------------------------------------------------------ */
  KG.tap = function (el, fn) {
    var lastTouch = 0;
    el.addEventListener('touchstart', function () {
      lastTouch = Date.now();
      el.classList.add('pressed');
    }, false);
    el.addEventListener('touchcancel', function () { el.classList.remove('pressed'); }, false);
    el.addEventListener('touchend', function (e) {
      lastTouch = Date.now();
      el.classList.remove('pressed');
      if (e.cancelable) e.preventDefault(); /* stops the delayed synthetic click */
      fn.call(el, e);
    }, false);
    el.addEventListener('click', function (e) {
      if (Date.now() - lastTouch < 800) return; /* already handled by touchend */
      fn.call(el, e);
    }, false);
  };

  /* ------------------------------------------------------------------ */
  /* Speech: recorded voice first, the device's own voice as a backup    */
  /* ------------------------------------------------------------------ */
  var synth = window.speechSynthesis;
  var voices = [];
  var currentUtterance = null; /* keep a reference so it isn't garbage collected */

  function loadVoices() {
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
    if (KG.onVoices) KG.onVoices();
  }
  if (synth) {
    loadVoices();
    if (synth.addEventListener) synth.addEventListener('voiceschanged', loadVoices, false);
    else if ('onvoiceschanged' in synth) synth.onvoiceschanged = loadVoices;
  }

  /* Best voice for a language. Prefer voices on the device: Android also lists
     online-only Google voices, which fail silently without internet. */
  function pickVoice(tts) {
    if (!voices.length) loadVoices();
    var want = tts.toLowerCase();
    var base = want.slice(0, 2);
    var best = null, bestScore = 0;
    for (var i = 0; i < voices.length; i++) {
      var v = voices[i];
      var vl = (v.lang || '').toLowerCase().replace('_', '-');
      if (vl.slice(0, 2) !== base) continue;
      var score = 1;
      if (vl === want) score += 2;
      if (v.localService !== false) score += 4;
      if (/network|online/i.test(v.name + ' ' + (v.voiceURI || ''))) score -= 4;
      if (v['default']) score += 1;
      if (score > bestScore) { best = v; bestScore = score; }
    }
    return best;
  }

  /* For the settings screen: the voice that will be used, and how many
     voices the device has in total (0 = no speech engine / still loading). */
  KG.voiceInfo = function () {
    if (!synth) return { total: -1, voice: null };
    if (!voices.length) loadVoices();
    return { total: voices.length, voice: pickVoice(KG.strings().tts) };
  };

  function speakNow(u) {
    try { if (synth.paused) synth.resume(); } catch (e) { }
    synth.speak(u);
  }

  function makeUtterance(text, withVoice) {
    var tts = KG.strings().tts;
    var u = new window.SpeechSynthesisUtterance(text);
    u.lang = tts;
    var v = withVoice ? pickVoice(tts) : null;
    if (v) u.voice = v;
    u.rate = 0.9;
    u.pitch = 1.1;
    if (v) {
      /* If that voice fails (e.g. it needs internet), retry once with just the
         language and let the device choose. */
      u.onerror = function (e) {
        var err = e && e.error;
        if (err === 'interrupted' || err === 'canceled' || currentUtterance !== u) return;
        var again = makeUtterance(text, false);
        currentUtterance = again;
        speakNow(again);
      };
    }
    return u;
  }

  function ttsSay(text) {
    if (!synth || !window.SpeechSynthesisUtterance) return;
    try {
      var u = makeUtterance(text, true);
      currentUtterance = u;
      if (synth.speaking || synth.pending) {
        synth.cancel();
        /* some browsers drop an utterance queued right after cancel() */
        setTimeout(function () { if (currentUtterance === u) speakNow(u); }, 80);
      } else {
        speakNow(u);
      }
    } catch (e) { }
  }
  function ttsHush() { try { if (synth && (synth.speaking || synth.pending)) synth.cancel(); } catch (e) { } }

  /* Browsers only allow speech that starts from a tap: say something
     silent during the first one, which unlocks speech for later prompts. */
  function unlockSpeech() {
    document.removeEventListener('touchend', unlockSpeech, true);
    document.removeEventListener('click', unlockSpeech, true);
    if (!synth || !window.SpeechSynthesisUtterance || synth.speaking) return;
    try {
      var u = new window.SpeechSynthesisUtterance(' ');
      u.volume = 0;
      speakNow(u);
    } catch (e) { }
  }
  document.addEventListener('touchend', unlockSpeech, true);
  document.addEventListener('click', unlockSpeech, true);

  /* Recorded voice: audio/<lang>/<id>.mp3, made by tools/voices.py, listed
     in js/voice-index.js. A text is split into sentences and each one is
     looked up; if any sentence has no recording (or a file fails to load),
     the whole text goes to the device voice instead. */
  var RECORDED = window.KG_VOICE || {};
  var clipCache = {}, clipOrder = []; /* the last few decoded clips */
  var playing = [];
  var sayGen = 0;

  KG.voiceSplit = function (text) {
    return String(text).replace(/([.!?])\s+/g, '$1\u0001').split('\u0001');
  };
  /* Must match key() in tools/phrases.js. */
  KG.voiceKey = function (sentence) {
    return sentence.toLowerCase()
      .replace(/[\u00a1\u00bf"]/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^\s+|\s+$/g, '')
      .replace(/[!.]+$/, '');
  };
  KG.hasRecordedVoice = function () {
    return !!(RECORDED[settings.lang] && AC && window.XMLHttpRequest);
  };

  function recordedFiles(text) {
    if (!KG.hasRecordedVoice()) return null;
    var index = RECORDED[settings.lang];
    var parts = KG.voiceSplit(text), files = [];
    for (var i = 0; i < parts.length; i++) {
      var k = KG.voiceKey(parts[i]);
      if (!k) continue;
      if (!index.hasOwnProperty(k)) return null;
      files.push('audio/' + settings.lang + '/' + index[k] + '.mp3');
    }
    return files.length ? files : null;
  }

  function loadClip(url, done) {
    if (clipCache[url]) { done(clipCache[url]); return; }
    var c = audio();
    if (!c) { done(null); return; }
    var finished = false;
    function finish(buf) {
      if (finished) return;
      finished = true;
      if (buf) {
        clipCache[url] = buf;
        clipOrder.push(url);
        if (clipOrder.length > 40) delete clipCache[clipOrder.shift()];
      }
      done(buf);
    }
    try {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.responseType = 'arraybuffer';
      x.onload = function () {
        if (x.status !== 200 && x.status !== 0) { finish(null); return; }
        try {
          var p = c.decodeAudioData(x.response, finish, function () { finish(null); });
          if (p && p.then) p.then(null, function () { finish(null); });
        } catch (e) { finish(null); }
      };
      x.onerror = function () { finish(null); };
      x.send();
    } catch (e) { finish(null); }
  }

  function playRecorded(files, text) {
    var gen = sayGen;
    var bufs = [], left = files.length, failed = false;
    files.forEach(function (f, i) {
      loadClip(f, function (buf) {
        if (!buf) failed = true;
        bufs[i] = buf;
        if (--left > 0 || gen !== sayGen) return;
        if (failed) { ttsSay(text); return; }
        var c = audio();
        var t = c.currentTime + 0.03;
        bufs.forEach(function (b) {
          var src = c.createBufferSource();
          src.buffer = b;
          src.connect(c.destination);
          if (src.start) src.start(t); else src.noteOn(t);
          playing.push(src);
          t += b.duration + 0.15; /* short pause between sentences */
        });
      });
    });
  }

  function stopRecorded() {
    sayGen++;
    playing.forEach(function (src) {
      try { if (src.stop) src.stop(0); else src.noteOff(0); } catch (e) { }
    });
    playing = [];
  }

  KG.say = function (text) {
    if (!settings.voice || !text) return;
    stopRecorded();
    var files = recordedFiles(text);
    if (files) { ttsHush(); playRecorded(files, text); }
    else ttsSay(text);
  };

  KG.hush = function () { stopRecorded(); ttsHush(); };

  /* ------------------------------------------------------------------ */
  /* Sound effects (synthesized, no audio files needed)                  */
  /* ------------------------------------------------------------------ */
  var AC = window.AudioContext || window.webkitAudioContext;
  var actx = null;

  function audio() {
    if (!AC) return null;
    if (!actx) {
      try { actx = new AC(); } catch (e) { AC = null; return null; }
    }
    if (actx.state === 'suspended' && actx.resume) actx.resume();
    return actx;
  }

  /* iOS only allows audio after a user gesture: play a silent buffer then. */
  function unlockAudio() {
    var c = audio();
    if (!c) return;
    try {
      var src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, 22050);
      src.connect(c.destination);
      if (src.start) src.start(0); else src.noteOn(0);
    } catch (e) { }
    document.removeEventListener('touchend', unlockAudio, true);
    document.removeEventListener('click', unlockAudio, true);
  }
  document.addEventListener('touchend', unlockAudio, true);
  document.addEventListener('click', unlockAudio, true);

  function tone(freq, start, dur, type, vol) {
    if (!settings.sound) return;
    var c = audio();
    if (!c) return;
    try {
      var t = c.currentTime + (start || 0);
      var o = c.createOscillator();
      var g = c.createGain ? c.createGain() : c.createGainNode();
      try { o.type = type || 'sine'; } catch (e) { }
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(c.destination);
      if (o.start) { o.start(t); o.stop(t + dur + 0.05); } else { o.noteOn(t); o.noteOff(t + dur + 0.05); }
    } catch (e) { }
  }

  /* The shared AudioContext (for the music game). */
  KG.audioContext = function () { return audio(); };

  KG.sfx = {
    tap: function () { tone(880, 0, 0.09, 'sine', 0.12); },
    flip: function () { tone(520, 0, 0.08, 'triangle', 0.15); tone(780, 0.05, 0.08, 'triangle', 0.12); },
    good: function () {
      tone(523, 0, 0.15, 'triangle'); tone(659, 0.1, 0.15, 'triangle');
      tone(784, 0.2, 0.15, 'triangle'); tone(1047, 0.3, 0.3, 'triangle');
    },
    bad: function () { tone(300, 0, 0.15, 'sine', 0.18); tone(240, 0.14, 0.25, 'sine', 0.18); },
    match: function () { tone(660, 0, 0.12, 'triangle'); tone(990, 0.1, 0.2, 'triangle'); },
    fanfare: function () {
      var notes = [523, 659, 784, 1047, 784, 1047];
      for (var i = 0; i < notes.length; i++) tone(notes[i], i * 0.12, 0.22, 'triangle');
    }
  };

  /* ------------------------------------------------------------------ */
  /* Rewards                                                             */
  /* ------------------------------------------------------------------ */
  var CONFETTI = ['⭐', '🎉', '🌟', '🎈', '💖', '✨', '🍭'];

  KG.confetti = function (count) {
    count = count || 18;
    var layer = KG.el('div', 'confetti-layer');
    for (var i = 0; i < count; i++) {
      var p = KG.el('span', 'confetti', KG.pick(CONFETTI));
      p.style.left = KG.randInt(2, 94) + '%';
      p.style.fontSize = KG.randInt(5, 10) + 'vmin';
      p.style.animationDuration = (1.3 + Math.random()) + 's';
      p.style.webkitAnimationDuration = p.style.animationDuration;
      p.style.animationDelay = (Math.random() * 0.4) + 's';
      p.style.webkitAnimationDelay = p.style.animationDelay;
      layer.appendChild(p);
    }
    document.body.appendChild(layer);
    setTimeout(function () { if (layer.parentNode) layer.parentNode.removeChild(layer); }, 3000);
  };

  /* A big emoji that pops up in the middle of the screen. */
  KG.bigPop = function (content, ms) {
    var pop = KG.el('div', 'big-pop', content);
    document.body.appendChild(pop);
    setTimeout(function () { if (pop.parentNode) pop.parentNode.removeChild(pop); }, ms || 1800);
  };

  function refreshStars() {
    var nodes = document.querySelectorAll('.star-count');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = String(settings.stars);
  }
  KG.refreshStars = refreshStars;

  /* Call when a round is solved. */
  KG.win = function (speech, opts) {
    opts = opts || {};
    settings.stars += 1;
    KG.save();
    refreshStars();
    var star = document.querySelector('.stars');
    if (star) {
      star.classList.remove('bump');
      void star.offsetWidth; /* restart the CSS animation */
      star.classList.add('bump');
    }
    if (opts.big) KG.sfx.fanfare(); else KG.sfx.good();
    KG.confetti(opts.big ? 36 : 18);
    KG.say(speech);
  };

  /* ------------------------------------------------------------------ */
  /* Difficulty: 3 levels per game, adapts to how the player is doing.   */
  /* ------------------------------------------------------------------ */
  var streaks = {};
  KG.level = function (id) { return settings.levels[id] || 1; };
  KG.result = function (id, firstTry) {
    var s = streaks[id] || (streaks[id] = { good: 0, bad: 0 });
    var lvl = KG.level(id);
    if (firstTry) {
      s.good++; s.bad = 0;
      if (s.good >= 4 && lvl < 3) { settings.levels[id] = lvl + 1; s.good = 0; }
    } else {
      s.bad++; s.good = 0;
      if (s.bad >= 3 && lvl > 1) { settings.levels[id] = lvl - 1; s.bad = 0; }
    }
    KG.save();
  };

  /* ------------------------------------------------------------------ */
  /* Screens                                                             */
  /* ------------------------------------------------------------------ */
  var app = null;
  var current = null;

  KG.show = function (build) {
    if (!app) app = document.getElementById('app');
    if (current && current.destroy) { try { current.destroy(); } catch (e) { } }
    clearTimers();
    KG.hush();
    app.innerHTML = '';
    current = build(app) || null;
  };

  KG.register = function (game) { KG.games.push(game); };

  KG.startGame = function (id) {
    var game = null;
    for (var i = 0; i < KG.games.length; i++) if (KG.games[i].id === id) game = KG.games[i];
    if (!game) return;
    KG.show(function (root) {
      var screen = KG.gameScreen(root, game);
      return game.start(screen) || null;
    });
  };

  /* Common layout for every game: home button, prompt, stars, play area. */
  KG.gameScreen = function (root, game) {
    var wrap = KG.el('div', 'screen game game-' + game.id);
    var top = KG.el('div', 'topbar');
    var home = KG.el('button', 'round-btn home-btn', '🏠');
    KG.tap(home, function () { KG.sfx.tap(); KG.goHome(); });

    var promptBox = KG.el('div', 'prompt');
    var promptText = KG.el('span', 'prompt-text');
    var speaker = KG.el('button', 'round-btn speaker-btn', '🔊');
    promptBox.appendChild(speaker);
    promptBox.appendChild(promptText);

    var stars = KG.el('div', 'stars');
    stars.appendChild(KG.el('span', 'star-icon', '⭐'));
    stars.appendChild(KG.el('span', 'star-count', settings.stars));

    top.appendChild(home);
    top.appendChild(promptBox);
    top.appendChild(stars);

    var stage = KG.el('div', 'stage');
    var answers = KG.el('div', 'answers');
    wrap.appendChild(top);
    wrap.appendChild(stage);
    wrap.appendChild(answers);
    root.appendChild(wrap);

    var lastPrompt = '';
    function repeat() { KG.say(lastPrompt); }
    KG.tap(speaker, repeat);
    KG.tap(promptText, repeat);

    return {
      root: wrap,
      stage: stage,
      answers: answers,
      prompt: function (text, silent) {
        lastPrompt = text;
        promptText.textContent = text;
        if (!silent) KG.say(text);
      },
      clear: function () { stage.innerHTML = ''; answers.innerHTML = ''; }
    };
  };

  /* Gentle "wrong answer" feedback: wiggle, fade out, repeat the question. */
  KG.wrong = function (el, promptText) {
    KG.sfx.bad();
    el.classList.add('wrong');
    KG.say(KG.t('tryAgain') + ' ' + (promptText || ''));
  };
})();
