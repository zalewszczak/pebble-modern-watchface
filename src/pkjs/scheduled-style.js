// Scheduled "My styles"
var settings = require('./settings/settings');
var getSetting = settings.getSetting;
var setSetting = settings.setSetting;
var remapPresetPluginSlots = require('./settings/plugin-slot-remap').remapPresetPluginSlots;
var PRIM_PLUGIN_TEXT = require('./config/primitive-ids-generated').PRIM_PLUGIN_TEXT;
var otherPlatformSlotsInUse = require('./config/config-plugins').otherPlatformSlotsInUse;

var SLOT_COUNT = 6;
var DAY_MS = 24 * 60 * 60 * 1000;
var DUE_TOLERANCE_MS = 90 * 1000;

var FIELD_MAP = {
  showSeconds: ['CONFIG_SHOW_SECONDS', 'b'],
  showSecondsShake: ['CONFIG_SHOW_SECONDS_SHAKE', 'b'],
  handHourStyle: ['CONFIG_HAND_HOUR_STYLE', 's'],
  handHourWidth: ['CONFIG_HAND_HOUR_WIDTH', 's'],
  handHourLength: ['CONFIG_HAND_HOUR_LENGTH', 's'],
  handHourBackOffset: ['CONFIG_HAND_HOUR_BACK_OFFSET', 's'],
  handHourMiddleOffset: ['CONFIG_HAND_HOUR_MIDDLE_OFFSET', 's'],
  handHourSecondaryWidth: ['CONFIG_HAND_HOUR_SECONDARY_WIDTH', 's'],
  handHourColor: ['CONFIG_HAND_HOUR_COLOR', 's'],
  handHourOutlineEnabled: ['CONFIG_HAND_HOUR_OUTLINE_ENABLED', 's'],
  handHourOutlineColor: ['CONFIG_HAND_HOUR_OUTLINE_COLOR', 's'],
  handHourTranslucent: ['CONFIG_HAND_HOUR_TRANSLUCENT', 'b'],
  handHourShadowEnabled: ['CONFIG_HAND_HOUR_SHADOW_ENABLED', 'b'],
  handHourShadowDistance: ['CONFIG_HAND_HOUR_SHADOW_DISTANCE', 's'],
  handHourHollow: ['CONFIG_HAND_HOUR_HOLLOW', 'b'],
  handHourHollowThickness: ['CONFIG_HAND_HOUR_HOLLOW_THICKNESS', 's'],
  handMinStyle: ['CONFIG_HAND_MIN_STYLE', 's'],
  handMinWidth: ['CONFIG_HAND_MIN_WIDTH', 's'],
  handMinLength: ['CONFIG_HAND_MIN_LENGTH', 's'],
  handMinBackOffset: ['CONFIG_HAND_MIN_BACK_OFFSET', 's'],
  handMinMiddleOffset: ['CONFIG_HAND_MIN_MIDDLE_OFFSET', 's'],
  handMinSecondaryWidth: ['CONFIG_HAND_MIN_SECONDARY_WIDTH', 's'],
  handMinColor: ['CONFIG_HAND_MIN_COLOR', 's'],
  handMinOutlineEnabled: ['CONFIG_HAND_MIN_OUTLINE_ENABLED', 's'],
  handMinOutlineColor: ['CONFIG_HAND_MIN_OUTLINE_COLOR', 's'],
  handMinTranslucent: ['CONFIG_HAND_MIN_TRANSLUCENT', 'b'],
  handMinShadowEnabled: ['CONFIG_HAND_MIN_SHADOW_ENABLED', 'b'],
  handMinShadowDistance: ['CONFIG_HAND_MIN_SHADOW_DISTANCE', 's'],
  handMinHollow: ['CONFIG_HAND_MIN_HOLLOW', 'b'],
  handMinHollowThickness: ['CONFIG_HAND_MIN_HOLLOW_THICKNESS', 's'],
  handSecStyle: ['CONFIG_HAND_SEC_STYLE', 's'],
  handSecWidth: ['CONFIG_HAND_SEC_WIDTH', 's'],
  handSecLength: ['CONFIG_HAND_SEC_LENGTH', 's'],
  handSecBackOffset: ['CONFIG_HAND_SEC_BACK_OFFSET', 's'],
  handSecMiddleOffset: ['CONFIG_HAND_SEC_MIDDLE_OFFSET', 's'],
  handSecSecondaryWidth: ['CONFIG_HAND_SEC_SECONDARY_WIDTH', 's'],
  handSecColor: ['CONFIG_HAND_SEC_COLOR', 's'],
  handSecOutlineEnabled: ['CONFIG_HAND_SEC_OUTLINE_ENABLED', 's'],
  handSecOutlineColor: ['CONFIG_HAND_SEC_OUTLINE_COLOR', 's'],
  handSecTranslucent: ['CONFIG_HAND_SEC_TRANSLUCENT', 'b'],
  handSecShadowEnabled: ['CONFIG_HAND_SEC_SHADOW_ENABLED', 'b'],
  handSecShadowDistance: ['CONFIG_HAND_SEC_SHADOW_DISTANCE', 's'],
  handSecHollow: ['CONFIG_HAND_SEC_HOLLOW', 'b'],
  handSecHollowThickness: ['CONFIG_HAND_SEC_HOLLOW_THICKNESS', 's'],
  bigAnalogMarkerStyle: ['CONFIG_BIG_ANALOG_MARKER_STYLE', 's'],
  bitmapMarkerTransparent: ['CONFIG_BITMAP_MARKER_TRANSPARENT', 'b'],
  bitmapMarkerInvert: ['CONFIG_BITMAP_MARKER_INVERT', 'b'],
  upperMiddleLine1Shake: ['CONFIG_UPPER_MIDDLE_LINE1_SHAKE', 's'],
  upperMiddleLine1BigIcon: ['CONFIG_UPPER_MIDDLE_LINE1_BIG_ICON', 's'],
  upperMiddleLine2Shake: ['CONFIG_UPPER_MIDDLE_LINE2_SHAKE', 's'],
  upperMiddleLine2BigIcon: ['CONFIG_UPPER_MIDDLE_LINE2_BIG_ICON', 's'],
  bottomMiddleLine1Shake: ['CONFIG_BOTTOM_MIDDLE_LINE1_SHAKE', 's'],
  bottomMiddleLine1BigIcon: ['CONFIG_BOTTOM_MIDDLE_LINE1_BIG_ICON', 's'],
  bottomMiddleLine2Shake: ['CONFIG_BOTTOM_MIDDLE_LINE2_SHAKE', 's'],
  bottomMiddleLine2BigIcon: ['CONFIG_BOTTOM_MIDDLE_LINE2_BIG_ICON', 's'],
  middleLeftLine1Shake: ['CONFIG_MIDDLE_LEFT_LINE1_SHAKE', 's'],
  middleLeftLine1BigIcon: ['CONFIG_MIDDLE_LEFT_LINE1_BIG_ICON', 's'],
  middleLeftLine2Shake: ['CONFIG_MIDDLE_LEFT_LINE2_SHAKE', 's'],
  middleLeftLine2BigIcon: ['CONFIG_MIDDLE_LEFT_LINE2_BIG_ICON', 's'],
  middleRightLine1Shake: ['CONFIG_MIDDLE_RIGHT_LINE1_SHAKE', 's'],
  middleRightLine1BigIcon: ['CONFIG_MIDDLE_RIGHT_LINE1_BIG_ICON', 's'],
  middleRightLine2Shake: ['CONFIG_MIDDLE_RIGHT_LINE2_SHAKE', 's'],
  middleRightLine2BigIcon: ['CONFIG_MIDDLE_RIGHT_LINE2_BIG_ICON', 's'],
  cornerTLShake: ['CONFIG_CORNER_TL_SHAKE', 's'],
  cornerTLBigIcon: ['CONFIG_CORNER_TL_BIG_ICON', 's'],
  cornerTRShake: ['CONFIG_CORNER_TR_SHAKE', 's'],
  cornerTRBigIcon: ['CONFIG_CORNER_TR_BIG_ICON', 's'],
  cornerBLShake: ['CONFIG_CORNER_BL_SHAKE', 's'],
  cornerBLBigIcon: ['CONFIG_CORNER_BL_BIG_ICON', 's'],
  cornerBRShake: ['CONFIG_CORNER_BR_SHAKE', 's'],
  cornerBRBigIcon: ['CONFIG_CORNER_BR_BIG_ICON', 's'],
  useCustomBg: ['CONFIG_USE_CUSTOM_BG', 'b'],
  bgSource: ['CONFIG_BG_SOURCE', 's'],
  useWeatherBg: ['CONFIG_USE_WEATHER_BG', 'b'],
  weatherBgStyle: ['CONFIG_WEATHER_BG_STYLE', 's'],
  bgTranslucent: ['CONFIG_BG_TRANSLUCENT', 'b'],
  usePluginBg: ['CONFIG_USE_PLUGIN_BG', 'b'],
  pluginBgSource: ['CONFIG_PLUGIN_BG_SOURCE', 's'],
  pluginBgDither: ['CONFIG_PLUGIN_BG_DITHER', 's'],
  pluginBgColor: ['CONFIG_PLUGIN_BG_COLOR', 's'],
  pluginBgFit: ['CONFIG_PLUGIN_BG_FIT', 's'],
  bgAutoScheme: ['CONFIG_BG_AUTO_SCHEME', 'b'],
  shadowTranslucent: ['CONFIG_SHADOW_TRANSLUCENT', 's'],
  shadowAngle: ['CONFIG_SHADOW_ANGLE', 's'],
  markerTextTarget: ['CONFIG_MARKER_TEXT_TARGET', 's'],
  markerTextFont: ['CONFIG_MARKER_TEXT_FONT', 's'],
  markerTextOffset: ['CONFIG_MARKER_TEXT_OFFSET', 's'],
  markerTextRoman: ['CONFIG_MARKER_TEXT_ROMAN', 'b'],
  centerCircleRadius: ['CONFIG_CENTER_CIRCLE_RADIUS', 's'],
  centerCircleColor: ['CONFIG_CENTER_CIRCLE_COLOR', 's'],
  centerCircleOutline: ['CONFIG_CENTER_CIRCLE_OUTLINE', 's'],
  pluginBgCache: ['CONFIG_PLUGIN_BG_CACHE', 'b'],
  borderSource: ['CONFIG_BORDER_SOURCE', 's'],
  borderCalMode: ['CONFIG_BORDER_CAL_MODE', 's'],
  borderCalScheme: ['CONFIG_BORDER_CAL_SCHEME', 's'],
  borderCalColor: ['CONFIG_BORDER_CAL_COLOR', 's'],
  borderCalAllDay: ['CONFIG_BORDER_CAL_ALLDAY', 'b'],
  borderWeatherMode: ['CONFIG_BORDER_WEATHER_MODE', 's'],
  borderWeatherPx: ['CONFIG_BORDER_WEATHER_PX', 's'],
  borderWeatherScheme: ['CONFIG_BORDER_WEATHER_SCHEME', 's'],
  borderWeatherShake: ['CONFIG_BORDER_WEATHER_SHAKE', 'b'],
  borderWeatherSemi: ['CONFIG_BORDER_WEATHER_SEMI', 'b'],
  customHourStyle: ['CONFIG_CUSTOM_HOUR_STYLE', 's'],
  customHourThickness: ['CONFIG_CUSTOM_HOUR_THICKNESS', 's'],
  customHourInnerThickness: ['CONFIG_CUSTOM_HOUR_INNER_THICKNESS', 's'],
  customHourInnerEcc: ['CONFIG_CUSTOM_HOUR_INNER_ECC', 's'],
  customHourOuterEcc: ['CONFIG_CUSTOM_HOUR_OUTER_ECC', 's'],
  customHourInnerBorder: ['CONFIG_CUSTOM_HOUR_INNER_BORDER', 's'],
  customHourOuterBorder: ['CONFIG_CUSTOM_HOUR_OUTER_BORDER', 's'],
  customHourTranslucent: ['CONFIG_CUSTOM_HOUR_TRANSLUCENT', 'b'],
  customHourColor: ['CONFIG_CUSTOM_HOUR_COLOR', 's'],
  customSecStyle: ['CONFIG_CUSTOM_SEC_STYLE', 's'],
  customSecThickness: ['CONFIG_CUSTOM_SEC_THICKNESS', 's'],
  customSecInnerThickness: ['CONFIG_CUSTOM_SEC_INNER_THICKNESS', 's'],
  customSecInnerEcc: ['CONFIG_CUSTOM_SEC_INNER_ECC', 's'],
  customSecOuterEcc: ['CONFIG_CUSTOM_SEC_OUTER_ECC', 's'],
  customSecInnerBorder: ['CONFIG_CUSTOM_SEC_INNER_BORDER', 's'],
  customSecOuterBorder: ['CONFIG_CUSTOM_SEC_OUTER_BORDER', 's'],
  customSecTranslucent: ['CONFIG_CUSTOM_SEC_TRANSLUCENT', 'b'],
  customSecColor: ['CONFIG_CUSTOM_SEC_COLOR', 's'],
  markerTextHourMask: ['CONFIG_MARKER_TEXT_HOUR_MASK', 's'],
  markerTextSecMask: ['CONFIG_MARKER_TEXT_SEC_MASK', 's'],
  outlineStyle: ['CONFIG_OUTLINE_ENABLED', 's'],
  customBgValue: ['CONFIG_CUSTOM_BG', 's'],
  customTextValue: ['CONFIG_CUSTOM_TEXT', 's'],
  customAccentValue: ['CONFIG_CUSTOM_ACCENT', 's'],
  nightEnabled: ['CONFIG_NIGHT_ENABLED', 'b'],
  nightCustomBgValue: ['CONFIG_NIGHT_CUSTOM_BG', 's'],
  nightCustomTextValue: ['CONFIG_NIGHT_CUSTOM_TEXT', 's'],
  nightCustomAccentValue: ['CONFIG_NIGHT_CUSTOM_ACCENT', 's'],
  bitmapCornerOverride: ['CONFIG_BITMAP_CORNER_OVERRIDE', 'b'],
  cornerFont: ['CONFIG_CORNER_FONT', 's'],
  weatherIconStyle: ['CONFIG_WEATHER_ICON_STYLE', 's'],
  cornerTL: ['CONFIG_CORNER_TL', 's'],
  cornerTLCustomPrims: ['CONFIG_CORNER_TL_CUSTOM_PRIMS', 's'],
  cornerTLColor: ['CONFIG_CORNER_TL_COLOR', 's'],
  cornerTR: ['CONFIG_CORNER_TR', 's'],
  cornerTRCustomPrims: ['CONFIG_CORNER_TR_CUSTOM_PRIMS', 's'],
  cornerTRColor: ['CONFIG_CORNER_TR_COLOR', 's'],
  cornerBL: ['CONFIG_CORNER_BL', 's'],
  cornerBLCustomPrims: ['CONFIG_CORNER_BL_CUSTOM_PRIMS', 's'],
  cornerBLColor: ['CONFIG_CORNER_BL_COLOR', 's'],
  cornerBR: ['CONFIG_CORNER_BR', 's'],
  cornerBRCustomPrims: ['CONFIG_CORNER_BR_CUSTOM_PRIMS', 's'],
  cornerBRColor: ['CONFIG_CORNER_BR_COLOR', 's'],
  bottomMiddleLine2Content: ['CONFIG_BOTTOM_MIDDLE_LINE2_CONTENT', 's'],
  bottomMiddleLine2CustomPrims: ['CONFIG_BOTTOM_MIDDLE_LINE2_CUSTOM_PRIMS', 's'],
  bottomMiddleLine2Color: ['CONFIG_BOTTOM_MIDDLE_LINE2_COLOR', 's'],
  stepGoal: ['CONFIG_STEP_GOAL', 's'],
  drawFeaturesBeneathHands: ['CONFIG_DRAW_FEATURES_BENEATH_HANDS', 'b'],
  indexMarginAuto: ['CONFIG_INDEX_MARGIN_AUTO', 'b'],
  indexMarginTop: ['CONFIG_INDEX_MARGIN_TOP', 's'],
  indexMarginBottom: ['CONFIG_INDEX_MARGIN_BOTTOM', 's'],
  indexMarginLeft: ['CONFIG_INDEX_MARGIN_LEFT', 's'],
  indexMarginRight: ['CONFIG_INDEX_MARGIN_RIGHT', 's'],
  startupClockAnimMode: ['CONFIG_STARTUP_CLOCK_ANIM_MODE', 's'],
  bgAnimMode: ['CONFIG_BG_ANIM_MODE', 's'],
  shakeAnimMode: ['CONFIG_SHAKE_ANIM_MODE', 's'],
  shakeHandsTranslucent: ['CONFIG_SHAKE_HANDS_TRANSLUCENT', 'b'],
  shakeLabelSeconds: ['CONFIG_SHAKE_LABEL_SECONDS', 's']
};

