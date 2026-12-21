/* Home screen, grown-up settings, offline setup. */
(function () {
  'use strict';

  var S = KG.settings;
  var onHome = false;      /* the home screen is showing */
  var updateReady = false; /* a new version has been downloaded */
  var installSlot = null;  /* home screen spot for the "install the app" bar */

  /* ------------------------------------------------------------------ */
  /* Home                                                                */
  /* ------------------------------------------------------------------ */
  KG.goHome = function () {
    KG.show(function (root) {
      var wrap = KG.el('div', 'screen home');

      var top = KG.el('div', 'home-top');
      top.appendChild(KG.el('h1', 'home-title', KG.t('appTitle')));
      var stars = KG.el('div', 'stars');
      stars.appendChild(KG.el('span', 'star-icon', '⭐'));
      stars.appendChild(KG.el('span', 'star-count', S.stars));
      top.appendChild(stars);
      wrap.appendChild(top);
      installSlot = KG.el('div', 'install-slot');
      wrap.appendChild(installSlot);
      refreshInstall();

      var grid = KG.el('div', 'tiles');
      KG.games.forEach(function (game) {
        var tile = KG.el('div', 'tile');
        tile.style.backgroundColor = game.color;
        tile.appendChild(KG.el('div', 'tile-icon', game.icon));
        tile.appendChild(KG.el('div', 'tile-badge', game.badge));
        KG.tap(tile, function () {
          KG.sfx.tap();
          KG.startGame(game.id);
        });
        grid.appendChild(tile);
      });
      wrap.appendChild(grid);

      var gear = KG.el('button', 'gear-btn', '⚙️');
      longPress(gear, 1500, openSettings);
      wrap.appendChild(gear);
      wrap.appendChild(KG.el('div', 'gear-hint', KG.t('hold')));
      if (window.KG_VERSION) wrap.appendChild(KG.el('div', 'home-version', versionText()));

      root.appendChild(wrap);
      onHome = true;
      if (updateReady) reloadForUpdate();
      return { destroy: function () { onHome = false; installSlot = null; } };
    });
  };

  /* ------------------------------------------------------------------ */
  /* "Install the app" hint, only when running in a browser tab.         */
  /* Chrome, Edge and Samsung Internet let a button open their own       */
  /* install dialog (beforeinstallprompt); Safari and Firefox don't, so  */
  /* there the bar shows the steps instead.                               */
  /* ------------------------------------------------------------------ */
  var installEvent = null, installedNow = false;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); /* our own bar replaces Chrome's mini-infobar */
    installEvent = e;
    refreshInstall();
  });
  window.addEventListener('appinstalled', function () {
    installedNow = true;
    installEvent = null;
    refreshInstall();
  });

  function isInstalled() {
    if (installedNow || navigator.standalone) return true; /* navigator.standalone: iOS */
    if (!window.matchMedia) return false;
    return ['standalone', 'fullscreen', 'minimal-ui'].some(function (m) {
      return window.matchMedia('(display-mode: ' + m + ')').matches;
    });
  }

  /* 'button', the browser's steps ('ios', 'mac', 'firefox'), or null */
  function installMode() {
    if (isInstalled()) return null;
    if (installEvent) return 'button';
    var ua = navigator.userAgent;
    if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Android/.test(ua) && /Firefox\//.test(ua)) return 'firefox';
    var safari = /Version\/(\d+)[^ ]* Safari\//.exec(ua);
    if (/Macintosh/.test(ua) && safari && +safari[1] >= 17 && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua)) return 'mac';
    return null; /* e.g. desktop Firefox: can't install */
  }

  function installBar(closable) {
    var mode = installMode();
    if (!mode) return null;
    var bar = KG.el('div', 'install-bar' + (closable ? '' : ' in-panel'));
    var text = KG.el('div', 'install-text', '\ud83d\udcf2 ' + KG.t('installWhy') + (mode === 'button' ? '' :
      ' ' + KG.t({ ios: 'installIos', mac: 'installMac', firefox: 'installFirefox' }[mode])));
    bar.appendChild(text);
    if (mode === 'button') {
      var btn = KG.el('button', 'install-btn', KG.t('install'));
      KG.tap(btn, function () {
        var e = installEvent;
        if (!e) return;
        installEvent = null; /* each event can open the dialog only once */
        e.prompt();
        if (e.userChoice) e.userChoice.then(function (c) { if (c.outcome === 'accepted') installedNow = true; refreshInstall(); });
        refreshInstall();
      });
      bar.appendChild(btn);
    }
    if (closable) {
      var x = KG.el('button', 'install-close', '\u2715');
      KG.tap(x, function () { S.installHidden = true; KG.save(); refreshInstall(); });
      bar.appendChild(x);
    }
    return bar;
  }

  function refreshInstall() {
    if (!installSlot) return;
    installSlot.innerHTML = '';
    var bar = S.installHidden ? null : installBar(true);
    if (bar) installSlot.appendChild(bar);
  }

  /* "Version 15 · 21 Dec 2026 · 9fe4926", from js/version.js (tools/build.py) */
  function versionText() {
    var v = window.KG_VERSION;
    var d = new Date(v.date + 'T12:00:00'), date = v.date;
    try {
      if (!isNaN(d.getTime())) date = d.toLocaleDateString(S.lang, { day: 'numeric', month: 'short', year: 'numeric' });
    } catch (e) { /* old browsers: keep 2026-12-21 */ }
    return KG.t('version') + ' ' + v.n + ' \u00b7 ' + date + ' \u00b7 ' + v.sha;
  }

  /* Hold for `ms` to trigger – keeps little fingers out of the settings. */
  function longPress(el, ms, fn) {
    var timer = null;
    function start(e) {
      if (e && e.cancelable) e.preventDefault();
      el.classList.add('holding');
      timer = setTimeout(function () { el.classList.remove('holding'); timer = null; fn(); }, ms);
    }
    function stop() {
      el.classList.remove('holding');
      if (timer) { clearTimeout(timer); timer = null; }
    }
    el.addEventListener('touchstart', start, false);
    el.addEventListener('touchend', stop, false);
    el.addEventListener('touchcancel', stop, false);
    el.addEventListener('mousedown', start, false);
    el.addEventListener('mouseup', stop, false);
    el.addEventListener('mouseleave', stop, false);
  }

  /* ------------------------------------------------------------------ */
  /* Settings                                                            */
  /* ------------------------------------------------------------------ */
  function openSettings() {
    var overlay = KG.el('div', 'overlay');
    var panel = KG.el('div', 'panel');
    overlay.appendChild(panel);

    function render() {
      panel.innerHTML = '';
      panel.appendChild(KG.el('h2', null, KG.t('settings')));

      var langs = [];
      for (var code in window.KG_I18N) {
        if (window.KG_I18N.hasOwnProperty(code)) langs.push([code, window.KG_I18N[code].name]);
      }
      row(KG.t('language'), langs, S.lang, function (v) { S.lang = v; document.documentElement.lang = v; });
      row(KG.t('voice'), [[true, KG.t('on')], [false, KG.t('off')]], S.voice, function (v) { S.voice = v; });
      voiceRow();
      row(KG.t('sounds'), [[true, KG.t('on')], [false, KG.t('off')]], S.sound, function (v) { S.sound = v; });

      var starRow = KG.el('div', 'row');
      starRow.appendChild(KG.el('div', 'row-label', KG.t('stars') + ': ' + S.stars));
      var reset = KG.el('button', 'opt', KG.t('reset'));
      KG.tap(reset, function () { S.stars = 0; S.levels = {}; KG.save(); render(); });
      starRow.appendChild(reset);
      panel.appendChild(starRow);

      var inst = installBar(false); /* still here after the home bar's × */
      if (inst) panel.appendChild(inst);

      var close = KG.el('button', 'opt close', KG.t('close'));
      KG.tap(close, function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        KG.goHome();
      });
      panel.appendChild(close);
      if (window.KG_VERSION) panel.appendChild(KG.el('div', 'version', versionText()));
    }

    /* Which voice will speak, plus a test button: helps a grown-up see
       whether the device has a voice for the chosen language. */
    function voiceRow() {
      var info = KG.voiceInfo();
      var r = KG.el('div', 'row voice-info');
      var txt = KG.hasRecordedVoice() ? '\u2705 ' + KG.t('recVoice')
        : info.voice ? '\u2705 ' + info.voice.name + ' (' + info.voice.lang + ')'
        : '\u26a0\ufe0f ' + KG.t('noVoice') + ' (' + KG.strings().tts + ')';
      r.appendChild(KG.el('div', 'row-label', txt));
      var test = KG.el('button', 'opt', '\ud83d\udd0a');
      KG.tap(test, function () {
        var was = S.voice;
        S.voice = true;
        KG.say(KG.pick(KG.strings().praise));
        S.voice = was;
      });
      r.appendChild(test);
      panel.appendChild(r);
    }

    function row(label, options, value, set) {
      var r = KG.el('div', 'row');
      r.appendChild(KG.el('div', 'row-label', label));
      options.forEach(function (o) {
        var b = KG.el('button', 'opt' + (o[0] === value ? ' selected' : ''), o[1]);
        KG.tap(b, function () { set(o[0]); KG.save(); render(); });
        r.appendChild(b);
      });
      panel.appendChild(r);
    }

    render();
    /* voices can load a moment later: refresh while the panel is open */
    KG.onVoices = function () { if (overlay.parentNode) render(); else KG.onVoices = null; };
    document.body.appendChild(overlay);
  }

  /* ------------------------------------------------------------------ */
  /* Touch niceties                                                      */
  /* ------------------------------------------------------------------ */
  /* No rubber-band scrolling or pinch zoom while playing. */
  document.addEventListener('touchmove', function (e) {
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, false);

  /* Swallow the back button / back gesture (Android, desktop), which would
     otherwise leave the app. A spare history entry sits on top; going back
     just uses it up and we put a new one back. Chrome ignores entries added
     without a tap when going back, so the reliable one is added during a tap. */
  if (window.history && history.pushState) {
    var backGuard = false; /* a guard entry added during a tap is on top */
    var armBack = function () {
      if (backGuard) return;
      try { history.pushState({ kgGuard: 1 }, ''); backGuard = true; } catch (e) { }
    };
    document.addEventListener('touchend', armBack, true);
    document.addEventListener('click', armBack, true);
    window.addEventListener('popstate', function () {
      backGuard = false;
      try { history.pushState({ kgGuard: 1 }, ''); } catch (e) { }
    }, false);
  }

  /* Stop talking when the app goes to the background. */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) KG.hush();
  }, false);

  /* ------------------------------------------------------------------ */
  /* Offline support                                                     */
  /* ------------------------------------------------------------------ */
  /* iOS 11.3+: service worker. Older iOS: the AppCache manifest in index.html.
     The app always starts from the saved copy, and a new version downloads in
     the background. Once it's ready, reload into it, but only on the home
     screen (now, or the next time it's shown) so a game is never cut off. */
  function reloadForUpdate() {
    if (document.querySelector('.overlay')) return; /* settings open: wait until they close */
    var last = 0;
    try { last = +sessionStorage.getItem('kidgames-reloaded') || 0; } catch (e) { }
    if (Date.now() - last < 15000) return; /* never loop */
    try { sessionStorage.setItem('kidgames-reloaded', String(Date.now())); } catch (e) { }
    location.reload();
  }
  function newVersionReady() {
    updateReady = true;
    if (onHome) reloadForUpdate();
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    /* the very first install also "changes" the controller: that's no update */
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (hadController) newVersionReady();
      hadController = true;
    });
    navigator.serviceWorker.register('sw.js').catch(function () { });
  }
  if (window.applicationCache) {
    window.applicationCache.addEventListener('updateready', function () {
      try { window.applicationCache.swapCache(); } catch (e) { }
      newVersionReady();
    }, false);
  }

  document.documentElement.lang = S.lang;
  KG.goHome();
})();
