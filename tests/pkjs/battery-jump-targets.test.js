'use strict';
// Every row of the battery estimate jumps to a settings element by its id: when settings move or are renamed, this fails instead of the jump silently doing nothing.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

test('battery estimate jump targets exist in the settings page', () => {
  global.Pebble = { getActiveWatchInfo: () => ({ platform: 'emery' }) };
  global.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, length: 0, key() { return null; } };
  const { buildConfigHtml } = require('../../src/pkjs/config-page.js');
  const html = buildConfigHtml({ bottomStyle: 'digital', liveMode: false });
  const src = fs.readFileSync(path.join(__dirname, '../../src/pkjs/config/config-battery.js'), 'utf8');
  const table = src.slice(src.indexOf('var BATT_JUMP = {'), src.indexOf("function battJump"));
  const popups = ['hands', 'background', 'border'];
  let checked = 0;
  for (const m of table.matchAll(/(\w+): \[("[^"]+"(?:, "[^"]+")*)\]/g)) {
    const parts = m[2].split(',').map((x) => x.trim().replace(/"/g, ''));
    if (popups.includes(parts[0])) continue;   // popups are built when opened
    const elementId = parts[2];
    assert.ok(html.includes('id="' + elementId + '"'), 'jump "' + m[1] + '" points at missing element #' + elementId);
    checked++;
  }
  assert.ok(checked >= 10);
});