var DUAL_MAP = {
  upperMiddleLine1Content: ['CONFIG_UPPER_MIDDLE_LINE1_CONTENT_ANALOG'],
  upperMiddleLine1Color: ['CONFIG_UPPER_MIDDLE_LINE1_COLOR_ANALOG'],
  upperMiddleLine1CustomPrims: ['CONFIG_UPPER_MIDDLE_LINE1_CUSTOM_PRIMS_ANALOG'],
  upperMiddleLine2Content: ['CONFIG_UPPER_MIDDLE_LINE2_CONTENT_ANALOG'],
  upperMiddleLine2Color: ['CONFIG_UPPER_MIDDLE_LINE2_COLOR_ANALOG'],
  upperMiddleLine2CustomPrims: ['CONFIG_UPPER_MIDDLE_LINE2_CUSTOM_PRIMS_ANALOG'],
  bottomMiddleLine1Content: ['CONFIG_BOTTOM_MIDDLE_LINE1_CONTENT_ANALOG'],
  bottomMiddleLine1Color: ['CONFIG_BOTTOM_MIDDLE_LINE1_COLOR_ANALOG'],
  bottomMiddleLine1CustomPrims: ['CONFIG_BOTTOM_MIDDLE_LINE1_CUSTOM_PRIMS_ANALOG'],
  middleLeftLine1Content: ['CONFIG_MIDDLE_LEFT_LINE1_CONTENT_ANALOG'],
  middleLeftLine1Color: ['CONFIG_MIDDLE_LEFT_LINE1_COLOR_ANALOG'],
  middleLeftLine1CustomPrims: ['CONFIG_MIDDLE_LEFT_LINE1_CUSTOM_PRIMS_ANALOG'],
  middleLeftLine2Content: ['CONFIG_MIDDLE_LEFT_LINE2_CONTENT_ANALOG'],
  middleLeftLine2Color: ['CONFIG_MIDDLE_LEFT_LINE2_COLOR_ANALOG'],
  middleLeftLine2CustomPrims: ['CONFIG_MIDDLE_LEFT_LINE2_CUSTOM_PRIMS_ANALOG'],
  middleRightLine1Content: ['CONFIG_MIDDLE_RIGHT_LINE1_CONTENT_ANALOG'],
  middleRightLine1Color: ['CONFIG_MIDDLE_RIGHT_LINE1_COLOR_ANALOG'],
  middleRightLine1CustomPrims: ['CONFIG_MIDDLE_RIGHT_LINE1_CUSTOM_PRIMS_ANALOG'],
  middleRightLine2Content: ['CONFIG_MIDDLE_RIGHT_LINE2_CONTENT_ANALOG'],
  middleRightLine2Color: ['CONFIG_MIDDLE_RIGHT_LINE2_COLOR_ANALOG'],
  middleRightLine2CustomPrims: ['CONFIG_MIDDLE_RIGHT_LINE2_CUSTOM_PRIMS_ANALOG']
};

