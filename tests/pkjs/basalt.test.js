// Pebble Time (basalt): a colour watch with flint's 144x168 geometry and 64 KB app region.
// compact = flint, diorite, basalt (small limits, 1-bit art, no pictures); mono = flint, diorite only (1-bit screen).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const ROOT = path.join(__dirname, '../..');

function platformOf(name) {
  const code = `global.Pebble = { getActiveWatchInfo: () => ({ platform: ${JSON.stringify(name)} }) };
    global.localStorage = { getItem: () => null, setItem() {} };
    const p = require(${JSON.stringify(path.join(ROOT, 'src/pkjs/platform.js'))});
    console.log(JSON.stringify({ compact: p.compact, mono: p.mono, bw: p.bw, round: p.round, w: p.w, h: p.h, suffix: p.suffix,
      byte: p.bwByte(0xFC), font: p.bwFont(40, 27), keep: p.bwFont(5, 27) }));`;
  return JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8' }).trim().split('\n').pop());
}

test('platform flags: basalt is compact but not mono', () => {
  const b = platformOf('basalt'), f = platformOf('flint'), e = platformOf('emery'), g = platformOf('gabbro');
  assert.deepStrictEqual([b.compact, b.mono, b.round, b.w, b.h, b.suffix], [true, false, false, 144, 168, '_BA']);
  assert.deepStrictEqual([f.compact, f.mono, f.suffix], [true, true, '_BW']);
  assert.deepStrictEqual([e.compact, e.mono, e.w, e.h, e.suffix], [false, false, 200, 228, '']);
  assert.deepStrictEqual([g.compact, g.mono, g.suffix], [false, false, '_R']);
});

test('basalt keeps colours (bwByte is the identity) but uses the compact font list', () => {
  const b = platformOf('basalt'), f = platformOf('flint');
  assert.strictEqual(b.byte, 0xFC);
  assert.strictEqual(f.byte, 0xFF); // flint: thresholded to white
  assert.strictEqual(b.font, 27);   // a font the compact watches do not ship falls back to Digital Dream
  assert.strictEqual(b.keep, 5);
});

test('basalt resources: every flint/diorite entry is built for basalt too, and the target list names it', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).pebble;
  assert.ok(pkg.targetPlatforms.includes('basalt'));
  const legacy = pkg.resources.media.filter((m) => (m.targetPlatforms || []).includes('flint'));
  assert.ok(legacy.length > 30);
  legacy.forEach((m) => assert.ok(m.targetPlatforms.includes('basalt'), m.name));
  pkg.resources.media.filter((m) => (m.targetPlatforms || []).includes('emery') || (m.targetPlatforms || []).includes('gabbro'))
    .forEach((m) => assert.ok(!m.targetPlatforms.includes('basalt'), m.name + ' (picture/colour art) must stay off basalt'));
});

test('C code for basalt only names resources that exist for basalt (preprocessed with a stub pebble.h)', (t) => {
  if (spawnSync('gcc', ['--version']).status !== 0) return t.skip('no gcc');
  const stub = fs.mkdtempSync(path.join(os.tmpdir(), 'stub-'));
  fs.writeFileSync(path.join(stub, 'pebble.h'), '');
  const media = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).pebble.resources.media;
  const have = new Set(media.filter((m) => !m.targetPlatforms || m.targetPlatforms.includes('basalt')).map((m) => 'RESOURCE_ID_' + m.name));
  const files = [];
  (function walk(d) { fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (p.endsWith('.c')) files.push(p);
  }); })(path.join(ROOT, 'src/c'));
  const missing = [];
  files.forEach((f) => {
    const out = execFileSync('gcc', ['-E', '-P', '-I', stub, '-DPBL_COLOR', '-DPBL_RECT', '-DPBL_PLATFORM_BASALT', f], { encoding: 'utf8' });
    (out.match(/RESOURCE_ID_\w+/g) || []).forEach((id) => { if (!have.has(id)) missing.push(id + ' in ' + path.relative(ROOT, f)); });
  });
  assert.deepStrictEqual(missing, []);
});

test('C code: basalt compiles out picture and full-colour code, keeps the colour ring and the ticker', () => {
  const c = (f) => fs.readFileSync(path.join(ROOT, 'src/c', f), 'utf8');
  assert.match(c('platform/platform_class.h'), /defined\(PBL_BW\) \|\| defined\(PBL_PLATFORM_BASALT\)/);
  assert.match(c('rendering/dial/bg_picture.c'), /#ifndef MODERN_COMPACT/);
  assert.match(c('features/feature_icon_assets.h'), /#ifdef MODERN_PICTURES\n#define ICON_FULLCOLOR_ID/);
  assert.match(c('rendering/dial/dial_cache.c'), /defined\(MODERN_COMPACT\) && !defined\(PBL_BW\)/); // basalt: no 24 KB dial cache
  assert.match(c('features/primitives/text_ticker.c'), /#ifdef PBL_COLOR/);
  assert.match(c('rendering/dial/weather_border.c'), /#ifdef PBL_BW/); // the density pattern is only the 1-bit ring
  assert.match(c('features/feature_health.c'), /!defined\(PBL_PLATFORM_BASALT\)/); // no heart-rate sensor
});
