// Settings page: top-bar buttons stay in one scrolling row; the color scheme picker shows live watch previews.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');

function buildPage() {
  const code = `
    global.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, length: 0, key: () => null };
    global.Pebble = { getActiveWatchInfo: () => ({ platform: 'emery' }), addEventListener() {}, sendAppMessage() {} };
    process.stdout.write(require(${JSON.stringify(path.join(ROOT, 'src/pkjs/config-page.js'))}).buildConfigHtml({ nightEnabled: true }));`;
  return execFileSync(process.execPath, ['-e', code], { encoding: 'utf8', maxBuffer: 1 << 26 });
}
const html = buildPage();

test('top bar buttons do not wrap: one row that scrolls sideways', () => {
  const rules = html.match(/\.top-bar-actions\s*\{[^}]*\}/g) || [];
  const last = rules[rules.length - 1];
  assert.ok(/flex-wrap:\s*nowrap/.test(last), last);
  assert.ok(/overflow-x:\s*auto/.test(last), last);
  assert.ok(!rules.some((r) => /flex-wrap:\s*wrap/.test(r)), 'no rule may let the buttons wrap');
});

test('color scheme picker: Day/Night buttons and one live watch preview per scheme', () => {
  assert.ok(html.includes('id="colorPresetSchemeGroup"'));
  assert.ok(html.includes("setColorPresetScheme('day')") && html.includes("setColorPresetScheme('night')"));
  assert.ok(html.includes('function renderPreviewInto(canvas, colors)'), 'the preview renderer takes any canvas + colors');
  assert.ok(/renderPreviewInto\(canvases\[idx\], items\[idx\]\.c\)/.test(html), 'every grid cell renders the watch with its own scheme');
  assert.ok(html.includes('var COLOR_PICKER_COLUMNS = 3;'));
  assert.ok(html.includes('class="cs-name"') || html.includes('cs-name'));
});

test('rain outlook uses H and D without a space', () => {
  const src = require('node:fs').readFileSync(path.join(ROOT, 'src/pkjs/comms/phone-slots.js'), 'utf8');
  assert.ok(!/' hours?'|' days?'|' h'/.test(src.split('function rainOutlook')[1].split('function forecastRule')[0]));
});

test('icon atlas generator keeps the outline mask and the C side uses it', () => {
  const fs = require('node:fs');
  const gen = fs.readFileSync(path.join(ROOT, 'scripts/generate-icon-atlas.py'), 'utf8');
  assert.ok(gen.includes('ICON_FULLCOLOR_RIM_LIGHT_MASK'));
  const atlas = fs.readFileSync(path.join(ROOT, 'src/c/features/feature_icon_atlas.c'), 'utf8');
  assert.ok(atlas.includes('ICON_FULLCOLOR_RIM_LIGHT_MASK'));
  const fc = fs.readFileSync(path.join(ROOT, 'src/c/features/feature_forecast_offset_icons.c'), 'utf8');
  assert.ok(/if \(style == 2\) style = 0;/.test(fc), 'forecast hour glyphs have no full color art');
});
