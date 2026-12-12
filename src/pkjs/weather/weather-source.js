// Weather data comes from Pebble plugins only: the weather plugin chosen in the Pebble app (temperature, high/low,
// condition, UV, humidity, wind, sun times and the hourly / daily series) and, when installed, the optional
// "Modern extras" plugin (cloud cover, pressure, dew point, air quality, aurora Kp, ISS orbit). The watchface itself
// no longer talks to any weather service.
var pd = require('./plugin-data');
var wn = require('./weather-normalize');
var getSetting = require('../settings/settings').getSetting;
var pluginManager = require('../plugins/plugin-manager');

var PLUGIN_TIMEOUT_MS = 6000;
var HOUR = 3600000;
var BORDER_HOURS = 37;

var WEATHER_PROPS = ['name', 'temperature', 'high', 'low', 'condition_code', 'uv_index', 'precipitation', 'humidity',
  'wind_speed', 'wind_direction', 'sunrise', 'sunset', 'hourly_temperature', 'hourly_condition_code',
  'hourly_precipitation', 'daily_high', 'daily_low', 'daily_condition_code', 'daily_precipitation',
  'daily_sunrise', 'daily_sunset'];
var ATMOSPHERE_PROPS = ['cloud_cover', 'cloud_altitude', 'dew_point', 'pressure', 'pressure_trend', 'wmo_code',
  'hourly_cloud_cover', 'hourly_wmo_code'];

// the plugin's condition_code -> detailed look class (0 clear .. 9 freezing rain), forecast icon class, rough cloud %
var CODE_INFO = {
  sun: { wx: 0, cond: 0, cloud: 10 },
  partly_cloudy: { wx: 1, cond: 0, cloud: 50 },
  cloudy: { wx: 2, cond: 0, cloud: 90 },
  light_rain: { wx: 4, cond: 2, cloud: 85 },
  heavy_rain: { wx: 6, cond: 2, cloud: 95 },
  light_snow: { wx: 7, cond: 3, cloud: 90 },
  heavy_snow: { wx: 7, cond: 3, cloud: 95 },
  rain_and_snow: { wx: 9, cond: 2, cloud: 90 }
};
// Kind of precipitation per condition code: 0 rain, 1 snow, 2 sleet (rain and snow mixed)
var PRECIP_KIND = { light_rain: 0, heavy_rain: 0, light_snow: 1, heavy_snow: 1, rain_and_snow: 2 };
var WET = { light_rain: 1, heavy_rain: 1, light_snow: 1, heavy_snow: 1, rain_and_snow: 1 };

function sourceSetting() { return String(getSetting('CONFIG_WEATHER_SOURCE', 'plugin')); }
function providerUuid() {
  var s = sourceSetting();
  return s.indexOf('plugin:') === 0 ? s.slice(7) : '';
}
function useWeatherPlugin() { return pd.hasApi(); }

function emptySnapshot() {
  function arr(v) { var a = []; for (var i = 0; i < 15; i++) a.push(v); return a; }
  return {
    sunrise: null, sunset: null, condition: 0, tempC: null, tempHighC: null, tempLowC: null,
    cloudAltitudePct: 50, uvIndexMax: null, uvIndexCurrent: null, rainChancePct: null, humidityPct: null, windSpeedKmh: null,
    currentCloudPct: null, windDirDeg: null, dewPointC: null, pressureHpa: null, pressureTrend: 0,
    forecastTempC: arr(null), forecastCondition: arr(0), forecastCloud: arr(0), forecastWx: arr(0), forecastRainPct: arr(0),
    wxNow: 0, cloudOutlookPct: null, locationName: '', extrasOk: false
  };
}

function windKmh(payloads) {
  var v = pd.numberOf(payloads, false);
  if (v === null) return null;
  var u = pd.unitOf(payloads).toLowerCase();
  if (u.indexOf('m/s') >= 0) return v * 3.6;
  if (u.indexOf('mph') >= 0) return v * 1.609344;
  if (u.indexOf('knot') >= 0 || u === 'kt' || u === 'kn') return v * 1.852;
  return v;
}

// Dew point from temperature and relative humidity (Magnus formula), when no plugin supplies it.
function dewPoint(tempC, rh) {
  if (typeof tempC !== 'number' || typeof rh !== 'number' || rh <= 0) return null;
  var a = 17.62, b = 243.12, g = Math.log(rh / 100) + a * tempC / (b + tempC);
  return b * g / (a - g);
}

