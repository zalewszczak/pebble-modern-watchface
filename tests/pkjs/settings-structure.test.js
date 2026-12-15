'use strict';
// Every settings section body must sit directly inside its own <fieldset> and fieldsets must close cleanly
// (a missing <fieldset> or a stray </div> once left the Colors section outside any box).
const test = require('node:test');
const assert = require('node:assert');

for (const platform of ['emery', 'gabbro']) {
  test('settings page sections are balanced and nested in fieldsets (' + platform + ')', () => {
    global.Pebble = { getActiveWatchInfo: () => ({ platform }) };
    global.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, length: 0, key() { return null; } };
    const { buildConfigHtml } = require('../../src/pkjs/config-page.js');
    let html = buildConfigHtml({ bottomStyle: 'digital', liveMode: false });
    html = html.slice(0, html.indexOf('<script'));
    const stack = [];
    for (const m of html.matchAll(/<(\/?)(fieldset|div)\b([^>]*)>/g)) {
      const [, close, tag, attrs] = m;
      if (!close) {
        if (/\bid="section-/.test(attrs)) assert.strictEqual(stack[stack.length - 1], 'fieldset', 'section body ' + attrs.trim() + ' is not directly inside a fieldset');
        if (!/\/\s*$/.test(attrs)) stack.push(tag);
      } else {
        const top = stack.pop();
        assert.strictEqual(top, tag, 'closing </' + tag + '> but the open element is <' + top + '> (unbalanced div/fieldset near ' + html.slice(m.index - 80, m.index).replace(/\s+/g, ' ') + ')');
      }
    }
    assert.ok(stack.length <= 1, 'unclosed elements: ' + stack.join(','));
  });
}
