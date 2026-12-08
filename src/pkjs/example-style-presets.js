// Hand-authored, NOT generated -- fill in each numbered slot yourself.
// One table per platform shape so the example styles can be tuned independently:
//   square = Pebble Time 2 (emery), round = Pebble Round 2 (gabbro), legacy = the 144x168 black and white
//   watches (flint, diorite). Slot n here pairs with example-style-images (same slot number per shape).
// The three tables started out identical. They live in example-styles/<shape>.js; only the one for this watch is
// loaded (the other two would only take phone memory).
var platform = require('./platform');

module.exports = platform.round ? require('./example-styles/round') : (platform.bw ? require('./example-styles/legacy') : require('./example-styles/square'));
