// Hand-authored, NOT generated -- fill in each numbered slot yourself.
// One table per platform shape so the example styles can be tuned independently:
//   square = Pebble Time 2 (emery), round = Pebble Round 2 (gabbro), legacy = the 144x168 black and white
//   watches (flint, diorite). Slot n here pairs with example-style-images (same slot number per shape).
// The three tables started out identical. They live in example-styles/<shape>.js; only the one for this watch is
// loaded (the other two would only take phone memory).
var platform = require('./platform');

// A style should describe the whole look: settings an example does not mention take the page's default instead of
// keeping whatever the previous style left behind (background source, icon rows, animation, grid colours...).
var DEFAULTS = require('./example-style-defaults.json');
function withDefaults(presets) {
  Object.keys(presets).forEach(function (n) {
    var p = presets[n].preset;
    if (!p) return;
    Object.keys(DEFAULTS).forEach(function (k) { if (!(k in p)) p[k] = DEFAULTS[k]; });
  });
  return presets;
}

module.exports = platform.round ? withDefaults(require('./example-styles/round')) : (platform.compact ? require('./example-styles/legacy') : withDefaults(require('./example-styles/square')));
