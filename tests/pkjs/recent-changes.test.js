// Covers the settings and data changes of the last revisions: decoupled outlines, shake animation modes, data-hungry
// complications in every slot kind, mirrored settings and the shipped starter styles.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..', '..');

function inNode(platformName, store, body) {
  const code = `
    const store = ${JSON.stringify(store)};
    global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] };
    global.Pebble = { getActiveWatchInfo: () => ({ platform: ${JSON.stringify(platformName)} }), addEventListener() {}, sendAppMessage() {} };
    ${body}`;
  return JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8', cwd: ROOT }).trim().split('\n').pop());
}

test('hand outline: Off / thin / thick, independent of the complications outline', () => {
  const r = (v) => inNode('emery', { CONFIG_HAND_HOUR_OUTLINE_ENABLED: v, CONFIG_OUTLINE_ENABLED: '2' },
    "console.log(JSON.stringify(require('./src/pkjs/settings/settings-codecs').handHourOutlineEnabledCode()))");
  assert.deepStrictEqual([r('false'), r('true'), r('thick')], [0, 1, 2]);
});

test('centre circle outline: off, 0..2 thin, t0..t2 thick', () => {
  const r = (v) => inNode('emery', { CONFIG_CENTER_CIRCLE_OUTLINE: v },
    "console.log(JSON.stringify(require('./src/pkjs/settings/settings-codecs').centerCircleOutlineCode()))");
  assert.deepStrictEqual(['off', '0', '1', '2', 't0', 't1', 't2'].map(r), [0, 1, 2, 3, 4, 5, 6]);
});

test('shake animation: bit1 smooth second, bit2 all complications flip, bit8 only show-on-shake ones flip', () => {
  const r = (v) => inNode('emery', { CONFIG_SHAKE_ANIM_MODE: String(v) },
    "console.log(JSON.stringify(require('./src/pkjs/settings/settings-codecs').shakeAnimModeCode()))");
  assert.strictEqual(r(0), 0);
  assert.strictEqual(r(1), 1);
  assert.strictEqual(r(2), 2);
  assert.strictEqual(r(3), 3);
  assert.strictEqual(r(8), 4, 'only-shake flip travels as bit 4 on the wire');
  assert.strictEqual(r(9), 5);
});

test('AQI, ISS and aurora are fetched when used in ANY slot, also analog and hand-built ones', () => {
  // the helper may not be exported; fall back to reading the source for the structure
  const src = fs.readFileSync(path.join(ROOT, 'src/pkjs/refresh-manager.js'), 'utf8');
  assert.match(src, /_CONTENT_ANALOG/);
  assert.match(src, /_CUSTOM_PRIMS_ANALOG/);
  assert.match(src, /PRIM_AQI_TEXT/);
  assert.match(src, /PRIM_ISS_NEXT_PASS/);
  assert.match(src, /PRIM_AURORA_KP_VALUE/);
  const prims = require(path.join(ROOT, 'src/pkjs/config/primitive-ids-generated'));
  ['PRIM_AQI_TEXT', 'PRIM_AQI_VALUE', 'PRIM_ISS_ICON', 'PRIM_ISS_NEXT_PASS', 'PRIM_AURORA_ICON', 'PRIM_AURORA_KP', 'PRIM_AURORA_KP_VALUE', 'PRIM_METEOR_SHOWER_NAME']
    .forEach((n) => assert.ok(prims[n] !== undefined, n + ' must exist'));
});

test('meteor shower uses the colour flag that follows the scheme', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/pkjs/comms/phone-slots.js'), 'utf8');
  assert.match(src, /meteorGradientColorByte\(a\.meteorIntensity\), 0\)/);
});

test('settings page: every shake option, the mirrored controls and the shadow tab exist', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/pkjs/config-page.js'), 'utf8');
  ['Animate all complications', 'show on shake', 'Border: show only on shake', 'Semi-transparent hands', 'Smooth second hand'].forEach((t) => assert.ok(src.includes(t), t));
  ['dupShakeTranslucent', 'dupShakeSmooth', 'dupStartHands', 'dupBgAutoScheme', 'dupSlotStepGoal', 'weatherIconStyleTrigger2'].forEach((t) => assert.ok(src.includes(t), t));
  assert.match(src, /handShadowBodyHtml\('hour'\)/);
  const marker = fs.readFileSync(path.join(ROOT, 'src/pkjs/config/config-marker-popup.js'), 'utf8');
  ['dupBgAnimMode', 'dupIndexMarginAuto', 'dupIndexMargin'].forEach((t) => assert.ok(marker.includes(t), t));
});