var UI_ONLY_IDS = ['showAllColorPresets', '__pluginSlots', 'borderWeatherEnabled', 'borderWeatherModeSel'];

function knownIds() {
  var ids = [];
  var k;
  for (k in FIELD_MAP) if (FIELD_MAP.hasOwnProperty(k)) ids.push(k);
  for (k in DUAL_MAP) if (DUAL_MAP.hasOwnProperty(k)) ids.push(k);
  return ids.concat(UI_ONLY_IDS);
}

function toStored(kind, v) {
  if (kind === 'b') return (v === true || v === 'true') ? 'true' : 'false';
  return String(v);
}

function applyPreset(preset) {
  var written = 0;
  var id;
  // The slot table is shared by every platform: merge the style's plugin sources into it instead of replacing it.
  if (preset && Object.prototype.toString.call(preset.__pluginSlots) === '[object Array]') {
    var curSlots = [];
    try { curSlots = JSON.parse(getSetting('CONFIG_PLUGIN_SLOTS', '[]')); } catch (e) { curSlots = []; }
    var merged = remapPresetPluginSlots(preset, curSlots, otherPlatformSlotsInUse(require('./platform').suffix), PRIM_PLUGIN_TEXT);
    preset = merged.preset;
    preset.__pluginSlots = merged.slots;
  }
  // Styles saved before the ring had a source (off / weather / calendar): weather style 1-4 meant weather, 0 off.
  if (preset && preset.borderSource === undefined && preset.borderWeatherMode !== undefined) {
    setSetting('CONFIG_BORDER_SOURCE', String(preset.borderWeatherMode) !== '0' ? '1' : '0');
  }
  for (id in preset) {
    if (!preset.hasOwnProperty(id)) continue;
    var v = preset[id];
    if (v === null || v === undefined || v === '') continue;
    if (id === '__pluginSlots') {
      if (Object.prototype.toString.call(v) === '[object Array]') {
        var slots = [];
        for (var si = 0; si < 12; si++) slots.push(typeof v[si] === 'string' ? v[si] : '');
        setSetting('CONFIG_PLUGIN_SLOTS', JSON.stringify(slots));
        written++;
      }
      continue;
    }
    var f = FIELD_MAP[id];
    if (f) {
      setSetting(f[0], toStored(f[1], v));
      written++;
      continue;
    }
    var d = DUAL_MAP[id];
    if (d) {
      setSetting(d[0], String(v));
      written++;
    }
  }
  return written;
}

