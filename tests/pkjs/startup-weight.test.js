// Phone startup stays light: the settings page tree, the picture data and the example styles of other watch
// shapes are loaded only when needed (they are megabytes of heap that every watch app start would pay for).
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '../../src/pkjs');

function loadedAtStartup(platformName) {
  const code = `
    global.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, length: 0, key: () => null };
    global.Pebble = { getActiveWatchInfo: () => ({ platform: ${JSON.stringify(platformName)} }), addEventListener() {},
      sendAppMessage() {}, enumeratePlugins: () => [] };
    global.setInterval = () => 0; global.setTimeout = () => 0;
    const Module = require('module'); const files = []; const orig = Module.prototype._compile;
    Module.prototype._compile = function (c, f) { files.push(f); return orig.call(this, c, f); };
    const log = console.log; console.log = () => {};
    require(${JSON.stringify(ROOT + '/index.js')});
    console.log = log;
    console.log(JSON.stringify(files.map(f => f.slice(${JSON.stringify(ROOT).length + 1}))));`;
  return JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8' }).trim().split('\n').pop());
}

for (const p of ['emery', 'gabbro', 'flint']) {
  test('phone startup does not load the settings page or bulk data (' + p + ')', () => {
    const files = loadedAtStartup(p);
    const heavy = files.filter(f => /^config-page\.js$|^config\/config-(?!plugins)|data\/generated\/background-images|^example-styles\//.test(f));
    assert.deepStrictEqual(heavy, [], 'loaded at startup: ' + heavy.join(', '));
    assert.ok(files.length < 75, 'startup loads ' + files.length + ' modules');
  });
}
