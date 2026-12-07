// Styles that need Pebble plugins: the "plugins needed" warning with store links (example style popup and More styles),
// and the plugin background showcase popup (Background -> PLUGIN). Client script is concatenated into the settings page.
//
// A style file may carry (all optional):
//   "plugins": [{ "uuid": "...", "name": "Modern extras", "url": "https://...", "role": "data" | "background" }]
//   "pluginBackgroundShowcase": true      -> listed in the plugin background showcase
// Which plugins a style needs is read from the preset itself (__pluginSlots and pluginBgSource carry the plugin UUID),
// "plugins" only adds the name and the store link for each UUID.

// Placeholder until every plugin has its own store page: the Pebble app store start page.
var STORE_URL = 'https://apps.repebble.com/';
// Links in downloaded files only open when they point to one of these (the file comes from the internet).
var ALLOWED_HOSTS = ['apps.repebble.com', 'apps.rebble.io', 'github.com', 'www.github.com'];

function warningBoxHtml() {
  return '<div id="exampleStylePluginBox" class="plugin-style-warning" style="display:none;"></div>';
}

function showcaseButtonHtml() {
  return '<button type="button" class="secondary-btn" style="margin-top:8px;" onclick="openPluginBgShowcase()">Plugin background examples</button>';
}

function showcaseModalHtml() {
  return '' +
'<div class="modal-overlay" id="pluginBgShowcaseModal" onclick="if (event.target === this) closePluginBgShowcase();">' +
'  <div class="modal-box">' +
'    <div class="modal-title">Plugin background examples</div>' +
'    <div class="modal-scroll-body">' +
'      <div class="dl-status" id="pbsStatus"></div>' +
'      <div id="pbsList"></div>' +
'    </div>' +
'    <div class="modal-footer"><button type="button" class="modal-cancel-btn" onclick="closePluginBgShowcase()">Close</button></div>' +
'  </div>' +
'</div>';
}

function styleCss() {
  return '' +
'.plugin-style-warning { border:1px solid #d9822b; border-radius:8px; padding:8px 10px; margin:8px 0; font-size:13px; text-align:left; }\n' +
'.plugin-style-warning .ps-row { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:6px; }\n' +
'.plugin-style-warning .ps-ok { color:#4a9d5b; }\n' +
'.plugin-style-warning button { flex:0 0 auto; }\n' +
'.pbs-item { display:flex; gap:10px; align-items:flex-start; padding:10px 0; border-bottom:1px solid rgba(128,128,128,0.3); }\n' +
'.pbs-item img { width:84px; height:auto; flex:0 0 84px; border-radius:6px; }\n' +
'.pbs-item .pbs-text { flex:1 1 auto; min-width:0; }\n' +
'.pbs-item .pbs-title { font-weight:bold; }\n' +
'.pbs-item .pbs-btns { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }\n' +
'.pbs-item .pbs-btns button { flex:1 1 auto; }\n';
}

