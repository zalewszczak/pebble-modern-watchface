// The watch inbox (APPMSG_INBOX_SIZE) must hold the largest message the phone can send: every chunk type with its
// largest possible content, and one background picture chunk.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..', '..');
const header = fs.readFileSync(path.join(root, 'src/c/data/watch_data.h'), 'utf8');
const define = (name) => parseInt(header.match(new RegExp('#define ' + name + ' (\\d+)'))[1], 10);
const INBOX = define('APPMSG_INBOX_SIZE');
const SLOT_TABLE = (header.match(/#define PHONE_SLOTS_BYTES (\d+)/g) || []).map((l) => parseInt(l.split(' ')[2], 10)).reduce((a, b) => Math.max(a, b));
const TUPLE = 7;   // bytes of overhead per key

test('every chunk the phone sends fits the watch inbox, with the phone slot table full', () => {
  const code = `
    const store = {};
    global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] };
    global.Pebble = { getActiveWatchInfo: () => ({ platform: 'emery' }), sendAppMessage() {}, addEventListener() {} };
    const enc = require(${JSON.stringify(path.join(root, 'src/pkjs/comms/message-encoder.js'))});
    const sch = require(${JSON.stringify(path.join(root, 'src/pkjs/comms/message-schema.js'))});
    const dict = enc.buildFullKeysetDict();
    const sz = v => typeof v === 'string' ? Buffer.byteLength(v) + 1 : (Array.isArray(v) ? v.length : 4);
    const out = {};
    Object.keys(dict).forEach(k => { const t = sch.KEY_TYPE_MAP[k]; (out[t] = out[t] || { bytes: 1 + ${TUPLE}, keys: [] });
      out[t].bytes += ${TUPLE} + sz(dict[k]); out[t].keys.push(k); });
    console.log(JSON.stringify(out));`;
  const types = JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8' }).trim().split('\n').pop());
  const schema = require(path.join(root, 'src/pkjs/comms/message-schema.js'));
  const features = types[schema.MSG_TYPE.FEATURES];
  assert.ok(features, 'a features chunk exists');
  // keys that have no content yet in this run: the slot table, the media text and the grid text at full size
  const worst = {
    PHONE_SLOTS: TUPLE + SLOT_TABLE, MEDIA_INFO: TUPLE + 5, GRID_PHONE: TUPLE + 12,
  };
  let featuresMax = features.bytes;
  Object.keys(worst).forEach((k) => { if (schema.KEY_TYPE_MAP[k] === schema.MSG_TYPE.FEATURES && features.keys.indexOf(k) < 0) featuresMax += worst[k]; });
  assert.ok(featuresMax <= INBOX, 'features chunk can reach ' + featuresMax + ' bytes, inbox is ' + INBOX);
  Object.keys(types).forEach((t) => assert.ok(types[t].bytes <= INBOX, 'type ' + t + ' is ' + types[t].bytes + ' bytes, inbox is ' + INBOX));
  const art = schema.KEY_TYPE_MAP.MEDIA_ART;
  assert.notStrictEqual(art, schema.MSG_TYPE.FEATURES, 'the media art has its own chunk');
  assert.ok(1 + 2 * TUPLE + 256 <= INBOX);
});

test('a background picture message fits the inbox', () => {
  const sync = fs.readFileSync(path.join(root, 'src/pkjs/bg-image/bg-image-sync.js'), 'utf8');
  const per = parseInt(sync.match(/PERSIST_CHUNK_BYTES = (\d+)/)[1], 10) * parseInt(sync.match(/MESSAGE_PAYLOAD_BYTES = PERSIST_CHUNK_BYTES \* (\d+)/)[1], 10);
  assert.ok(1 + 3 * TUPLE + 8 + per <= INBOX, 'a picture message is ' + (1 + 3 * TUPLE + 8 + per) + ' bytes, inbox is ' + INBOX);
});
