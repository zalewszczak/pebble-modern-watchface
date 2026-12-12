// Data refresh coordination
var astro = require('./astro');
var extrasSource = require('./weather/extras-source');
var weatherSource = require('./weather/weather-source');
var permissions = require('./settings/permissions');
var iss = require('./iss');
var servicelog = require('./servicelog');
var settings = require('./settings/settings');
var getSetting = settings.getSetting;
var setSetting = settings.setSetting;
var messageEncoder = require('./comms/message-encoder');
var sendInvalid = messageEncoder.sendInvalid;
var sendWeatherData = messageEncoder.sendWeatherData;
var sendFlatDict = messageEncoder.sendFlatDict;

var refreshTimer = null;
var locationTimer = null;
var lastBatterySaverPhase = 0;
var lastHourlyRefreshHourKey = null;
var batterySaverHourlyTimer = null;
var s_refreshGeneration = 0;

function parseDateTimeLocal(str) {
  if (!str) return null;
  var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(str);
  if (!m) return null;
  return new Date(
    parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10),
    parseInt(m[4], 10), parseInt(m[5], 10), 0, 0
  );
}

function getEffectiveNow() {
  var testMode = getSetting('CONFIG_TEST_MODE', 'false') === 'true';
  if (testMode) {
    var d = parseDateTimeLocal(getSetting('CONFIG_TEST_DATETIME', ''));
    if (d) {
      console.log('modern: TEST MODE active, using ' + d.toString());
      return d;
    }
    console.log('modern: test mode on but no valid test date set, using real time');
  }
  return new Date();
}

// The place name is the one the weather plugin reports for its location; the last known name is kept when a refresh
// has none. (The watchface no longer looks names up on the internet.)
function rememberLocationName(name) {
  if (name) { setSetting('CACHE_GEOCODE_NAME', name); return name; }
  return getSetting('CACHE_GEOCODE_NAME', '');
}

function getLocation(cb) {
  var autoLoc = getSetting('CONFIG_AUTO_LOC', 'true') !== 'false';

  if (!autoLoc) {
    var lat = parseFloat(getSetting('CONFIG_LAT', ''));
    var lon = parseFloat(getSetting('CONFIG_LON', ''));
    if (!isNaN(lat) && !isNaN(lon)) {
      cb(null, lat, lon, null);
      return;
    }
    console.log('modern: manual location selected but not set yet, falling back to GPS');
  }

  if (!navigator.geolocation) {
    cb(new Error('no geolocation available'));
    return;
  }

  navigator.geolocation.getCurrentPosition(
    function (pos) {
      permissions.mark('location', false);
      cb(null, pos.coords.latitude, pos.coords.longitude, pos.coords.altitude);
    },
    function (err) {
      var reason = 'unknown (' + err.code + ')';
      permissions.mark('location', err.code === 1);
      if (err.code === 1) reason = 'permission denied -- check the location permission for this app on your phone';
      else if (err.code === 2) reason = 'position unavailable -- no GPS/network fix';
      else if (err.code === 3) reason = 'timed out waiting for a GPS fix';
      cb(new Error('geolocation failed: ' + reason));
    },
    { timeout: 15000, maximumAge: 600000, enableHighAccuracy: false }
  );
}