function script() {
  return '' +
'var PS_STORE_URL = ' + JSON.stringify(STORE_URL) + ';\n' +
'var PS_HOSTS = ' + JSON.stringify(ALLOWED_HOSTS) + ';\n' +
// UUIDs of the plugins a preset needs: its plugin complications and its plugin background
'function psRequiredUuids(preset) {\n' +
'  var out = [];\n' +
'  function add(key) {\n' +
'    var k = String(key || "");\n' +
'    if (!k || k.indexOf("text|") === 0) return;\n' +
'    var u = k.split("|")[0];\n' +
'    if (u && out.indexOf(u) < 0) out.push(u);\n' +
'  }\n' +
'  if (!preset) return out;\n' +
'  if (Array.isArray(preset.__pluginSlots)) preset.__pluginSlots.forEach(add);\n' +
'  if (preset.usePluginBg === true || preset.usePluginBg === "true") add(preset.pluginBgSource);\n' +
'  return out;\n' +
'}\n' +
'function psIsInstalled(uuid) {\n' +
'  var inst = (PLUGIN_INFO && PLUGIN_INFO.installed) || [], i;\n' +
'  for (i = 0; i < inst.length; i++) if (inst[i].uuid === uuid) return true;\n' +
'  var src = (PLUGIN_INFO && PLUGIN_INFO.sources) || [];\n' +
'  for (i = 0; i < src.length; i++) if (src[i].plugin === uuid) return true;\n' +
'  var img = (PLUGIN_INFO && PLUGIN_INFO.imageSources) || [];\n' +
'  for (i = 0; i < img.length; i++) if (img[i].plugin === uuid) return true;\n' +
'  return false;\n' +
'}\n' +
// the plugins of an entry with a name and a link: declared ones first, then any UUID only found in the preset
'function psPluginsOf(entry) {\n' +
'  var list = [], seen = {};\n' +
'  ((entry && entry.plugins) || []).forEach(function (p) { if (p && p.uuid && !seen[p.uuid]) { seen[p.uuid] = 1; list.push(p); } });\n' +
'  psRequiredUuids(entry && entry.preset).forEach(function (u) { if (!seen[u]) { seen[u] = 1; list.push({ uuid: u, name: "a plugin", url: "" }); } });\n' +
'  return list;\n' +
'}\n' +
'function psMissingPlugins(entry) {\n' +
'  var need = psRequiredUuids(entry && entry.preset);\n' +
'  return psPluginsOf(entry).filter(function (p) { return need.indexOf(p.uuid) >= 0 && !psIsInstalled(p.uuid); });\n' +
'}\n' +
'function psSafeUrl(url) {\n' +
'  var m = /^https:\\/\\/([^\\/?#:]+)/i.exec(String(url || ""));\n' +
'  return (m && PS_HOSTS.indexOf(m[1].toLowerCase()) >= 0) ? String(url) : PS_STORE_URL;\n' +
'}\n' +
'function psOpenUrl(url) {\n' +
'  var u = psSafeUrl(url);\n' +
'  try {\n' +
'    if (typeof Pebble !== "undefined" && typeof Pebble.openUrl === "function") { Pebble.openUrl(u); return; }\n' +
'  } catch (e) { }\n' +
'  try { window.open(u, "_blank"); } catch (e2) { }\n' +
'}\n' +
'function psEl(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }\n' +
// the warning in the style popup; also sets the Apply button label
'function psRenderWarning(entry) {\n' +
'  var box = document.getElementById("exampleStylePluginBox"), btn = document.getElementById("exampleStyleModalApplyBtn");\n' +
'  if (!box) return;\n' +
'  box.innerHTML = "";\n' +
'  var need = psRequiredUuids(entry && entry.preset), plugins = psPluginsOf(entry).filter(function (p) { return need.indexOf(p.uuid) >= 0; });\n' +
'  var missing = psMissingPlugins(entry);\n' +
'  if (btn) btn.textContent = missing.length ? "Apply anyway" : "Apply this style";\n' +
'  if (!plugins.length) { box.style.display = "none"; return; }\n' +
'  box.style.display = "";\n' +
'  box.appendChild(psEl("div", missing.length ? "This style uses plugins that are not installed on this phone:" : "This style uses plugins (all installed):"));\n' +
'  plugins.forEach(function (p) {\n' +
'    var row = psEl("div", "", "ps-row"), ok = psIsInstalled(p.uuid);\n' +
'    row.appendChild(psEl("span", (p.name || "A plugin") + (p.role === "background" ? " (background)" : (p.role === "data" ? " (data)" : "")) + (ok ? " \\u2713" : ""), ok ? "ps-ok" : ""));\n' +
'    if (!ok) { var b = psEl("button", "Get plugin", "secondary-btn"); b.type = "button"; b.onclick = function () { psOpenUrl(p.url); }; row.appendChild(b); }\n' +
'    box.appendChild(row);\n' +
'  });\n' +
'  if (missing.length) {\n' +
'    var chk = psEl("button", "Check again", "secondary-btn"); chk.type = "button"; chk.style.marginTop = "8px";\n' +
'    chk.onclick = function () { psRefreshPlugins().then(function () { psRenderWarning(s_exampleStyleModalEntry || (s_exampleStyleModalSlot != null ? EXAMPLE_STYLE_PRESETS[String(s_exampleStyleModalSlot)] : entry)); }); };\n' +
'    box.appendChild(chk);\n' +
'    box.appendChild(psEl("div", "You can apply it anyway: the plugin items show dashes until the plugin is installed.", "help"));\n' +
'  }\n' +
'}\n' +
// ask the phone app for the current plugin list (after the user installed one)
'function psRefreshPlugins() {\n' +
'  if (typeof Pebble === "undefined" || !Pebble.sendMessage) return Promise.resolve();\n' +
'  return Pebble.sendMessage("pkjs", { type: "plugins" }).then(function (r) {\n' +
'    var c = r && r.catalogue;\n' +
'    if (!c) return;\n' +
'    PLUGIN_INFO.status = c.status; PLUGIN_INFO.sources = c.sources || []; PLUGIN_INFO.extras = c.extras || {};\n' +
'    PLUGIN_INFO.installed = c.installed || []; PLUGIN_INFO.imageSources = c.imageSources || [];\n' +
'  }, function () { });\n' +
'}\n' +
// the dropdown only lists installed sources: keep a style\'s source selectable even when its plugin is missing
'function psEnsureBgSourceOption(key) {\n' +
'  var sel = document.getElementById("pluginBgSource");\n' +
'  if (!sel || !key) return;\n' +
'  for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === key) return;\n' +
'  var o = document.createElement("option"); o.value = key; o.textContent = "Selected source (plugin not installed)"; sel.appendChild(o);\n' +
'  sel.disabled = false;\n' +
'}\n' +
// ----- showcase -----
'function openPluginBgShowcase() {\n' +
'  document.getElementById("pluginBgShowcaseModal").className = "modal-overlay open";\n' +
'  var st = document.getElementById("pbsStatus"), list = document.getElementById("pbsList");\n' +
'  st.textContent = "Loading from github\\u2026"; list.innerHTML = "";\n' +
'  Promise.all([esEnsureLoaded(), psRefreshPlugins()]).then(function () {\n' +
'    return pbsCollect();\n' +
'  }).then(function (entries) {\n' +
'    st.textContent = entries.length ? "" : "No plugin background examples in the folder yet.";\n' +
'    pbsRender(entries);\n' +
'  }).catch(function (err) { st.textContent = "Could not load the examples (" + dlErr(err) + ")."; });\n' +
'}\n' +
'function closePluginBgShowcase() { document.getElementById("pluginBgShowcaseModal").className = "modal-overlay"; }\n' +
// the manifest says which styles are showcase styles; without a manifest every style file is read
'function pbsCollect() {\n' +
'  var items = esItems || [], hasManifest = Object.keys(esMeta).length > 0;\n' +
'  var wanted = hasManifest ? items.filter(function (it) { return esMeta[it.n] && esMeta[it.n].pluginBackgroundShowcase === true; }) : items;\n' +
'  return Promise.all(wanted.map(function (it) {\n' +
'    if (hasManifest) { var m = esMeta[it.n]; return Promise.resolve({ n: it.n, png: it.png, title: m.title || ("Style " + it.n), description: m.description || "", plugins: Array.isArray(m.plugins) ? m.plugins : [] }); }\n' +
'    return esFetchEntry(it.n).then(function (e) { return e.pluginBackgroundShowcase ? { n: it.n, png: it.png, title: e.title, description: e.description, plugins: e.plugins } : null; }, function () { return null; });\n' +
'  })).then(function (all) { return all.filter(function (x) { return !!x; }); });\n' +
'}\n' +
'function pbsBgPlugin(item) {\n' +
'  var l = (item.plugins || []).filter(function (p) { return p && p.role === "background"; });\n' +
'  return l[0] || (item.plugins || [])[0] || null;\n' +
'}\n' +
'function pbsRender(entries) {\n' +
'  var list = document.getElementById("pbsList"); list.innerHTML = "";\n' +
'  entries.forEach(function (item) {\n' +
'    var row = psEl("div", "", "pbs-item"), img = document.createElement("img"); img.src = item.png; img.alt = item.title; img.loading = "lazy";\n' +
'    img.onerror = function () { if (img.getAttribute("data-fb")) return; img.setAttribute("data-fb", "1"); dlViaPhone(item.png, true).then(function (r) { img.src = "data:image/png;base64," + r.b64; }, function () { }); };\n' +
'    row.appendChild(img);\n' +
'    var txt = psEl("div", "", "pbs-text"), pl = pbsBgPlugin(item), installed = pl ? psIsInstalled(pl.uuid) : true;\n' +
'    txt.appendChild(psEl("div", item.title, "pbs-title"));\n' +
'    txt.appendChild(psEl("div", item.description, "help"));\n' +
'    if (pl) txt.appendChild(psEl("div", (pl.name || "Plugin") + (installed ? " \\u2713 installed" : " - not installed"), "help"));\n' +
'    var btns = psEl("div", "", "pbs-btns");\n' +
'    if (pl && !installed) { var d = psEl("button", "Download plugin", "secondary-btn"); d.type = "button"; d.onclick = function () { psOpenUrl(pl.url); }; btns.appendChild(d); }\n' +
'    var u = psEl("button", "Use this background", "secondary-btn"); u.type = "button"; u.disabled = !installed; if (!installed) u.title = "Install the plugin first";\n' +
'    u.onclick = function () { esFetchEntry(item.n).then(function (e) { psApplyBackgroundOnly(e.preset); closePluginBgShowcase(); }, function (err) { document.getElementById("pbsStatus").textContent = "Could not load the style (" + dlErr(err) + ")."; }); };\n' +
'    btns.appendChild(u);\n' +
'    var a = psEl("button", "Apply this style", "secondary-btn"); a.type = "button";\n' +
'    a.onclick = function () { esFetchEntry(item.n).then(function (e) { closePluginBgShowcase(); if (psMissingPlugins(e).length) { openExampleStyleEntry(e, item.png); } else { applyStyleCornersJson(e.preset); } }, function (err) { document.getElementById("pbsStatus").textContent = "Could not load the style (" + dlErr(err) + ")."; }); };\n' +
'    btns.appendChild(a);\n' +
'    txt.appendChild(btns); row.appendChild(txt); list.appendChild(row);\n' +
'  });\n' +
'}\n' +
// only the plugin background of a style: leaves everything else as it is
'function psApplyBackgroundOnly(preset) {\n' +
'  if (!preset || !preset.pluginBgSource) return;\n' +
'  psEnsureBgSourceOption(preset.pluginBgSource);\n' +
'  bgSetMode(3);\n' +
'  document.getElementById("pluginBgSource").value = preset.pluginBgSource;\n' +
'  ["pluginBgFit", "pluginBgDither", "pluginBgColor", "pluginBgCache", "bgTranslucent", "bgAutoScheme"].forEach(function (id) {\n' +
'    var el = document.getElementById(id), pv = (id === "bgAutoScheme" && preset[id] === undefined) ? preset.pluginBgAutoScheme : preset[id];\n' +
'    if (!el || pv === undefined) return;\n' +
'    if (el.type === "checkbox") el.checked = (pv === true || pv === "true"); else el.value = preset[id];\n' +
'  });\n' +
'  if (typeof bgRefresh === "function") bgRefresh();\n' +
'  if (typeof updatePreview === "function") updatePreview();\n' +
'}\n';
}

module.exports = { warningBoxHtml: warningBoxHtml, showcaseButtonHtml: showcaseButtonHtml, showcaseModalHtml: showcaseModalHtml, styleCss: styleCss, script: script, STORE_URL: STORE_URL, ALLOWED_HOSTS: ALLOWED_HOSTS };
