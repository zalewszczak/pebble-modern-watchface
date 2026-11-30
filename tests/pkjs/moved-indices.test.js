const test = require('node:test');
const assert = require('node:assert');
const zlib = require('node:zlib');

const store = {};
global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
global.Pebble = { getActiveWatchInfo: () => ({ platform: 'emery' }), addEventListener() {} };

function crc(buf) {
  let r = 0xffffffff;
  for (const b of buf) { let c = (r ^ b) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; r = c ^ (r >>> 8); }
  return (r ^ 0xffffffff) >>> 0;
}
function chunk(tag, data) {
  const l = Buffer.alloc(4); l.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(tag), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([l, td, c]);
}
// RGBA PNG, white pixels with the given alpha function
function rgbaPng(w, h, alphaAt) {
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  const rows = [];
  for (let y = 0; y < h; y++) { const r = [0]; for (let x = 0; x < w; x++) r.push(255, 255, 255, alphaAt(x, y)); rows.push(Buffer.from(r)); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

test('png-decode: alpha >= 128 becomes ink, in the watch mask layout', () => {
  const dec = require('../../src/pkjs/bg-image/png-decode');
  const a = (x, y) => ((x + y) % 4 === 0 ? 255 : ((x * y) % 5 === 0 ? 100 : 0));
  const m = dec.decodeMask(rgbaPng(37, 9, a));
  assert.strictEqual(m.w, 37); assert.strictEqual(m.h, 9);
  const stride = 8;
  for (let y = 0; y < 9; y++) for (let x = 0; x < 37; x++) {
    assert.strictEqual((m.bytes[y * stride + (x >> 3)] >> (x & 7)) & 1, a(x, y) >= 128 ? 1 : 0, x + ',' + y);
  }
  assert.throws(() => dec.decodeMask([1, 2, 3, 4, 5, 6, 7, 8, 9]), /not a PNG/);
});

test('moved styles: the watch gets style 20 and the old spacing until the image is stored', () => {
  const settings = require('../../src/pkjs/settings/settings');
  const codecs = require('../../src/pkjs/settings/settings-codecs');
  const margins = require('../../src/pkjs/data/index-margins');
  settings.setSetting('CONFIG_INDEX_MARGIN_AUTO', 'true');
  settings.setSetting('CONFIG_BIG_ANALOG_MARKER_STYLE', '6');
  assert.strictEqual(codecs.bigAnalogMarkerStyleCode(), 20);
  assert.deepStrictEqual(codecs.indexMarginsBytes(), [1].concat(margins.forStyle(6)));
  settings.setSetting('CONFIG_BIG_ANALOG_MARKER_STYLE', '5');
  assert.strictEqual(codecs.bigAnalogMarkerStyleCode(), 5);
  assert.deepStrictEqual(codecs.indexMarginsBytes(), [0, 0, 0, 0, 0]);
});

test('moved styles: resolve downloads, decodes, stores and switches the style to Downloaded', (t, done) => {
  const gh = require('../../src/pkjs/plugins/github-fetch');
  const png = rgbaPng(200, 228, (x, y) => (x === y ? 255 : 0));
  const asked = [];
  gh.fetchUrl = (url, binary, reply) => {
    asked.push(url);
    if (!binary) reply({ status: 200, text: JSON.stringify({ download_url: 'https://raw.githubusercontent.com/x/y/main/resources/extras/square/indices/bell_background.png' }) });
    else reply({ status: 200, b64: png.toString('base64') });
  };
  const settings = require('../../src/pkjs/settings/settings');
  const sync = require('../../src/pkjs/bg-image/marker-image-sync');
  sync.applyUpdate({ clear: true });
  settings.setSetting('CONFIG_BIG_ANALOG_MARKER_STYLE', '6');
  require('../../src/pkjs/bg-image/moved-indices').resolve((changed) => {
    assert.strictEqual(changed, true);
    assert.strictEqual(settings.getSetting('CONFIG_BIG_ANALOG_MARKER_STYLE', ''), '20');
    assert.strictEqual(settings.getSetting('CONFIG_LAST_INDEX_STYLE', ''), '6');
    const cur = sync.current();
    assert.strictEqual(cur.name, 'bell_background.png');
    assert.strictEqual(cur.w, 200);
    assert.deepStrictEqual(cur.meta.margins, require('../../src/pkjs/data/index-margins').forStyle(6));
    assert.ok(/contents\/resources\/extras\/square\/indices\/bell_background\.png$/.test(asked[0]));
    sync.applyUpdate({ clear: true });
    // a style inside the app is left alone
    settings.setSetting('CONFIG_BIG_ANALOG_MARKER_STYLE', '4');
    require('../../src/pkjs/bg-image/moved-indices').resolve((c2) => { assert.strictEqual(c2, false); done(); });
  });
});
