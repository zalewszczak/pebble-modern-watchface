'use strict';
// A client-side "//" comment inside a concatenated string literal swallows the rest of that script line (the
// strings are joined without newlines), which silently stops the settings page at 0% "Loading Modern".
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

test('page script strings never contain a line comment that is not closed by \\n', () => {
  const dir = path.join(__dirname, '../../src/pkjs');
  const files = [path.join(dir, 'config-page.js')].concat(
    fs.readdirSync(path.join(dir, 'config')).filter(f => f.endsWith('.js')).map(f => path.join(dir, 'config', f)));
  const bad = [];
  files.forEach(f => fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    const m = /^\s*'\s*\/\/(.*)'\s*\+\s*$/.exec(line);
    if (m && !/\\n$/.test(m[1])) bad.push(path.basename(f) + ':' + (i + 1));
  }));
  assert.deepStrictEqual(bad, []);
});
