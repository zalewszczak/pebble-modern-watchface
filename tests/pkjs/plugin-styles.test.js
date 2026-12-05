// Styles that use plugins: required-plugin detection, safe store links, installed plugin list, the manifest builder.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..', '..');

function pageFns() {
  const ps = require(path.join(ROOT, 'src/pkjs/config/config-plugin-styles.js'));
  const ctx = { window: {}, document: {}, Promise, PLUGIN_INFO: { installed: [{ uuid: 'A' }], sources: [{ plugin: 'S' }], imageSources: [{ plugin: 'I' }] } };
  vm.createContext(ctx);
  vm.runInContext(ps.script(), ctx);
  return ctx;
}

test('required plugins come from the plugin slots and the plugin background, not from static text', () => {
  const f = pageFns();
  const need = f.psRequiredUuids({ __pluginSlots: ['A|weather|x|y', 'text|hello', '', 'B|c|i|p'], usePluginBg: 'true', pluginBgSource: 'C|image|a|b' });
  assert.deepStrictEqual(Array.from(need), ['A', 'B', 'C']);
  assert.deepStrictEqual(Array.from(f.psRequiredUuids({ pluginBgSource: 'C|image|a|b', usePluginBg: false })), []);
});

test('a plugin counts as installed when listed, or when it provides a text or image source', () => {
  const f = pageFns();
  assert.ok(f.psIsInstalled('A') && f.psIsInstalled('S') && f.psIsInstalled('I'));
  assert.ok(!f.psIsInstalled('Z'));
});

test('missing plugins: declared ones keep their name and link, undeclared ones are still reported', () => {
  const f = pageFns();
  const entry = { preset: { __pluginSlots: ['A|a|b|c', 'Z|a|b|c', 'Y|a|b|c'] }, plugins: [{ uuid: 'Z', name: 'Zed', url: 'https://apps.repebble.com/z' }] };
  const miss = Array.from(f.psMissingPlugins(entry)).map((p) => p.uuid);
  assert.deepStrictEqual(miss, ['Z', 'Y']);
});

test('store links: https on an allowed host only, everything else falls back to the app store', () => {
  const f = pageFns();
  assert.strictEqual(f.psSafeUrl('https://apps.repebble.com/app/1'), 'https://apps.repebble.com/app/1');
  ['http://apps.repebble.com/x', 'https://evil.example/x', 'javascript:alert(1)', '', undefined, 'https://apps.repebble.com.evil.example/x']
    .forEach((u) => assert.strictEqual(f.psSafeUrl(u), f.PS_STORE_URL, String(u)));
});

test('the phone lists every installed plugin, also ones without usable sources', () => {
  const code = `
    global.localStorage = { getItem: () => null, setItem() {} };
    global.Pebble = { enumeratePlugins: () => [{ uuid: 'U1', name: 'One', sources: [] }, { uuid: 'U2', name: 'Two', sources: [{ category: 'c', items: ['i'], properties: { p: ['shortText'] } }] }],
      subscribeToSource() {}, addEventListener() {} };
    const c = require('./src/pkjs/plugins/plugin-manager').readCatalogue();
    console.log(JSON.stringify(c.installed));`;
  const out = JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8', cwd: ROOT }).trim().split('\n').pop());
  assert.deepStrictEqual(out, [{ uuid: 'U1', name: 'One' }, { uuid: 'U2', name: 'Two' }]);
});

test('manifest builder carries the pluginBackgroundShowcase flag and warns about undescribed plugins', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'styles-'));
  fs.writeFileSync(path.join(dir, '1.png'), 'x');
  fs.writeFileSync(path.join(dir, '1.json'), JSON.stringify({ title: 'Sky', description: 'd', pluginBackgroundShowcase: true,
    plugins: [{ uuid: 'B', name: 'Beta', url: 'https://apps.repebble.com/', role: 'background' }],
    preset: { usePluginBg: true, pluginBgSource: 'B|image|a|b', __pluginSlots: ['A|x|y|z'] } }));
  let out = '';
  try { execFileSync(process.execPath, [path.join(ROOT, 'scripts/build-styles-manifest.js'), dir], { encoding: 'utf8' }); } catch (e) { out = e.stdout; assert.strictEqual(e.status, 1); }
  assert.match(out, /uses plugin A/);
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'styles.json'), 'utf8'));
  assert.strictEqual(m.styles['1'].pluginBackgroundShowcase, true);
  assert.strictEqual(m.styles['1'].plugins[0].uuid, 'B');
});

test('the shipped manifests match the shipped style files', () => {
  ['square', 'round', 'legacy'].forEach((shape) => {
    const dir = path.join(ROOT, 'resources', 'extras', shape, 'styles');
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'styles.json'), 'utf8'));
    fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).forEach((f) => {
      const n = f.replace('.json', '');
      assert.ok(m.styles[n], shape + ' manifest lacks ' + n + ' (run scripts/build-styles-manifest.js)');
      assert.strictEqual(m.styles[n].title, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).title);
    });
  });
});