function parseSchedule(raw) {
  if (!raw) return null;
  var o;
  try { o = JSON.parse(raw); } catch (e) { return null; }
  if (!o || o.enabled !== true) return null;
  var days = parseInt(o.days, 10);
  if (isNaN(days)) days = 127;
  days = days & 127;
  if (days === 0) return null;
  var m = /^(\d{1,2}):(\d{2})$/.exec(String(o.time || ''));
  if (!m) return null;
  var hh = parseInt(m[1], 10), mm = parseInt(m[2], 10);
  if (hh > 23 || mm > 59) return null;
  return { days: days, hour: hh, minute: mm };
}

function readPreset(n) {
  var raw = getSetting('CONFIG_PRESET_' + n + '_JSON', '');
  if (!raw) return null;
  try {
    var p = JSON.parse(raw);
    return (p && typeof p === 'object') ? p : null;
  } catch (e) { return null; }
}

function activeSchedule(n) {
  var s = parseSchedule(getSetting('CONFIG_PRESET_' + n + '_SCHEDULE', ''));
  if (!s) return null;
  return readPreset(n) ? s : null;
}

function numSetting(key) {
  var v = parseInt(getSetting(key, '0'), 10);
  return isNaN(v) ? 0 : v;
}

function occurrenceAfter(sched, afterMs) {
  var start = new Date(afterMs);
  for (var i = 0; i <= 8; i++) {
    var c = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, sched.hour, sched.minute, 0, 0);
    var t = c.getTime();
    if (t > afterMs && (sched.days & (1 << c.getDay()))) return t;
  }
  return null;
}