function haversineKm(lat1, lon1, lat2, lon2) {
  var R = 6371;
  var dLat = (lat2 - lat1) * Math.PI / 180;
  var dLon = (lon2 - lon1) * Math.PI / 180;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
          Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function markRefreshDone(lat, lon) {
  setSetting('CACHE_LAST_FETCH_TS', String(Date.now()));
  setSetting('CACHE_LAST_FETCH_LAT', String(lat));
  setSetting('CACHE_LAST_FETCH_LON', String(lon));
  setSetting('CACHE_LAST_FETCH_NEEDS', optionalSourcesInUse());
}

// Which optional downloads (air quality, ISS, aurora) the complications need right now. A style or setting that
// switches one on must fetch it at once instead of waiting for the "fetched recently" shortcut to expire.
function optionalSourcesInUse() {
  return [
    contentInUse('36', ['PRIM_AQI_TEXT', 'PRIM_AQI_VALUE']) ? 'aqi' : '',
    contentInUse('83', ['PRIM_ISS_ICON', 'PRIM_ISS_NEXT_PASS']) ? 'iss' : '',
    contentInUse('84', ['PRIM_AURORA_ICON', 'PRIM_AURORA_KP', 'PRIM_AURORA_KP_VALUE']) ? 'aurora' : ''
  ].join(',');
}

function updateIntervalMins() {
  var mins = parseInt(getSetting('CONFIG_UPDATE_MINS', '60'), 10);
  if (isNaN(mins) || mins < 5) mins = 60;
  return Math.min(mins, 180);
}

function locationTriggerKm() {
  var km = parseInt(getSetting('CONFIG_LOC_TRIGGER_KM', '10'), 10);
  if (isNaN(km) || km < 10) km = 10;
  return Math.min(km, 200);
}

// Moving far enough triggers a refresh before the interval is up. With "Refresh early when my location changes"
// off this is left to the interval alone, except for a manually set location: changing it is a deliberate act.
function locationTriggerActive() {
  var autoLoc = getSetting('CONFIG_AUTO_LOC', 'true') !== 'false';
  return !autoLoc || getSetting('CONFIG_LOC_TRIGGER_ENABLED', 'true') !== 'false';
}

function shouldSkipRefresh(lat, lon) {
  var lastTs = parseInt(getSetting('CACHE_LAST_FETCH_TS', '0'), 10);
  var lastLat = parseFloat(getSetting('CACHE_LAST_FETCH_LAT', ''));
  var lastLon = parseFloat(getSetting('CACHE_LAST_FETCH_LON', ''));
  if (!lastTs || isNaN(lastLat) || isNaN(lastLon)) return false;
  if (getSetting('CACHE_LAST_FETCH_NEEDS', '') !== optionalSourcesInUse()) return false;

  if (Date.now() - lastTs >= updateIntervalMins() * 60000) return false;
  if (!locationTriggerActive()) return true;

  return haversineKm(lat, lon, lastLat, lastLon) < locationTriggerKm();
}

function resendLastFullData() {
  try {
    var raw = localStorage.getItem('LAST_FULL_COMPUTED_DICT');
    if (!raw) return false;
    var dict = JSON.parse(raw);
    if (!dict || typeof dict !== 'object') return false;
    sendFlatDict(dict);
    return true;
  } catch (e) {
    return false;
  }
}

// Which complications are in use decides which optional downloads run. Every slot is looked at in BOTH contexts
// (the analog *_ANALOG keys this watchface uses and the digital base keys) and as a pre-built content id AND as a
// custom-built list of primitives ("id[:aux],id..."), so a complication is never left on N/A just because it sits
// in an analog slot or was built by hand.
var PRIMS = require('./config/primitive-ids-generated');
var SLOT_BASES = ['CONFIG_CORNER_TL', 'CONFIG_CORNER_TR', 'CONFIG_CORNER_BL', 'CONFIG_CORNER_BR',
  'CONFIG_UPPER_MIDDLE_LINE1', 'CONFIG_UPPER_MIDDLE_LINE2', 'CONFIG_BOTTOM_MIDDLE_LINE1', 'CONFIG_BOTTOM_MIDDLE_LINE2',
  'CONFIG_MIDDLE_LEFT_LINE1', 'CONFIG_MIDDLE_LEFT_LINE2', 'CONFIG_MIDDLE_RIGHT_LINE1', 'CONFIG_MIDDLE_RIGHT_LINE2'];
function slotUses(contentId, primNames) {
  var wanted = (primNames || []).map(function (n) { return PRIMS[n]; }).filter(function (v) { return !!v; });
  return SLOT_BASES.some(function (base) {
    var isCorner = base.indexOf('CONFIG_CORNER_') === 0;
    var contentKeys = isCorner ? [base] : [base + '_CONTENT', base + '_CONTENT_ANALOG'];
    var customKeys = [base + '_CUSTOM_PRIMS', base + '_CUSTOM_PRIMS_ANALOG'];
    if (contentKeys.some(function (k) { return getSetting(k, '0') === contentId; })) return true;
    return customKeys.some(function (k) {
      return String(getSetting(k, '') || '').split(',').some(function (entry) {
        return wanted.indexOf(parseInt(entry.split(':')[0], 10)) >= 0;
      });
    });
  });
}
function contentInUse(id, primNames) { return slotUses(id, primNames); }

function fetchAirQualityIfEnabled(cb) {
  if (!contentInUse('36', ['PRIM_AQI_TEXT', 'PRIM_AQI_VALUE'])) return cb({ aqiUs: null, aqiEu: null });
  extrasSource.fetchAirQuality(function (err, aqi) {
    servicelog.recordAttempt('airquality', err);
    if (err) {
      console.log('modern: air quality not available (Modern extras plugin) - ' + err.message);
      return cb({ aqiUs: null, aqiEu: null });
    }
    cb(aqi);
  });
}

// Aurora Kp and the ISS orbit both come from the extras plugin's space source: asked once, only when one is in use.
function fetchSpaceIfEnabled(lat, lon, cb) {
  var wantIss = contentInUse('83', ['PRIM_ISS_ICON', 'PRIM_ISS_NEXT_PASS']);
  var wantAurora = contentInUse('84', ['PRIM_AURORA_ICON', 'PRIM_AURORA_KP', 'PRIM_AURORA_KP_VALUE']);
  if (!wantIss && !wantAurora) return cb(0, 0, { kp: null }, 0);
  extrasSource.fetchSpace(function (err, space) {
    var issCode = 0, auroraCode = 0, kp = null;
    if (wantAurora) {
      var okKp = !err && space && typeof space.kp === 'number';
      auroraCode = servicelog.recordAttempt('aurora', okKp ? null : (err || new Error('no data'))).code;
      if (okKp) { kp = space.kp; auroraCode = 0; }
    }
    if (!wantIss) return cb(0, 0, { kp: kp }, auroraCode);
    if (err || !space) { issCode = servicelog.recordAttempt('iss', err || new Error('no data')).code; return cb(null, issCode, { kp: kp }, auroraCode); }
    iss.getIssPosition(space.issElements, lat, lon, function (issErr, pos) {
      var cls = servicelog.recordAttempt('iss', issErr);
      if (issErr) { console.log('modern: ISS not available - ' + issErr.message); return cb(null, cls.code, { kp: kp }, auroraCode); }
      cb(pos, 0, { kp: kp }, auroraCode);
    });
  });
}

function refreshAndSend(force, resendOnSkip) {
  console.log('modern: refresh starting' + (force ? ' (forced)' : ''));
  s_refreshGeneration++;
  var myGeneration = s_refreshGeneration;
  function isStale() { return myGeneration !== s_refreshGeneration; }

  getLocation(function (err, lat, lon, altitudeMeters) {
    if (isStale()) { console.log('modern: refresh superseded, discarding (location step)'); return; }
    if (err) {
      console.log('modern: LOCATION FAILED - ' + err.message);
      sendInvalid(1);
      return;
    }
    console.log('modern: location = ' + lat + ', ' + lon +
      (altitudeMeters ? (', altitude ' + Math.round(altitudeMeters) + 'm') : ''));

    if (!force && shouldSkipRefresh(lat, lon)) {
      if (!resendOnSkip) {
        console.log('modern: fetched recently and location has not changed enough - nothing to do');
        return;
      }
      if (resendLastFullData()) {
        console.log('modern: fetched recently and location has not changed enough - resent last known data to the watch instead of refetching');
        return;
      }
      console.log('modern: fetched recently and location has not changed enough, but nothing cached to resend - fetching after all');
    }

    var now = getEffectiveNow();
    var dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

    if (getSetting('CONFIG_TEST_MODE', 'false') === 'true') {
      console.log('modern: *** TEST MODE IS ON *** using simulated time ' + now.toString() +
        ' instead of the real current time (it only overrides what the PHONE calculates; ' +
        'the watch\'s own clock is separate).');
    }

    var astroData;
    try {
      var SUN_HORIZON = -0.833;   // the Sun's upper edge on the horizon, refraction included
      var riseSetFor = function (start, getter, horizon) { return astro.findRiseSet(start, lat, lon, getter, horizon); };
      var nextDayStart = new Date(dayStart.getTime() + 86400000);
      astroData = {
        moonPhase: astro.computeMoonPhase(now),
        riseSet: {
          sun: riseSetFor(dayStart, function (g) { return g.sunAlt; }, SUN_HORIZON),
          mercury: riseSetFor(dayStart, function (g) { return g.mercuryAlt; }),
          venus: riseSetFor(dayStart, function (g) { return g.venusAlt; }),
          mars: riseSetFor(dayStart, function (g) { return g.marsAlt; }),
          jupiter: riseSetFor(dayStart, function (g) { return g.jupiterAlt; }),
          saturn: riseSetFor(dayStart, function (g) { return g.saturnAlt; })
        },
        sunRiseTomorrow: riseSetFor(nextDayStart, function (g) { return g.sunAlt; }, SUN_HORIZON).rise,
        saturnRingOpenPct: astro.saturnRingOpenPct(now, lat, lon),
        meteorShower: astro.activeMeteorShower(now)
      };
    } catch (e) {
      console.log('modern: CALC FAILED - ' + e.message);
      if (!isStale()) sendInvalid(2);
      return;
    }
    console.log('modern: moon ' + astroData.moonPhase.illuminatedPct + '% lit, ' +
      (astroData.moonPhase.waxing ? 'waxing' : 'waning') +
      (astroData.meteorShower ? ('; ' + astroData.meteorShower.name + ' intensity ' + astroData.meteorShower.intensity) : ''));

    weatherSource.getSnapshot(lat, lon, now, function (snapErr, snapshot) {
      var weatherCls = servicelog.recordAttempt('weather', snapErr);
      if (snapErr) console.log('modern: weather fetch failed - ' + snapErr.message);
      // Sunrise and sunset: use the weather plugin's times (the ones Pebble OS shows in its own sunrise / sunset
      // notifications), so the complications and the notifications agree to the minute. Our own calculation
      // (above) stays as the fallback and for the days the plugin does not cover.
      var st = snapshot && snapshot.sunTimes;
      if (st) {
        if (st.todayRise) astroData.riseSet.sun.rise = st.todayRise;
        if (st.todaySet) astroData.riseSet.sun.set = st.todaySet;
        if (st.tomorrowRise) astroData.sunRiseTomorrow = st.tomorrowRise;
        console.log('modern: sun times from the weather plugin' + (st.todayRise ? ' rise ' + st.todayRise.toString().slice(16, 21) : '') +
          (st.todaySet ? ' set ' + st.todaySet.toString().slice(16, 21) : ''));
      }
      var locationName = rememberLocationName(snapshot.locationName);
      // the headline cloud cover is the next three hours' average from the extras plugin (none without it)
      var headlineCloud = snapshot.extrasOk && typeof snapshot.cloudOutlookPct === 'number' ? snapshot.cloudOutlookPct : 0;
      var headlineSources = snapshot.extrasOk && typeof snapshot.cloudOutlookPct === 'number' ? 1 : 0;

      fetchSpaceIfEnabled(lat, lon, function (issPos, issErrorCode, aurora, auroraErrorCode) {
        fetchAirQualityIfEnabled(function (aqi) {
          if (isStale()) { console.log('modern: refresh superseded, discarding (final step)'); return; }
          sendWeatherData({
            locationName: locationName,
            astro: astroData,
            issPos: issPos, issErrorCode: issErrorCode,
            headlineCloud: headlineCloud, headlineSources: headlineSources,
            weather: snapshot,
            weatherOk: !snapErr, weatherErrorCode: weatherCls.code,
            extraWeather: {
              windDirDeg: snapshot.windDirDeg, dewPointC: snapshot.dewPointC,
              pressureHpa: snapshot.pressureHpa, pressureTrend: snapshot.pressureTrend,
              aqiUs: aqi.aqiUs, aqiEu: aqi.aqiEu, altitudeMeters: altitudeMeters,
              auroraKpX10: (typeof aurora.kp === 'number') ? Math.round(aurora.kp * 10) : null,
              auroraErrorCode: auroraErrorCode,
              forecastTempC: snapshot.forecastTempC, forecastCondition: snapshot.forecastCondition, forecastCloud: snapshot.forecastCloud,
              forecastWx: snapshot.forecastWx, forecastRainPct: snapshot.forecastRainPct,
              borderHourly: snapshot.borderHourly,
              rainHourly: snapshot.rainHourly // hourly rain chance for the rain outlook complication
            }
          });
          markRefreshDone(lat, lon);
        });
      });
    });
  });
}

function scheduleRefresh() {
  if (refreshTimer) clearInterval(refreshTimer);
  var mins = updateIntervalMins();
  refreshTimer = setInterval(function () {
    if (lastBatterySaverPhase !== 0) return;
    refreshAndSend(false, false);
  }, mins * 60000);
  scheduleLocationCheck();
}

// Periodic "did the user travel far?" check (automatic location + the trigger switched on). It only looks at
// the position; the refresh itself goes through refreshAndSend, which applies the distance rule again.
function checkLocationChange() {
  if (lastBatterySaverPhase !== 0) return;
  if (getSetting('CONFIG_AUTO_LOC', 'true') === 'false' || getSetting('CONFIG_LOC_TRIGGER_ENABLED', 'true') === 'false') return;
  var lastLat = parseFloat(getSetting('CACHE_LAST_FETCH_LAT', ''));
  var lastLon = parseFloat(getSetting('CACHE_LAST_FETCH_LON', ''));
  if (isNaN(lastLat) || isNaN(lastLon) || !navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(
    function (pos) {
      permissions.mark('location', false);
      var km = haversineKm(pos.coords.latitude, pos.coords.longitude, lastLat, lastLon);
      if (km >= locationTriggerKm()) {
        console.log('modern: moved ' + Math.round(km) + ' km since the last refresh - refreshing');
        refreshAndSend(false, false);
      }
    },
    function (err) { if (err && err.code === 1) permissions.mark('location', true); },
    { timeout: 15000, maximumAge: 120000, enableHighAccuracy: false }
  );
}

function scheduleLocationCheck() {
  if (locationTimer) clearInterval(locationTimer);
  locationTimer = null;
  if (getSetting('CONFIG_AUTO_LOC', 'true') === 'false' || getSetting('CONFIG_LOC_TRIGGER_ENABLED', 'true') === 'false') return;
  var mins = parseInt(getSetting('CONFIG_LOC_CHECK_MINS', '15'), 10);
  if (isNaN(mins) || mins < 5) mins = 15;
  locationTimer = setInterval(checkLocationChange, Math.min(mins, 120) * 60000);
}

function startBatterySaverHourlyCheck() {
  if (batterySaverHourlyTimer) clearInterval(batterySaverHourlyTimer);
  batterySaverHourlyTimer = setInterval(function () {
    if (lastBatterySaverPhase === 0) return;
    var now = new Date();
    if (now.getMinutes() !== 0) return;
    var hourKey = now.getFullYear() + '-' + now.getMonth() + '-' + now.getDate() + '-' + now.getHours();
    if (hourKey === lastHourlyRefreshHourKey) return;
    lastHourlyRefreshHourKey = hourKey;
    refreshAndSend(false, false);
  }, 60000);
}

function setBatterySaverPhase(phase) {
  lastBatterySaverPhase = phase;
}

module.exports = {
  refreshAndSend: refreshAndSend,
  scheduleRefresh: scheduleRefresh,
  startBatterySaverHourlyCheck: startBatterySaverHourlyCheck,
  setBatterySaverPhase: setBatterySaverPhase,
  getLocation: getLocation
};
