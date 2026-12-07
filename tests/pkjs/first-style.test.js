// A platform without a saved look gets the first example style of its shape (src/pkjs/settings/first-style.js).
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const MOD = path.join(__dirname, '../../src/pkjs/settings/first-style.js');
function run(platformName, store) {
  const code = `
    const store = ${JSON.stringify(store)};
    global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] };
    global.Pebble = { getActiveWatchInfo: () => ({ platform: ${JSON.stringify(platformName)} }) };
    const m = require(${JSON.stringify(MOD)});
    m.init();
    const info = { pending: m.pending(), applied: null };
    m.run(a => { info.applied = a; });
    console.log(JSON.stringify({ info, store }));`;
  return JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8' }).trim().split('\n').pop());
}
const P = require('../../src/pkjs/example-style-presets');   // square (the test process is not a round/B&W watch)

test('a platform with no settings gets example style 1 from the phone code, no download', () => {
  const e = run('emery', { CONFIG_TEMP_UNIT: 'F' });
  assert.strictEqual(e.info.applied, true);
  assert.strictEqual(e.store.CONFIG_HAND_HOUR_WIDTH, P['1'].preset.handHourWidth);
  assert.strictEqual(e.store.CONFIG_FIRST_STYLE_DONE, '1');
  assert.strictEqual(e.store.CONFIG_TEMP_UNIT, 'F');
  const g = run('gabbro', {});
  assert.strictEqual(g.info.applied, true);
  assert.ok(g.store.CONFIG_HAND_HOUR_WIDTH_R !== undefined);
  const f = run('flint', {});
  assert.strictEqual(f.info.applied, true);
  assert.ok(f.store.CONFIG_HAND_HOUR_WIDTH_BW !== undefined);
});

test('a platform that already has a look is left alone', () => {
  const r = run('emery', { CONFIG_HAND_HOUR_STYLE: '2' });
  assert.strictEqual(r.info.applied, false);
  assert.strictEqual(r.store.CONFIG_HAND_HOUR_WIDTH, undefined);
  assert.strictEqual(run('gabbro', { CONFIG_HAND_HOUR_STYLE: '2' }).info.applied, true); // another platform's look does not count
});

test('it is applied only once', () => {
  const r = run('emery', {});
  assert.strictEqual(run('emery', r.store).info.applied, false);
});