test('starter styles: three per platform shape, valid, no unknown values, personas differ', () => {
  const titles = {};
  ['square', 'round', 'legacy'].forEach((shape) => {
    for (let n = 1; n <= 3; n++) {
      const dir = path.join(ROOT, 'resources', 'extras', shape, 'styles');
      const j = JSON.parse(fs.readFileSync(path.join(dir, n + '.json'), 'utf8'));
      assert.ok(j.title && j.description && j.preset, shape + n);
      assert.ok(fs.statSync(path.join(dir, n + '.png')).size > 500, shape + n + ' preview');
      (titles[n] = titles[n] || new Set()).add(j.title);
      const p = j.preset;
      assert.ok(!Object.keys(p).some((k) => /^dup[A-Z]/.test(k)), 'mirror controls must not leak into styles');
      if (shape === 'legacy') {
        assert.ok(['192', '255'].includes(String(p.customBgValue)), 'B&W background is black or white');
        assert.strictEqual(String(p.nightEnabled), 'false');
        assert.ok(['handHourTranslucent', 'handMinTranslucent', 'handSecTranslucent'].every((k) => String(p[k]) === 'false'));
      }
      if (shape === 'round') ['cornerTL','cornerTR','cornerBL','cornerBR','upperMiddleLine1Content','bottomMiddleLine1Content','middleLeftLine1Content','middleRightLine1Content'].forEach((k) => assert.notStrictEqual(String(p[k]), '1', 'no heart-rate sensor on the round'));
    }
  });
  [1, 2, 3].forEach((n) => assert.strictEqual(titles[n].size, 1, 'the same persona on every platform'));
  assert.strictEqual(new Set([...titles[1], ...titles[2], ...titles[3]]).size, 3);
});

test('B&W watches: all 14 bitmap indices are resources of the app, nothing is downloaded', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const media = pkg.pebble.resources.media;
  const names = ['MODERN', 'SHADOW', 'TALLY', 'BELL', 'FANCY', 'MODERN_BOLD', 'MODERN_F', 'MODERN_H', 'MODERN_P', 'MODERN_PR', 'MODERN_S', 'MODERN_W', 'MODERN_WR', 'ROMAN'];
  names.forEach((n) => {
    const e = media.find((m) => m.name === n + '_BACKGROUND' && (m.targetPlatforms || []).includes('flint'));
    assert.ok(e, n + ' missing for flint');
    assert.strictEqual(e.file, 'legacy/indices/' + n.toLowerCase() + '_background.png');
    assert.ok((e.targetPlatforms || []).includes('diorite'));
  });
  const c = fs.readFileSync(path.join(ROOT, 'src/c/rendering/dial/marker_bitmap.c'), 'utf8');
  const bw = c.slice(c.indexOf('#if defined(MODERN_COMPACT)'), c.indexOf('#elif defined(PBL_ROUND)'));
  [4, 5, 6, 7, 11, 12, 13, 14, 15, 16, 17, 18, 19].forEach((n) => assert.match(bw, new RegExp('case ' + n + ':')));
  const h = fs.readFileSync(path.join(ROOT, 'src/c/rendering/dial/marker_bitmap.h'), 'utf8');
  assert.match(h, /defined\(MODERN_COMPACT\)\s*\n\s*return \(style >= 3 && style <= 7\) \|\| \(style >= 11 && style <= 19\);/);
  const d = fs.readFileSync(path.join(ROOT, 'src/c/rendering/dial/marker_download.c'), 'utf8');
  assert.match(d, /#if defined\(MODERN_COMPACT\)[\s\S]*marker_download_purge_stale[\s\S]*#else[\s\S]*#endif/);
});

test('B&W phone side: no moved indices, no style 20, no index upload', () => {
  const r = (store) => inNode('flint', store, `
    const moved = require('./src/pkjs/data/moved-indices');
    const codecs = require('./src/pkjs/settings/settings-codecs');
    console.log(JSON.stringify({ moved: [6, 7, 11, 19].map(moved.isMoved), code: codecs.bigAnalogMarkerStyleCode() }));`);
  assert.deepStrictEqual(r({ CONFIG_BIG_ANALOG_MARKER_STYLE_BW: '12' }), { moved: [false, false, false, false], code: 12 });
  const out = r({ CONFIG_BIG_ANALOG_MARKER_STYLE_BW: '20', CONFIG_LAST_INDEX_STYLE_BW: '7' });
  assert.ok(out.code !== 20, 'a stored Downloaded style must not reach a B&W watch');
});
