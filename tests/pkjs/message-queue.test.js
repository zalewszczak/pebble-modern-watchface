// Watch messages: chunks stay split by message type (the watch inbox buffer is sized for one type), and an
// unchanged refresh sends nothing (delta sending in comms/message-queue.js).
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '../../src/pkjs');
const INBOX = parseInt(require('fs').readFileSync(path.join(__dirname, '../../src/c/data/watch_data.h'), 'utf8').match(/#define APPMSG_INBOX_SIZE (\d+)/)[1], 10); // APPMSG_INBOX_SIZE in src/c/data/watch_data.h

function run(platformName, script) {
  const code = `
    const store = {};
    global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] };
    global.Pebble = { getActiveWatchInfo: () => ({ platform: ${JSON.stringify(platformName)} }), addEventListener() {},
      enumeratePlugins: () => [], sendAppMessage(d, ok) { sent.push(JSON.parse(JSON.stringify(d))); setImmediate(ok); } };
    const sent = [];
    const realTimeout = global.setTimeout;
    global.setTimeout = (f, ms) => realTimeout(f, ms >= 5000 ? 0 : ms);   // skip the phone startup delay
    const queue = require(${JSON.stringify(ROOT + '/comms/message-queue.js')});
    const encoder = require(${JSON.stringify(ROOT + '/comms/message-encoder.js')});
    const schema = require(${JSON.stringify(ROOT + '/comms/message-schema.js')});
    const wait = () => new Promise(r => realTimeout(r, 30));
    (async () => { await wait(); ${script} })().then(() => process.exit(0));`;
  return JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8' }).trim().split('\n').pop());
}

// Rough AppMessage size: 1 byte dictionary header, 7 bytes per tuple + the value.
const SIZE = `function size(d) { let n = 1; for (const k of Object.keys(d)) { const v = d[k];
  n += 7 + (Array.isArray(v) ? v.length : (typeof v === 'string' ? v.length + 1 : 4)); } return n; }`;

for (const p of ['emery', 'gabbro', 'flint']) {
  test('every chunk is of one message type and fits the watch inbox (' + p + ')', () => {
    const r = run(p, SIZE + `
      encoder.sendFlatDict(encoder.buildFullKeysetDict());
      await wait(); await wait(); await wait();
      const out = sent.map(d => ({ type: d.MESSAGE_TYPE, size: size(d),
        mixed: Object.keys(d).some(k => k !== 'MESSAGE_TYPE' && schema.KEY_TYPE_MAP[k] !== d.MESSAGE_TYPE) }));
      console.log(JSON.stringify(out));`);
    if (process.env.SHOW_SIZES) console.log(p, JSON.stringify(r));
    assert.ok(r.length > 0);
    r.forEach(c => {
      assert.strictEqual(c.mixed, false, 'a chunk mixes message types');
      assert.ok(c.size <= INBOX, 'type ' + c.type + ' chunk is ' + c.size + ' bytes, inbox is ' + INBOX);
    });
    assert.strictEqual(new Set(r.map(c => c.type)).size, r.length, 'one chunk per type');
  });
}

test('a second identical send transmits nothing; a changed key transmits only that key', () => {
  const r = run('emery', `
    const dict = () => ({ DATA_VALID: 1, WEATHER_ERROR_CODE: 0, SUN_RISE: 1000, SUN_SET: 2000 });
    encoder.sendFlatDict(dict());
    await wait(); await wait(); await wait(); await wait();
    const first = sent.length;
    encoder.sendFlatDict(dict());
    await wait(); await wait();
    const second = sent.length - first;
    const d2 = dict(); d2.SUN_SET = 2500;
    encoder.sendFlatDict(d2);
    await wait(); await wait();
    const third = sent.slice(first + second).map(d => Object.keys(d).filter(k => k !== 'MESSAGE_TYPE'));
    queue.resetKnown();
    encoder.sendFlatDict(dict());
    await wait(); await wait(); await wait(); await wait();
    console.log(JSON.stringify({ first, second, third, afterReset: sent.length - first - second - third.length }));`);
  assert.ok(r.first > 1);
  assert.strictEqual(r.second, 0);
  assert.deepStrictEqual(r.third, [['SUN_SET']]);
  assert.ok(r.afterReset >= r.first - 1, 'after a reset everything is sent again');
});