function latestOccurrenceUpTo(sched, afterMs, limitMs) {
  var t = Math.max(afterMs, limitMs - 8 * DAY_MS);
  var last = 0;
  for (var i = 0; i < 16; i++) {
    var o = occurrenceAfter(sched, t);
    if (o === null || o > limitMs) break;
    last = o;
    t = o;
  }
  return last;
}

function baseMs(n, nowMs) {
  var armed = numSetting('SCHEDULE_ARMED_AT_' + n);
  if (!armed) {
    armed = nowMs;
    setSetting('SCHEDULE_ARMED_AT_' + n, String(armed));
  }
  return Math.max(armed, numSetting('SCHEDULE_LAST_APPLIED_' + n));
}

function nextCheckSeconds(nowMs) {
  var best = null;
  for (var n = 1; n <= SLOT_COUNT; n++) {
    var s = activeSchedule(n);
    if (!s) continue;
    var o = occurrenceAfter(s, baseMs(n, nowMs));
    if (o !== null && (best === null || o < best)) best = o;
  }
  return best === null ? 0 : Math.floor(best / 1000);
}

function applyDue(nowMs) {
  var limit = nowMs + DUE_TOLERANCE_MS;
  var due = [];
  for (var n = 1; n <= SLOT_COUNT; n++) {
    var s = activeSchedule(n);
    if (!s) continue;
    var o = latestOccurrenceUpTo(s, baseMs(n, nowMs), limit);
    if (o) due.push({ slot: n, at: o });
  }
  if (!due.length) return { applied: false, slot: 0 };

  var winner = due[0];
  for (var i = 1; i < due.length; i++) {
    if (due[i].at >= winner.at) winner = due[i];
  }
  for (var j = 0; j < due.length; j++) {
    setSetting('SCHEDULE_LAST_APPLIED_' + due[j].slot, String(due[j].at));
  }
  applyPreset(readPreset(winner.slot));
  return { applied: true, slot: winner.slot };
}

function persistSlotSchedule(n, raw, nowMs) {
  raw = raw || '';
  var key = 'CONFIG_PRESET_' + n + '_SCHEDULE';
  var prev = getSetting(key, '');
  setSetting(key, raw);
  if (raw !== prev) {
    setSetting('SCHEDULE_ARMED_AT_' + n, String(nowMs));
    setSetting('SCHEDULE_LAST_APPLIED_' + n, '0');
  }
}

module.exports = {
  SLOT_COUNT: SLOT_COUNT,
  FIELD_MAP: FIELD_MAP,
  DUAL_MAP: DUAL_MAP,
  UI_ONLY_IDS: UI_ONLY_IDS,
  knownIds: knownIds,
  applyPreset: applyPreset,
  parseSchedule: parseSchedule,
  occurrenceAfter: occurrenceAfter,
  nextCheckSeconds: nextCheckSeconds,
  applyDue: applyDue,
  persistSlotSchedule: persistSlotSchedule
};
