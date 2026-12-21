/* Frog jump: the frog (seen from above) hops up a lake of lily pads.
   Each row has one pad with the next number in the sequence 0, 1, 2, ...
   Row r shows random numbers between max(0, r-10) and r+10.
   Right pad: the frog jumps and the lake scrolls.
   Wrong pad: the frog jumps, sinks with the pad, and pops back to try again. */
(function () {
  'use strict';

  /* Top-down frog, facing up. */
  var FROG_SVG =
    '<svg viewBox="0 0 100 100" class="frog-svg">' +
    '<g fill="#43a047" stroke="#1b5e20" stroke-width="2.5">' +
    '<ellipse cx="22" cy="76" rx="8" ry="19" transform="rotate(40 22 76)"/>' +
    '<ellipse cx="78" cy="76" rx="8" ry="19" transform="rotate(-40 78 76)"/>' +
    '<ellipse cx="26" cy="40" rx="5" ry="12" transform="rotate(-45 26 40)"/>' +
    '<ellipse cx="74" cy="40" rx="5" ry="12" transform="rotate(45 74 40)"/>' +
    '<circle cx="9" cy="89" r="4"/><circle cx="91" cy="89" r="4"/>' +
    '<circle cx="16" cy="31" r="3"/><circle cx="84" cy="31" r="3"/>' +
    '<ellipse cx="50" cy="55" rx="25" ry="31" fill="#66bb6a"/>' +
    '</g>' +
    '<ellipse cx="44" cy="62" rx="5" ry="4" fill="#388e3c"/>' +
    '<ellipse cx="57" cy="70" rx="4" ry="3" fill="#388e3c"/>' +
    '<ellipse cx="54" cy="52" rx="3" ry="2.5" fill="#388e3c"/>' +
    '<circle cx="37" cy="30" r="10" fill="#81c784" stroke="#1b5e20" stroke-width="2.5"/>' +
    '<circle cx="63" cy="30" r="10" fill="#81c784" stroke="#1b5e20" stroke-width="2.5"/>' +
    '<circle cx="37" cy="27" r="5" fill="#111"/><circle cx="63" cy="27" r="5" fill="#111"/>' +
    '<circle cx="35.5" cy="25.5" r="1.6" fill="#fff"/><circle cx="61.5" cy="25.5" r="1.6" fill="#fff"/>' +
    '</svg>';

  /* Water lily flower, seen from above: two rings of pointed petals around a
     yellow centre. Pink or white, turned by `angle`. Just decoration. */
  var FLOWER_COLOURS = [
    ['#f8bbd0', '#ec407a', '#f48fb1', '#d81b60'],  /* pink */
    ['#ffffff', '#f48fb1', '#fce4ec', '#ec407a']   /* white with pink */
  ];
  function flowerSvg(angle, colours) {
    var outer = '', inner = '';
    for (var i = 0; i < 8; i++) {
      outer += '<path d="M50,50 C39,36 43,15 50,5 C57,15 61,36 50,50 Z" transform="rotate(' + (i * 45) + ' 50 50)"/>';
      inner += '<path d="M50,50 C43,40 45,25 50,17 C55,25 57,40 50,50 Z" transform="rotate(' + (22.5 + i * 45) + ' 50 50)"/>';
    }
    return '<svg viewBox="0 0 100 100" class="flower-svg">' +
      '<circle cx="52" cy="56" r="34" fill="rgba(0,40,80,0.22)"/>' +
      '<g transform="rotate(' + angle + ' 50 50)">' +
      '<g fill="' + colours[0] + '" stroke="' + colours[1] + '" stroke-width="1.5" stroke-linejoin="round">' + outer + '</g>' +
      '<g fill="' + colours[2] + '" stroke="' + colours[3] + '" stroke-width="1.3" stroke-linejoin="round">' + inner + '</g>' +
      '<circle cx="50" cy="50" r="8" fill="#fdd835" stroke="#f9a825" stroke-width="1.5"/>' +
      '<g fill="#f57f17"><circle cx="47" cy="48" r="1.4"/><circle cx="53" cy="47" r="1.4"/><circle cx="51" cy="53" r="1.4"/><circle cx="46" cy="53" r="1.2"/><circle cx="55" cy="52" r="1.2"/></g>' +
      '</g></svg>';
  }
  var FLOWER_CHANCE = 0.3; /* rows that try to get a flower (if there's room) */

  /* Lily pad: a circle with the typical notch, plus veins. The pad is turned
     by `angle`; its shadow (a copy of the shape) is turned back so it always
     falls straight down. A plain shape: drop-shadow filters are slow on old iPads. */
  var PAD_SHAPE = 'M50,50 L69.4,8.3 A46,46 0 1,1 50,4 Z';
  function padSvg(angle) {
    return '<svg viewBox="-4 -4 108 108" class="pad-svg">' +
    '<path d="' + PAD_SHAPE + '" fill="rgba(0,40,80,0.3)" transform="rotate(' + (-angle) + ' 50 50) translate(1.5 4) rotate(' + angle + ' 50 50)"/>' +
    '<path d="' + PAD_SHAPE + '" fill="#7cb342" stroke="#33691e" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<g stroke="#558b2f" stroke-width="1.6" stroke-linecap="round" opacity="0.7">' +
    '<line x1="50" y1="50" x2="92" y2="40"/><line x1="50" y1="50" x2="88" y2="72"/>' +
    '<line x1="50" y1="50" x2="66" y2="93"/><line x1="50" y1="50" x2="32" y2="92"/>' +
    '<line x1="50" y1="50" x2="9" y2="70"/><line x1="50" y1="50" x2="7" y2="40"/>' +
    '<line x1="50" y1="50" x2="24" y2="13"/>' +
    '</g></svg>';
  }

  function setTransform(el, value) {
    el.style.webkitTransform = value;
    el.style.transform = value;
  }

  KG.register({
    id: 'frog',
    icon: '🐸',
    badge: '0 1 2',
    color: '#4db6ac',
    start: function (s) {
      var lake = KG.el('div', 'lake');
      var world = KG.el('div', 'lake-world');
      lake.appendChild(world);
      s.stage.appendChild(lake);

      /* frog (slides to a pad) > body (hops, sinks) > rot (turns) > picture.
         Everything moves with transforms, which old iPads animate smoothly. */
      var frog = KG.el('div', 'frog');
      var frogBody = KG.el('div', 'frog-body');
      var frogRot = KG.el('div', 'frog-rot');
      frogRot.innerHTML = FROG_SVG;
      frogBody.appendChild(frogRot);
      frog.appendChild(frogBody);
      world.appendChild(frog);

      var rows = [];       /* rows[r] = { pads: [...], ripple: el } */
      var current = 0;     /* row the frog is on (= the number it is on) */
      var frogPad = null;
      var busy = false;
      var jumps = 0;
      var W, H, rowH, padD, cols, visible;

      function question() { return KG.t('frogPrompt', { n: current }); }

      /* ---------- sizes, based on the screen ---------- */
      function measure() {
        W = lake.clientWidth;
        H = lake.clientHeight;
        var vmin = Math.min(window.innerWidth, window.innerHeight) / 100;
        visible = Math.max(4, Math.floor(H / (vmin * 22))); /* rows on screen */
        rowH = H / visible;
        padD = Math.min(rowH * 0.86, vmin * 24);
        cols = Math.max(3, Math.min(6, Math.floor(W / (padD * 1.25))));
      }

      /* ---------- building rows ---------- */
      function makeRow(r) {
        var pads = [];
        if (r === 0) {
          pads.push({ r: 0, n: 0, fx: 0.5 });
        } else {
          var k = KG.randInt(Math.min(3, cols), cols);
          var lo = Math.max(0, r - 10);
          var hi = r + 10;
          var nums = [r];
          while (nums.length < k) {
            var x = KG.randInt(lo, hi);
            if (nums.indexOf(x) < 0) nums.push(x);
          }
          nums = KG.shuffle(nums);
          var slots = [];
          for (var c = 0; c < cols; c++) slots.push(c);
          slots = KG.sample(slots, k).sort(function (a, b) { return a - b; });
          for (var i = 0; i < k; i++) {
            var jitter = (Math.random() - 0.5) * 0.35;
            pads.push({ r: r, n: nums[i], fx: (slots[i] + 0.5 + jitter) / cols });
          }
        }
        pads.forEach(function (p) {
          var el = KG.el('div', 'pad');
          var svgWrap = KG.el('div', 'pad-rot');
          var angle = KG.randInt(0, 359);
          svgWrap.innerHTML = padSvg(angle);
          setTransform(svgWrap, 'rotate(' + angle + 'deg)');
          el.appendChild(svgWrap);
          p.label = KG.el('div', 'pad-num', p.n);
          el.appendChild(p.label);
          KG.tap(el, function () { onPad(p); });
          world.insertBefore(el, frog); /* frog stays on top */
          p.el = el;
        });
        /* now and then a flower: in this row, or between it and the row
           below, wherever it stays clear of every pad around it */
        var flower = null;
        if (r > 0 && Math.random() < FLOWER_CHANCE) {
          var size = 0.42 + Math.random() * 0.14;
          var spots = [];
          var near = pads.concat(rows[r - 1] ? rows[r - 1].pads : []);
          for (var xi = 0; xi < 12; xi++) {
            [0.5, 0].forEach(function (fy) {
              var x = (xi + 0.5) / 12 * W, y = (r + fy) * rowH;
              var clear = near.every(function (p) {
                var c = { x: Math.max(4, Math.min(W - padD - 4, p.fx * W - padD / 2)) + padD / 2, y: (p.r + 0.5) * rowH };
                var dx = c.x - x, dy = c.y - y;
                return Math.sqrt(dx * dx + dy * dy) > padD * (0.5 + size / 2) + 4;
              });
              if (clear && x > padD * size / 2 + 4 && x < W - padD * size / 2 - 4) spots.push({ fx: x / W, fy: fy });
            });
          }
          if (spots.length) {
            var spot = KG.pick(spots);
            flower = { el: KG.el('div', 'flower'), fx: spot.fx, fy: spot.fy, size: size };
            flower.el.innerHTML = flowerSvg(KG.randInt(0, 44), KG.pick(FLOWER_COLOURS));
            world.insertBefore(flower.el, frog);
          }
        }
        var ripple = KG.el('div', 'ripple');
        ripple.style.animationDelay = ripple.style.webkitAnimationDelay = (Math.random() * 3) + 's';
        world.insertBefore(ripple, world.firstChild);
        rows[r] = { pads: pads, ripple: ripple, flower: flower, rx: Math.random(), size: 0.5 + Math.random() * 0.6 };
        layoutRow(r);
      }

      function ensureRows() {
        /* one row more than fits, so the row that scrolls in already exists */
        for (var r = 0; r <= current + visible + 1; r++) {
          if (!rows[r]) makeRow(r);
        }
        /* drop rows that scrolled away */
        for (var o = 0; o < current - 1; o++) {
          if (rows[o]) {
            rows[o].pads.forEach(function (p) { if (p.el.parentNode) p.el.parentNode.removeChild(p.el); });
            if (rows[o].ripple.parentNode) rows[o].ripple.parentNode.removeChild(rows[o].ripple);
            if (rows[o].flower && rows[o].flower.el.parentNode) rows[o].flower.el.parentNode.removeChild(rows[o].flower.el);
            rows[o] = null;
          }
        }
      }

      /* ---------- positioning ---------- */
      function padLeft(p) {
        var left = p.fx * W - padD / 2;
        return Math.max(4, Math.min(W - padD - 4, left));
      }
      function padCenter(p) {
        return { x: padLeft(p) + padD / 2, y: p.r * rowH + rowH / 2 };
      }

      function placeFrog(p) {
        var c = padCenter(p);
        var f = padD * 0.66;
        frog.style.width = f + 'px';
        frog.style.height = f + 'px';
        setTransform(frog, 'translate3d(' + (c.x - f / 2) + 'px,' + (f / 2 - c.y) + 'px,0)');
      }

      function scrollWorld() {
        setTransform(world, 'translate3d(0,' + (current * rowH) + 'px,0)');
      }

      function layoutRow(r) {
        var row = rows[r];
        if (!row) return;
        row.pads.forEach(function (p) {
          p.el.style.width = padD + 'px';
          p.el.style.height = padD + 'px';
          p.el.style.left = padLeft(p) + 'px';
          p.el.style.bottom = (p.r * rowH + (rowH - padD) / 2) + 'px';
          p.label.style.fontSize = (padD * 0.38) + 'px';
          p.label.style.lineHeight = padD + 'px';
        });
        var rs = padD * row.size;
        row.ripple.style.width = rs + 'px';
        row.ripple.style.height = rs * 0.6 + 'px';
        row.ripple.style.left = (row.rx * (W - rs)) + 'px';
        row.ripple.style.bottom = (r * rowH + rowH * 0.05) + 'px';
        if (row.flower) {
          var fs = padD * row.flower.size;
          row.flower.el.style.width = row.flower.el.style.height = fs + 'px';
          row.flower.el.style.left = (row.flower.fx * W - fs / 2) + 'px';
          row.flower.el.style.bottom = ((r + row.flower.fy) * rowH - fs / 2) + 'px';
        }
      }

      function layout() {
        for (var r = 0; r < rows.length; r++) layoutRow(r);
        if (frogPad) placeFrog(frogPad);
        scrollWorld();
      }

      function relayout() {
        lake.classList.add('no-anim');
        measure();
        ensureRows(); /* a taller screen shows more rows */
        layout();
        void lake.offsetWidth;
        lake.classList.remove('no-anim');
      }

      /* ---------- jumping ---------- */
      function hop(to, done) {
        var a = padCenter(frogPad);
        var b = padCenter(to);
        var angle = Math.atan2(b.x - a.x, b.y - a.y) * 180 / Math.PI;
        setTransform(frogRot, 'rotate(' + angle + 'deg)');
        frogBody.classList.remove('hop');
        void frogBody.offsetWidth; /* restart the hop animation */
        frogBody.classList.add('hop');
        KG.sfx.flip();
        placeFrog(to);
        KG.later(done, 450);
      }

      function splashAt(p) {
        var c = padCenter(p);
        var sp = KG.el('div', 'splash');
        sp.style.width = sp.style.height = padD + 'px';
        sp.style.left = (c.x - padD / 2) + 'px';
        sp.style.bottom = (c.y - padD / 2) + 'px';
        world.appendChild(sp);
        setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 1000);
      }

      function onPad(p) {
        if (busy) return;
        if (p.r !== current + 1) {
          /* tapped the pad it's on, or a row further away: just repeat the question */
          if (p.r !== current) KG.say(question());
          return;
        }
        busy = true;
        hop(p, function () {
          if (p.n === p.r) correct(p); else sink(p);
        });
      }

      function correct(p) {
        current = p.r;
        frogPad = p;
        jumps++;
        /* the other pads in this row lose their numbers */
        rows[p.r].pads.forEach(function (other) {
          if (other !== p) other.el.classList.add('blank');
        });
        scrollWorld(); /* rows are added after the scroll, not during it */
        s.prompt(question(), true);
        if (jumps % 5 === 0) {
          KG.win(p.n + '! ' + KG.t('praise'));
        } else {
          KG.sfx.match();
          KG.say(String(p.n));
        }
        KG.later(function () { ensureRows(); busy = false; }, 480);
      }

      function sink(p) {
        KG.sfx.bad();
        splashAt(p);
        p.el.classList.add('sink');
        frogBody.classList.add('sink');
        KG.say(KG.t('tryAgain') + ' ' + question());
        KG.later(function () {
          /* the wrong pad is gone for good; the frog pops back */
          var row = rows[p.r];
          if (row) row.pads.splice(row.pads.indexOf(p), 1);
          if (p.el.parentNode) p.el.parentNode.removeChild(p.el);

          frog.classList.add('no-anim');
          frogBody.classList.remove('sink');
          frogBody.classList.remove('hop');
          setTransform(frogRot, 'rotate(0deg)');
          placeFrog(frogPad);
          void frog.offsetWidth;
          frog.classList.remove('no-anim');
          frogBody.classList.add('respawn');
          KG.later(function () { frogBody.classList.remove('respawn'); busy = false; }, 500);
        }, 1400);
      }

      /* ---------- start ---------- */
      measure();
      ensureRows();
      frogPad = rows[0].pads[0];
      relayout();
      s.prompt(question());

      window.addEventListener('resize', relayout, false);
      return {
        destroy: function () { window.removeEventListener('resize', relayout, false); }
      };
    }
  });
})();
