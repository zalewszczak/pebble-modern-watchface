#!/usr/bin/env node
// Writes styles.json for the style folders (resources/extras/<square|round|legacy>/styles), so the settings page learns
// the title, description, plugins and the pluginBackgroundShowcase flag of every style with ONE download.
//
//   node scripts/build-styles-manifest.js            all three folders
//   node scripts/build-styles-manifest.js <folder>   one folder
//
// A style file N.json (with N.png next to it) may be the plain exported preset or
//   { "title", "description", "author", "pluginBackgroundShowcase": true,
//     "plugins": [{ "uuid", "name", "url", "role": "data" | "background" }], "preset": { ... } }
// Plugin UUIDs are the first part of every "uuid|category|item|property" source key in the preset; this script
// warns when the preset uses a plugin that "plugins" does not describe, and when a url is not https.
var fs = require('fs');
var path = require('path');
var ROOT = path.join(__dirname, '..', 'resources', 'extras');

function requiredUuids(preset) {
  var out = [];
  function add(k) { k = String(k || ''); if (!k || k.indexOf('text|') === 0) return; var u = k.split('|')[0]; if (u && out.indexOf(u) < 0) out.push(u); }
  (Array.isArray(preset && preset.__pluginSlots) ? preset.__pluginSlots : []).forEach(add);
  if (preset && (preset.usePluginBg === true || preset.usePluginBg === 'true')) add(preset.pluginBgSource);
  return out;
}

function build(dir) {
  var styles = {}, problems = [];
  fs.readdirSync(dir).forEach(function (f) {
    var m = /^(\d+)\.json$/.exec(f);
    if (!m) return;
    var n = m[1], j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    var wrapped = j.preset && typeof j.preset === 'object';
    var preset = wrapped ? j.preset : j;
    if (!fs.existsSync(path.join(dir, n + '.png'))) problems.push(f + ': no ' + n + '.png next to it (the style will not be listed)');
    var plugins = wrapped && Array.isArray(j.plugins) ? j.plugins : [];
    var declared = plugins.map(function (p) { return p.uuid; });
    requiredUuids(preset).forEach(function (u) { if (declared.indexOf(u) < 0) problems.push(f + ': uses plugin ' + u + ' but "plugins" does not describe it (no name or link)'); });
    plugins.forEach(function (p) { if (p.url && !/^https:\/\//.test(p.url)) problems.push(f + ': plugin ' + p.uuid + ' url must start with https://'); });
    if (wrapped && j.pluginBackgroundShowcase === true && !(preset.usePluginBg === true || preset.usePluginBg === 'true')) problems.push(f + ': pluginBackgroundShowcase is true but the style has no plugin background');
    styles[n] = { title: (wrapped && (j.title || j.name)) || ('Style ' + n), description: (wrapped && j.description) || '', author: (wrapped && j.author) || undefined, plugins: plugins, pluginBackgroundShowcase: !!(wrapped && j.pluginBackgroundShowcase === true) };
  });
  fs.writeFileSync(path.join(dir, 'styles.json'), JSON.stringify({ styles: styles }, null, 2) + '\n');
  return { count: Object.keys(styles).length, problems: problems };
}

var dirs = process.argv[2] ? [process.argv[2]] : ['square', 'round', 'legacy'].map(function (s) { return path.join(ROOT, s, 'styles'); }).filter(function (d) { return fs.existsSync(d); });
var bad = 0;
dirs.forEach(function (d) {
  var r = build(d);
  console.log(d + ': ' + r.count + ' styles');
  r.problems.forEach(function (p) { bad++; console.log('  WARNING ' + p); });
});
process.exit(bad ? 1 : 0);
