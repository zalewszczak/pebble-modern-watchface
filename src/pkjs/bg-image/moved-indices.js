// Puts the downloaded copy of a moved bitmap indices style (data/moved-indices.js) into the "Downloaded" slot.
// Runs on the phone: the PNG comes from the watchface's GitHub folder, is decoded here (png-decode.js) into the
// 1-bit mask the watch keeps, stored like any picked download, and the stored style becomes 20 (Downloaded).
var platform = require('../platform');
var settings = require('../settings/settings');
var moved = require('../data/moved-indices');
var margins = require('../data/index-margins');
var markerImageSync = require('./marker-image-sync');
var pngDecode = require('./png-decode');
var githubFetch = require('../plugins/github-fetch');

var REPO = 'zalewszczak/pebble-modern-watchface';
var FOLDER = 'resources/extras/' + (platform.round ? 'round' : (platform.compact ? 'legacy' : 'square')) + '/indices';
var B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function b64urlEncode(bytes) {
  var out = '', i;
  for (i = 0; i + 2 < bytes.length; i += 3) {
    var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += B64URL.charAt(n >> 18) + B64URL.charAt((n >> 12) & 63) + B64URL.charAt((n >> 6) & 63) + B64URL.charAt(n & 63);
  }
  var rest = bytes.length - i;
  if (rest === 1) { var a = bytes[i] << 16; out += B64URL.charAt(a >> 18) + B64URL.charAt((a >> 12) & 63); }
  else if (rest === 2) { var b = (bytes[i] << 16) | (bytes[i + 1] << 8); out += B64URL.charAt(b >> 18) + B64URL.charAt((b >> 12) & 63) + B64URL.charAt((b >> 6) & 63); }
  return out;
}
function b64Decode(str) {
  var out = [], acc = 0, bits = 0, A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  for (var i = 0; i < str.length; i++) {
    var v = A.indexOf(str.charAt(i));
    if (v < 0) continue;
    acc = (acc << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1; }
  }
  return out;
}

function fetchBinary(url, cb) {
  githubFetch.fetchUrl(url, true, function (r) {
    if (r && r.b64 !== undefined) cb(null, b64Decode(r.b64));
    else cb(new Error((r && r.error) || 'no answer'));
  });
}

// The raw file URL comes from the folder listing (same as the settings page), so the branch need not be known here.
function downloadUrl(file, cb) {
  githubFetch.fetchUrl('https://api.github.com/repos/' + REPO + '/contents/' + FOLDER + '/' + file, false, function (r) {
    try {
      var j = JSON.parse(r.text);
      if (j && j.download_url) { cb(null, j.download_url); return; }
    } catch (e) { }
    cb(new Error((r && r.error) || 'file not found in the GitHub folder'));
  });
}

// What the stored download is called when it is a moved style (the file name, like a pick in the settings page).
function storedFor(file) {
  var c = markerImageSync.current();
  return !!c && c.name === file;
}

var s_busy = false;
var s_waiting = [];

// fetch + decode + store the image of a moved style id; cb(ok)
function ensure(id, cb) {
  var m = moved.lookup(id);
  if (!m) { cb(false); return; }
  if (storedFor(m.file)) { cb(true); return; }
  downloadUrl(m.file, function (err, url) {
    if (err) { console.log('modern: index ' + m.file + ' - ' + err.message); cb(false); return; }
    fetchBinary(url, function (err2, bytes) {
      if (err2) { console.log('modern: index download - ' + err2.message); cb(false); return; }
      try {
        var mask = pngDecode.decodeMask(bytes);
        if (mask.w > platform.w || mask.h > platform.h) throw new Error('image larger than the screen');
        markerImageSync.applyUpdate({ name: m.file, w: mask.w, h: mask.h, data: b64urlEncode(mask.bytes),
          meta: { name: moved.titleOf(id), margins: margins.forStyle(id) } });
        cb(storedFor(m.file));
      } catch (e) { console.log('modern: index decode - ' + e.message); cb(false); }
    });
  });
}

// If the stored indices style is a moved one, switch to the downloaded copy. cb(changed) when done (or at once).
function resolve(cb) {
  var id = parseInt(settings.getSetting('CONFIG_BIG_ANALOG_MARKER_STYLE', '3'), 10);
  if (!moved.isMoved(id)) { cb(false); return; }
  s_waiting.push(cb);
  if (s_busy) return;
  s_busy = true;
  ensure(id, function (ok) {
    s_busy = false;
    var waiting = s_waiting; s_waiting = [];
    var still = parseInt(settings.getSetting('CONFIG_BIG_ANALOG_MARKER_STYLE', '3'), 10);
    var changed = false;
    if (ok && still === id) {
      settings.setSetting('CONFIG_LAST_INDEX_STYLE', String(id));
      settings.setSetting('CONFIG_BIG_ANALOG_MARKER_STYLE', '20');
      changed = true;
    }
    waiting.forEach(function (f) { try { f(changed); } catch (e) { } });
    if (!changed && moved.isMoved(still) && still !== id) resolve(function () { });
  });
}

module.exports = { resolve: resolve, ensure: ensure, b64urlEncode: b64urlEncode };