function clampPct(v) { return Math.max(0, Math.min(100, Math.round(v))); }

// The plugin's sunrise / sunset of today and of tomorrow (local calendar days), from its daily series and, failing
// that, from the plain "next sunrise / sunset" properties. null when it gave none of them.
function localDayStart(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime(); }
function sunTimes(dRise, dSet, w, nowDate) {
  var day0 = localDayStart(nowDate), day1 = localDayStart(new Date(day0 + 36 * HOUR)), day2 = localDayStart(new Date(day1 + 36 * HOUR));
  var out = { todayRise: null, todaySet: null, tomorrowRise: null };
  function scan(series, fn) {
    if (!series) return;
    for (var i = 0; i < series.values.length; i++) {
      var ms = pd.msOf(pd.valueAt(series, series.startMs + i * series.stepMs, 'num'));
      if (ms !== null) fn(ms);
    }
  }
  function place(ms, kind) {
    if (ms >= day0 && ms < day1) { if (kind === 'rise') out.todayRise = out.todayRise || new Date(ms); else out.todaySet = out.todaySet || new Date(ms); }
    else if (ms >= day1 && ms < day2 && kind === 'rise') out.tomorrowRise = out.tomorrowRise || new Date(ms);
  }
  scan(dRise, function (ms) { place(ms, 'rise'); });
  scan(dSet, function (ms) { place(ms, 'set'); });
  var r = pd.timestampMs(w.sunrise), s = pd.timestampMs(w.sunset);
  if (r !== null) place(r, 'rise');
  if (s !== null) place(s, 'set');
  return (out.todayRise || out.todaySet || out.tomorrowRise) ? out : null;
}

