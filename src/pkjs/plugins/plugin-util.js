// Small helpers every plugin reader shares (payload accessors, the "is the plugin API there" test).
function hasApi() {
  try { return typeof Pebble !== 'undefined' && typeof Pebble.subscribeToSource === 'function'; } catch (e) { return false; }
}
function pickKey(keys, re, notRe) {
  for (var i = 0; i < keys.length; i++) if (re.test(keys[i]) && !(notRe && notRe.test(keys[i]))) return keys[i];
  return null;
}
function textOf(p) {
  if (!p) return '';
  if (p.shortText && typeof p.shortText.text === 'string') return p.shortText.text;
  if (p.longText && typeof p.longText.text === 'string') return p.longText.text;
  return '';
}
function numOf(p) { return (p && p.numericValue && typeof p.numericValue.value === 'number') ? p.numericValue.value : null; }
function boolOf(p) { return (p && p.boolean && typeof p.boolean.value === 'boolean') ? p.boolean.value : null; }

module.exports = { hasApi: hasApi, pickKey: pickKey, textOf: textOf, numOf: numOf, boolOf: boolOf };
