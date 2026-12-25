// Bitmap indices styles that no longer ship inside the watchface. They live in the GitHub folder
// resources/extras/<round|square|legacy>/indices (the "Downloaded" indices) under the file names below, which are
// the names the PNGs had inside the app. A watch that still has one of these styles selected gets the downloaded
// copy instead (see bg-image/moved-indices.js), so the dial looks the same as before.
var platform = require('../platform');

// style id -> { file, title } ; titles that differ per platform are in TITLES
var MOVED = {
  '6': { file: 'bell_background.png', title: 'Bell' },
  '7': { file: 'fancy_background.png', title: 'Fancy' },
  '11': { file: 'modern_bold_background.png', title: 'Modern Bold' },
  '12': { file: 'modern_f_background.png', title: 'Modern F' },
  '13': { file: 'modern_h_background.png', title: 'Modern H' },
  '14': { file: 'modern_p_background.png', title: 'Modern P' },
  '15': { file: 'modern_pr_background.png', title: 'Modern P Round' },
  '16': { file: 'modern_s_background.png', title: 'Modern S' },
  '17': { file: 'modern_w_background.png', title: 'Modern W' },
  '18': { file: 'modern_wr_background.png', title: 'Modern W Round' },
  '19': { file: 'roman_background.png', title: 'Roman' }
};
// Round: Modern (3), Bell (6) and Modern Bold (11) stay inside the app; Simple (4) and Tally (5) are downloaded instead.
if (platform.round) {
  delete MOVED['6']; delete MOVED['11'];
  MOVED['4'] = { file: 'shadow_background.png', title: 'Simple' };
  MOVED['5'] = { file: 'tally_background.png', title: 'Tally' };
}
var TITLES = platform.round
  ? { '12': 'Roman Tall', '13': 'Bebas', '16': 'Segments', '18': 'Speed' }
  : (platform.compact ? { '11': 'Rays', '12': 'Heavy', '13': 'Classy', '15': 'Squared', '16': 'Maurice', '17': 'Quickie', '18': 'Speed' } : {});

// The B&W watches keep every bitmap style inside the app (they have no downloaded indices), so nothing moved there.
function lookup(id) { return (!platform.compact && MOVED.hasOwnProperty(String(id))) ? MOVED[String(id)] : null; }
function isMoved(id) { return !!lookup(id); }
function titleOf(id) { var m = lookup(id); return m ? (TITLES[String(id)] || m.title) : ''; }

module.exports = { MOVED: MOVED, lookup: lookup, isMoved: isMoved, titleOf: titleOf };
