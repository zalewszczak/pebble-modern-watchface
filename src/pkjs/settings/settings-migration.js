// Runs once during PKJS startup to migrate saved settings and cached data.
var settings = require('./settings');
var SETTINGS_KEY_SCHEMA_VERSION = 4;
(function migrateSettingsKeySchema() {
  try {
    var stored = parseInt(localStorage.getItem('SETTINGS_KEY_SCHEMA_VERSION'), 10);
    if (stored === SETTINGS_KEY_SCHEMA_VERSION) return;
    localStorage.removeItem('LAST_FULL_COMPUTED_DICT');

    if (isNaN(stored) || stored < 3) {
      if (settings.getRaw('CONFIG_BIG_ANALOG_MARKER_STYLE') === '0') {
        settings.setSetting('CONFIG_BIG_ANALOG_MARKER_STYLE', '10');
      }
      for (var n = 1; n <= 6; n++) {
        var key = 'CONFIG_PRESET_' + n + '_JSON';
        try {
          var raw = settings.getRaw(key);
          if (!raw) continue;
          var snapshot = JSON.parse(raw);
          if (snapshot && snapshot.bigAnalogMarkerStyle === '0') {
            snapshot.bigAnalogMarkerStyle = '10';
            settings.setSetting(key, JSON.stringify(snapshot));
          }
        } catch (e2) { }
      }
    }

    localStorage.setItem('SETTINGS_KEY_SCHEMA_VERSION', String(SETTINGS_KEY_SCHEMA_VERSION));
    console.log('modern: settings-key schema migrated to v' + SETTINGS_KEY_SCHEMA_VERSION + ' (cleared stale LAST_FULL_COMPUTED_DICT, if any; remapped marker style ids)');
  } catch (e) {
  }
})();

// The B&W watches no longer have downloaded indices (style 20): go back to the style used before it, or Modern.
(function dropDownloadedIndicesOnBw() {
  try {
    if (!require('../platform').bw) return;
    if (settings.getRaw('CONFIG_BIG_ANALOG_MARKER_STYLE') !== '20') return;
    var last = parseInt(settings.getRaw('CONFIG_LAST_INDEX_STYLE'), 10);
    settings.setSetting('CONFIG_BIG_ANALOG_MARKER_STYLE', String(isNaN(last) || last < 0 || last >= 20 ? 3 : last));
  } catch (e) { }
})();
// "Day/night colors from picture brightness" used to be two switches (own images / plugin picture); it is one now.
(function mergeBgAutoScheme() {
  try {
    if (settings.getRaw('CONFIG_PLUGIN_BG_AUTO_SCHEME') === null || settings.getRaw('CONFIG_PLUGIN_BG_AUTO_SCHEME') === undefined) return;
    if (settings.getRaw('CONFIG_PLUGIN_BG_AUTO_SCHEME') === 'true') settings.setSetting('CONFIG_BG_AUTO_SCHEME', 'true');
    localStorage.removeItem(settings.scopedKey ? settings.scopedKey('CONFIG_PLUGIN_BG_AUTO_SCHEME') : 'CONFIG_PLUGIN_BG_AUTO_SCHEME');
  } catch (e) { }
})();