// Everything the watch needs from the plugin answers. w = weather plugin properties, x = extras properties or null.
function buildSnapshot(w, x, nowDate) {
  var snap = emptySnapshot();
  var nowMs = nowDate.getTime();
  var nearest = Math.round(nowMs / HOUR) * HOUR;

  var temp = pd.numberOf(w.temperature, true);
  if (temp === null) return null;
  snap.tempC = temp;
  snap.tempHighC = pd.numberOf(w.high, true);
  snap.tempLowC = pd.numberOf(w.low, true);
  snap.locationName = pd.textOf(w.name).trim();
  var uv = pd.numberOf(w.uv_index, false);
  snap.uvIndexCurrent = uv; snap.uvIndexMax = uv;
  var chance = pd.numberOf(w.precipitation, false);
  snap.rainChancePct = chance === null ? null : clampPct(chance);
  snap.humidityPct = pd.numberOf(w.humidity, false);
  snap.windSpeedKmh = windKmh(w.wind_speed);
  snap.windDirDeg = pd.numberOf(w.wind_direction, false);

  var hTemp = pd.seriesOf(w.hourly_temperature, 'numericValue');
  var hCode = pd.seriesOf(w.hourly_condition_code, 'shortText') || pd.seriesOf(w.hourly_condition_code, 'longText');
  var hRain = pd.seriesOf(w.hourly_precipitation, 'numericValue');
  var dHigh = pd.seriesOf(w.daily_high, 'numericValue');
  var dCode = pd.seriesOf(w.daily_condition_code, 'shortText') || pd.seriesOf(w.daily_condition_code, 'longText');
  var dRain = pd.seriesOf(w.daily_precipitation, 'numericValue');
  var dRise = pd.seriesOf(w.daily_sunrise, 'timestamp');
  var dSet = pd.seriesOf(w.daily_sunset, 'timestamp');
  var xCloud = x ? pd.seriesOf(x.hourly_cloud_cover, 'numericValue') : null;
  var xWmo = x ? pd.seriesOf(x.hourly_wmo_code, 'numericValue') : null;

  var rise = pd.timestampMs(w.sunrise), set = pd.timestampMs(w.sunset);
  if (rise === null && dRise) rise = pd.msOf(pd.valueAt(dRise, nowMs, 'num'));
  if (set === null && dSet) set = pd.msOf(pd.valueAt(dSet, nowMs, 'num'));
  snap.sunrise = rise === null ? null : new Date(rise);
  snap.sunset = set === null ? null : new Date(set);
  snap.sunTimes = sunTimes(dRise, dSet, w, nowDate);

  var nowCode = pd.textOf(w.condition_code).trim().toLowerCase();
  var info = CODE_INFO[nowCode];

  // one hour as the watch wants it: look class, forecast icon class, cloud %, rain chance
  function hour(tMs) {
    var code = pd.valueAt(hCode, tMs, 'text'), ci = code ? CODE_INFO[code] : null;
    var cloud = pd.valueAt(xCloud, tMs, 'num'), wmo = pd.valueAt(xWmo, tMs, 'num');
    if (cloud === null) cloud = ci ? ci.cloud : 0;
    var wx, cond;
    if (wmo !== null) { wx = wn.weatherDetailClass(wmo, cloud); cond = wn.conditionFromWmoCode(wmo); }
    else if (ci) { wx = ci.wx; cond = ci.cond; }
    else { wx = wn.weatherDetailClass(-1, cloud); cond = 0; }
    var rain = pd.valueAt(hRain, tMs, 'num');
    if (rain === null && code && hCode) rain = WET[code] ? (snap.rainChancePct === null ? 50 : Math.max(30, snap.rainChancePct)) : 0;
    // any precipitation counts (rain, snow, sleet): a wet hour never reads below the outlook's threshold
    if (code && WET[code]) rain = Math.max(rain === null ? 0 : rain, (code === 'heavy_rain' || code === 'heavy_snow') ? 60 : 30);
    return { wx: wx, cond: cond, cloud: Math.round(cloud), rain: rain === null ? null : clampPct(rain),
      kind: code && PRECIP_KIND.hasOwnProperty(code) ? PRECIP_KIND[code] : null,
      temp: pd.valueAt(hTemp, tMs, 'num', true) };
  }

  var now = hour(nearest);
  var cloudNow = x ? pd.numberOf(x.cloud_cover, false) : null;
  snap.currentCloudPct = cloudNow !== null ? Math.round(cloudNow) : null; // a real percentage needs the extras plugin
  var wmoNow = x ? pd.numberOf(x.wmo_code, false) : null;
  if (wmoNow !== null) { snap.wxNow = wn.weatherDetailClass(wmoNow, snap.currentCloudPct || 0); snap.condition = wn.conditionFromWmoCode(wmoNow); }
  else if (info) { snap.wxNow = info.wx; snap.condition = info.cond; }
  else { snap.wxNow = now.wx; snap.condition = now.cond; }
  var alt = x ? pd.numberOf(x.cloud_altitude, false) : null;
  snap.cloudAltitudePct = alt === null ? 50 : alt;
  var dp = x ? pd.numberOf(x.dew_point, true) : null;
  snap.dewPointC = dp !== null ? dp : dewPoint(temp, snap.humidityPct);
  snap.pressureHpa = x ? pd.numberOf(x.pressure, false) : null;
  var trend = x ? pd.numberOf(x.pressure_trend, false) : null;
  // the plugin reports hPa change over 3 h; the watch wants 0 flat, 1 rising, 2 falling
  snap.pressureTrend = trend === null ? 0 : (pd.unitOf(x.pressure_trend) ? (trend > 1 ? 1 : (trend < -1 ? 2 : 0)) : trend);

  // +1..+6 h in slots 0-5, +7..+12 h in slots 9-14, +1..+3 days in slots 6-8
  for (var fh = 0; fh < 12; fh++) {
    var slot = fh < 6 ? fh : 9 + (fh - 6), hr = hour(nearest + (fh + 1) * HOUR);
    snap.forecastTempC[slot] = hr.temp === null ? null : Math.round(hr.temp);
    snap.forecastCondition[slot] = hr.cond;
    snap.forecastCloud[slot] = hr.cloud;
    snap.forecastWx[slot] = hr.wx;
    snap.forecastRainPct[slot] = hr.rain === null ? 0 : hr.rain;
  }
  for (var fd = 0; fd < 3; fd++) {
    var dayMs = nowMs + (fd + 1) * 86400000;
    var high = pd.valueAt(dHigh, dayMs, 'num', true), dc = pd.valueAt(dCode, dayMs, 'text'), di = dc ? CODE_INFO[dc] : null;
    snap.forecastTempC[6 + fd] = high === null ? null : Math.round(high);
    if (di) { snap.forecastCondition[6 + fd] = di.cond; snap.forecastCloud[6 + fd] = di.cloud; snap.forecastWx[6 + fd] = di.wx; }
  }

  // 37 hourly values for the border ring, starting one hour before the nearest forecast hour
  var bStart = nearest - HOUR;
  var border = { start: bStart, tempC: [], wx: [], rain: [] };
  for (var bh = 0; bh < BORDER_HOURS; bh++) {
    var bhr = hour(bStart + bh * HOUR);
    border.tempC.push(bhr.temp === null ? null : Math.round(bhr.temp));
    border.wx.push(bhr.wx);
    border.rain.push(bhr.rain === null ? 0 : bhr.rain);
  }
  snap.borderHourly = border;

  // hourly rain chance from the hour that contains "now" for the "rain in N hours / days" complication: the
  // hourly series while it lasts, the day's chance for the hours after it
  var rainFrom = nearest > nowMs ? nearest - HOUR : nearest;
  // rain: chance of rain only (snow hours count 0); precip: chance of any precipitation; kind: 0 rain, 1 snow, 2 sleet
  var rainHourly = { start: rainFrom, rain: [], precip: [], kind: [] };
  for (var rh = 0; rh < 90; rh++) {
    var t = rainFrom + rh * HOUR, hh = hour(t), r = hh.rain, kind = hh.kind;
    if (r === null) {
      r = pd.valueAt(dRain, t, 'num');
      var dcode = pd.valueAt(dCode, t, 'text');
      if (dcode && PRECIP_KIND.hasOwnProperty(dcode)) kind = PRECIP_KIND[dcode];
      if (dcode && WET[dcode]) r = Math.max(r === null ? 0 : r, 30); // a snowy day counts like a rainy one
    }
    var pct = r === null ? null : clampPct(r);
    rainHourly.precip.push(pct);
    rainHourly.rain.push(pct !== null && kind === 1 ? 0 : pct);
    rainHourly.kind.push(kind === null ? 0 : kind);
  }
  while (rainHourly.precip.length && rainHourly.precip[rainHourly.precip.length - 1] === null) { rainHourly.precip.pop(); rainHourly.rain.pop(); rainHourly.kind.pop(); }
  snap.rainHourly = rainHourly;

  // average cloud over the next three hours (the headline "cloud cover" and the sky visibility)
  var sum = 0;
  for (var oh = 0; oh < 3; oh++) sum += hour(nearest + oh * HOUR).cloud;
  snap.cloudOutlookPct = Math.round(sum / 3);
  snap.extrasOk = !!x;
  return snap;
}

