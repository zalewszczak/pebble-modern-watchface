// The B&W (144x168) example styles use hand-tuned smaller hands than the colour table: never longer than the screen allows.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const MOD = path.join(__dirname, '../../src/pkjs/example-style-presets.js');
function load(platformName) {
  const code = `global.Pebble = { getActiveWatchInfo: () => ({ platform: ${JSON.stringify(platformName)} }) };
    global.localStorage = { getItem: () => null, setItem() {} };
    console.log(JSON.stringify(require(${JSON.stringify(MOD)})));`;
  return JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8' }).trim().split('\n').pop());
}
test('legacy hand sizes are smaller than the square ones but still real hands', () => {
  const sq = load('emery'), lg = load('flint');
  let checked = 0;
  Object.keys(sq).forEach((k) => {
    ['Hour', 'Min', 'Sec'].forEach((h) => ['Length', 'Width', 'BackOffset'].forEach((f) => {
      const a = parseInt(sq[k].preset['hand' + h + f], 10), b = parseInt(lg[k].preset['hand' + h + f], 10);
      if (a > 0) { assert.ok(b >= 1 && (f !== 'Length' || b <= a), k + h + f + ' ' + b + ' vs ' + a); checked++; }
      else assert.ok(!isNaN(b), k + h + f);
      if (f === 'Length') assert.ok(b <= 90, k + h + ' must fit the 144x168 screen');
    }));
  });
  assert.ok(checked > 40);
});

test('hand presets: B&W table has the same presets, shorter hands, same shapes', () => {
  const code = `global.Pebble = { getActiveWatchInfo: () => ({ platform: 'flint' }) };
    global.localStorage = { getItem: () => null, setItem() {} };
    const l = require(${JSON.stringify(path.join(__dirname, '../../src/pkjs/presets-lookups.js'))});
    console.log(JSON.stringify({ c: l.HAND_PRESETS, b: l.HAND_PRESETS_LEGACY }));`;
  const { c, b } = JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8' }).trim().split('\n').pop());
  assert.deepStrictEqual(Object.keys(b), Object.keys(c));
  Object.keys(c).forEach((k) => ['hour', 'min', 'sec'].forEach((h) => {
    const a = parseInt(c[k][h].Length, 10), x = parseInt(b[k][h].Length, 10);
    assert.ok(x >= 1 && x <= a && x <= 90, k + h + ' ' + x + ' vs ' + a);
    assert.strictEqual(b[k][h].Style, c[k][h].Style);
  }));
  assert.ok(parseInt(b['1'].min.Length, 10) < parseInt(c['1'].min.Length, 10));
});
