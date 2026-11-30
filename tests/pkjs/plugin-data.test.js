'use strict';
const test = require('node:test');
const assert = require('node:assert');
const pd = require('../../src/pkjs/weather/plugin-data.js');

test('seriesOf reads the documented layout and the flat layout', () => {
  const a = pd.seriesOf({ series: { start: 1000, stepSec: 3600, numericValue: { values: [1, null, 3], unit: 'C' } } }, 'numericValue');
  assert.strictEqual(a.stepMs, 3600000);
  assert.strictEqual(a.values.length, 3);
  const b = pd.seriesOf({ 'series.numericValue': { start: 1000, stepSec: 86400, values: [5] } }, 'numericValue');
  assert.strictEqual(b.stepMs, 86400000);
  assert.strictEqual(pd.seriesOf({}, 'numericValue'), null);
});

test('valueAt picks the slot, null outside and for gaps', () => {
  const s = pd.seriesOf({ series: { start: 0, stepSec: 3600, numericValue: { values: [10, null, 30] } } }, 'numericValue');
  assert.strictEqual(pd.valueAt(s, 0, 'num'), 10);
  assert.strictEqual(pd.valueAt(s, 3600000, 'num'), null);
  assert.strictEqual(pd.valueAt(s, 7200000 + 5, 'num'), 30);
  assert.strictEqual(pd.valueAt(s, 3 * 3600000, 'num'), null);
});

test('no Open-Meteo, NOAA, CelesTrak or PayPal domains are declared any more', () => {
  const pkg = require('../../package.json');
  const doms = pkg.pebble.usesPermissions.filter(p => p.name === 'Internet').flatMap(p => p.parameters.domains);
  for (const bad of ['open-meteo', 'noaa', 'celestrak', 'paypal']) assert.ok(!doms.some(d => d.includes(bad)), bad);
  pkg.pebble.usesPermissions.forEach(p => assert.ok(p.reason && p.reason.length > 20, p.name));
});