function readWeather(cb) {
  pd.readOnce({ category: 'weather', item: 'location', plugin: providerUuid() || undefined, properties: WEATHER_PROPS },
    PLUGIN_TIMEOUT_MS, 'weather', function (err, res) {
      if (err) return cb(err);
      cb(null, res.properties);
    });
}

function readExtras(cb) {
  pd.readOnce({ category: 'weather', item: 'atmosphere', properties: ATMOSPHERE_PROPS }, PLUGIN_TIMEOUT_MS, null,
    function (err, res) { cb(err ? null : res.properties); });
}

function getSnapshot(lat, lon, now, cb) {
  if (!pd.hasApi()) return cb(new Error('plugins are not available in this Pebble app'), emptySnapshot());
  readWeather(function (err, w) {
    if (err) return cb(new Error('weather plugin: ' + err.message), emptySnapshot());
    readExtras(function (x) {
      var snap;
      try { snap = buildSnapshot(w, x, now); } catch (e) { return cb(e, emptySnapshot()); }
      if (!snap) return cb(new Error('the weather plugin has no temperature'), emptySnapshot());
      console.log('modern: weather from the Pebble weather plugin' + (x ? ' + Modern extras plugin' : ' (no extras plugin)'));
      cb(null, snap);
    });
  });
}

module.exports = { getSnapshot: getSnapshot, buildSnapshot: buildSnapshot, emptySnapshot: emptySnapshot, useWeatherPlugin: useWeatherPlugin,
  providerUuid: providerUuid, WEATHER_PROPS: WEATHER_PROPS, ATMOSPHERE_PROPS: ATMOSPHERE_PROPS };
