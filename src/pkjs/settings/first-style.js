// A watch (platform) that has no saved look yet starts with the first example style of its shape (slot 1 of
// example-style-presets.js, which is part of the phone code, so no download is needed) instead of a bare default. Runs once per platform: the marker is stored per
// platform, so a Time 2 owner who later adds a round or black and white watch gets that watch's first style too,
// and settings that already exist are never replaced.
var settings = require('./settings');
var platform = require('../platform');
var presets = require('../example-style-presets');
var scheduledStyle = require('../scheduled-style');

var DONE_KEY = 'CONFIG_FIRST_STYLE_DONE';
// Any of these being stored means the user has set this watch up already (same probe as the first start).
var PROBE_KEYS = ['CONFIG_CUSTOM_BG', 'CONFIG_BIG_ANALOG_MARKER_STYLE', 'CONFIG_HAND_HOUR_STYLE', 'CONFIG_UPPER_MIDDLE_LINE1_CONTENT_ANALOG'];

function shapeFolder() { return platform.round ? 'round' : (platform.bw ? 'legacy' : 'square'); }
function alreadySetUp() {
  try {
    return PROBE_KEYS.some(function (k) { var v = settings.getRaw(k); return v !== null && v !== undefined; });
  } catch (e) { return true; }
}

var PENDING_KEY = 'CONFIG_FIRST_STYLE_PENDING';

// Called once when the phone app starts, BEFORE the first-start defaults are stored (which would make a fresh
// watch look set up): a platform without a saved look is flagged as waiting for its style; one with a look is
// flagged as done. The flag survives restarts, so a failed download is retried.
function init() {
  try {
    if (settings.getRaw(DONE_KEY) === '1' || settings.getRaw(PENDING_KEY) === '1') return;
    if (alreadySetUp()) settings.setSetting(DONE_KEY, '1');
    else settings.setSetting(PENDING_KEY, '1');
  } catch (e) { }
}

function pending() {
  try { return settings.getRaw(DONE_KEY) !== '1' && settings.getRaw(PENDING_KEY) === '1'; } catch (e) { return false; }
}

// done(applied): applied is true when the style was stored.
function run(done, presetTable) {
  if (!pending()) { done(false); return; }
  var entry = (presetTable || presets)['1'];
  var preset = entry && entry.preset;
  if (!preset) { done(false); return; }
  scheduledStyle.applyPreset(preset);
  settings.setSetting(DONE_KEY, '1');
  settings.removeSetting(PENDING_KEY);
  console.log('modern: first start on this watch - applied example style 1 (' + shapeFolder() + ')');
  done(true);
}

module.exports = { init: init, run: run, pending: pending, DONE_KEY: DONE_KEY };
