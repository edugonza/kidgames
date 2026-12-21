/* Lists every sentence the games can say, per language, for tools/voices.py.
   Loads js/i18n.js and the game files with a stand-in for the KG helpers,
   then builds the same texts the games build.

     node tools/phrases.js > /tmp/phrases.json

   Output: { "en": { "<key>": "<text to record>", ... }, ... }
   The key is how js/core.js looks a sentence up (see KG.voiceKey). */
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var FROG_MAX = 100; /* frog prompts and numbers are recorded up to this */
var COUNT_MAX = 10;
var ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/* Must match KG.voiceSplit / KG.voiceKey in js/core.js. */
function split(text) {
  return String(text).replace(/([.!?])\s+/g, '$1\u0001').split('\u0001');
}
function key(sentence) {
  return sentence.toLowerCase()
    .replace(/[¡¿"]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^\s+|\s+$/g, '')
    .replace(/[!.]+$/, '');
}

var KG = {
  data: {},
  GLITTER_KEYS: [],
  register: function () { },
  settings: {}
};
var sandbox = { window: {}, KG: KG, console: console };
sandbox.window.KG = KG;
vm.createContext(sandbox);
function load(f) { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f }); }

load('js/i18n.js');
var I18N = sandbox.window.KG_I18N;
fs.readdirSync(path.join(ROOT, 'js/games')).sort().forEach(function (f) {
  if (/\.js$/.test(f)) load('js/games/' + f);
});

function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }

var out = {};
Object.keys(I18N).forEach(function (lang) {
  var S = I18N[lang];
  function str(k) { return S[k] !== undefined ? S[k] : I18N.en[k]; }
  function t(k, vars) {
    var s = String(str(k));
    for (var v in vars || {}) s = s.split('{' + v + '}').join(vars[v]);
    return s;
  }
  function L(o) { return o[lang] !== undefined ? o[lang] : o.en; }

  var texts = [];
  function add(s) { texts.push(s); }
  function each(k) { [].concat(str(k)).forEach(add); }

  each('praise'); each('tryAgain');
  ['memoryPrompt', 'memorySize', 'memoryWin', 'wordsPrompt', 'saved', 'colourPick', 'copyBigger', 'colourDone'].forEach(function (k) { add(t(k)); });

  /* counting */
  KG.data.counting.forEach(function (th) { add(L(th)); });
  for (var n = 1; n <= COUNT_MAX; n++) { add(String(n)); add(t('countWin', { n: n })); }

  /* colours and shapes: the question, and "Red!" on a right answer */
  KG.data.colors.forEach(function (c) { add(t('colorPrompt', { x: L(c) })); add(cap(L(c)) + '!'); });
  KG.data.shapes.forEach(function (c) { add(t('shapePrompt', { x: L(c) })); add(cap(L(c)) + '!'); });

  /* letters and writing */
  var words = KG.letterWords[lang] || KG.letterWords.en;
  ALPHABET.forEach(function (x) {
    add(t('letterPrompt', { x: x }));
    add(t('tracePrompt', { x: x }));
    add(t('copyPrompt', { x: x }));
    if (words[x]) add(t('letterWin', { x: x, w: words[x][1] }));
    else add(x + '!');
  });

  /* memory, words, colouring */
  KG.data.animals.forEach(function (a) { add(L(a)); });
  KG.data.words.forEach(function (w) { add(L(w)); add(L(w) + '?'); });
  KG.data.pictures.forEach(function (p) { add(cap(L(p)) + '!'); });

  /* music: song titles (the prompt), the intro, and the song prompts */
  ['musicPrompt', 'songPrompt', 'songDone'].forEach(function (k) { add(t(k)); });
  KG.data.songs.forEach(function (sg) { add(L(sg)); add(t('songIntro', { x: L(sg) })); });

  /* frog */
  for (var f = 0; f <= FROG_MAX; f++) { add(t('frogPrompt', { n: f })); add(String(f)); }

  var map = {};
  texts.forEach(function (text) {
    split(text).forEach(function (s) {
      var k = key(s);
      if (k && !map[k]) map[k] = s.replace(/^\s+|\s+$/g, '');
    });
  });
  out[lang] = map;
});

process.stdout.write(JSON.stringify(out, null, 1) + '\n');
