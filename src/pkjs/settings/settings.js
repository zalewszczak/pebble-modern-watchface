// Local settings storage.
//
// The phone app is shared by every watch the user owns, but a Pebble Time 2, a Pebble Round 2 and the black and
// white watches have very different screens, so their look is stored separately: a "visual" setting is saved
// under its own name plus the platform suffix ('' for emery, '_R' for gabbro, '_BW' for diorite/flint; see
// platform.js). Preferences that belong to the user rather than to a screen (location, weather source, units,
// update schedule, step goal, vibration, plugins, debug) are shared by all watches.
var platform = require('../platform');

// Keys that stay the same on every platform (anything else starting with CONFIG_ or SCHEDULE_ is per platform).
var SHARED = /^CONFIG_(AUTO_LOC|LAT|LON|LOCATION_NAME|WEATHER_SOURCE|UPDATE_MINS|LOC_[A-Z_]+|TEMP_UNIT|WIND_SPEED_UNIT|AQI_UNIT|ALTITUDE_UNIT|STEP_GOAL|PLUGIN_SLOTS|HOURLY_VIBE_[A-Z_]+|BT_LOST_VIBE|BT_LOST_BEEP|BEEP_VOLUME|BATTERY_SAVER_ENABLED|DEBUG_[A-Z_]+|TEST_[A-Z_]+|DRAW_DEBUG)$/;

function isScoped(key) {
  return platform.suffix !== '' && /^(CONFIG_|SCHEDULE_)/.test(key) && !SHARED.test(key);
}
function scopedKey(key) { return isScoped(key) ? key + platform.suffix : key; }

// Each platform starts from blank defaults: nothing is copied over from the settings of another watch (a first
// start on round or B&W used to take a copy of the Time 2 settings; that is gone on purpose).

function getRaw(key) {
  return localStorage.getItem(scopedKey(key));
}

function getSetting(key, fallback) {
  var v = getRaw(key);
  return (v === null || v === undefined || v === '') ? fallback : v;
}

function setSetting(key, value) {
  if (value === null || value === undefined) return;
  localStorage.setItem(scopedKey(key), value);
}

function removeSetting(key) {
  localStorage.removeItem(scopedKey(key));
}

module.exports = {
  getSetting: getSetting,
  setSetting: setSetting,
  getRaw: getRaw,
  removeSetting: removeSetting,
  scopedKey: scopedKey,
  isScoped: isScoped
};
