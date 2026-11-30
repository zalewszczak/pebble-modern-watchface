// "More styles" popup: the Example styles section's MORE button. Lists the styles of the watchface's GitHub folder
// resources/extras/<round|square|legacy>/styles. A style is two files with the same number: <n>.png (the picture) and
// <n>.json (the settings, either the same JSON the "Generate JSON" button makes or { title, description, author,
// preset: { ...that JSON... } }). Reuses the download helpers of config-downloaded.js (dlFetchText, dlViaPhone, dlNote...).
var platform = require('../platform');

var FOLDER = 'resources/extras/' + (platform.round ? 'round' : (platform.bw ? 'legacy' : 'square')) + '/styles';

function moreButtonHtml() {
  return '<button type="button" class="secondary-btn" style="margin-top:10px;" onclick="openMoreStyles()">MORE</button>';
}

function moreStylesModalHtml() {
  return '' +
'<div class="modal-overlay" id="moreStylesModal" onclick="if (event.target === this) closeMoreStyles();">' +
'  <div class="modal-box">' +
'    <div class="modal-title">More styles</div>' +
'    <div class="modal-scroll-body">' +
'      <div class="dl-status" id="esStatus"></div>' +
'      <div class="style-picker-grid" id="esGrid"></div>' +
'    </div>' +
'    <div class="modal-footer"><button type="button" class="modal-cancel-btn" onclick="closeMoreStyles()">Close</button></div>' +
'  </div>' +
'</div>';
}

function moreStylesScript() {
  return '' +
'var ES_FOLDER = ' + JSON.stringify(FOLDER) + ';' +
'var esItems = null;' +       // [{ n, png, json }] sorted by number; null = not loaded
'var esJsonCache = {};' +
'var esEntry = null;' +       // style shown in the detail modal: { title, description, preset }
'function esSortKey(a, b) { return a.n - b.n; }' +
'function esParseList(list) {' +
'  var png = {}, json = {};' +
'  list.forEach(function (e) {' +
'    if (e.type !== "file" || !e.download_url) return;' +
'    var m = /^(\\d+)\\.(png|json)$/i.exec(e.name);' +
'    if (!m) return;' +
'    (m[2].toLowerCase() === "png" ? png : json)[parseInt(m[1], 10)] = e.download_url;' +
'  });' +
// only styles that have both files
'  return Object.keys(json).filter(function (k) { return png[k]; }).map(function (k) { return { n: parseInt(k, 10), png: png[k], json: json[k] }; }).sort(esSortKey);' +
'}' +
'function esRenderGrid() {' +
'  var html = "";' +
'  (esItems || []).forEach(function (it, i) {' +
'    html += \'<button type="button" class="style-picker-btn" onclick="esOpen(\' + i + \')">\' +' +
'      \'<img loading="lazy" src="\' + it.png + \'" alt="Style \' + it.n + \'" onerror="esImgFallback(this, \' + i + \')"></button>\';' +
'  });' +
'  document.getElementById("esGrid").innerHTML = html;' +
'}' +
// the page could not show the picture itself: let the phone app download it
'function esImgFallback(img, i) {' +
'  if (img.getAttribute("data-fb")) return;' +
'  img.setAttribute("data-fb", "1");' +
'  dlViaPhone(esItems[i].png, true).then(function (r) { img.src = "data:image/png;base64," + r.b64; }, function () {});' +
'}' +
'function openMoreStyles() {' +
'  document.getElementById("moreStylesModal").className = "modal-overlay open";' +
'  var st = document.getElementById("esStatus");' +
'  if (esItems) { st.textContent = esItems.length ? "" : "Nothing in the folder yet."; esRenderGrid(); return; }' +
'  st.textContent = "Loading from github\\u2026";' +
'  var url = "https://api.github.com/repos/" + DL_REPO + "/contents/" + ES_FOLDER;' +
'  dlFetchText(url).then(function (t) {' +
'    var list = JSON.parse(t);' +
'    if (!Array.isArray(list)) throw new Error("GitHub answered with: " + t.slice(0, 160));' +
'    esItems = esParseList(list);' +
'    st.textContent = esItems.length ? "" : "Nothing in the folder yet.";' +
'    esRenderGrid();' +
'  }).catch(function (err) {' +
'    st.textContent = "Could not load the list from github (" + dlErr(err) + "). Check your connection and try again.";' +
'  });' +
'}' +
'function closeMoreStyles() { document.getElementById("moreStylesModal").className = "modal-overlay"; }' +
// a style's JSON -> { title, description, preset }
'function esNormalize(j, n) {' +
'  if (!j || typeof j !== "object") return null;' +
'  var hasWrap = j.preset && typeof j.preset === "object";' +
'  var preset = hasWrap ? j.preset : j;' +
'  var title = (hasWrap && (j.title || j.name)) || ("Style " + n);' +
'  var desc = (hasWrap && j.description) || "";' +
'  if (hasWrap && j.author) desc = (desc ? desc + " " : "") + "(by " + j.author + ")";' +
'  return { title: title, description: desc, preset: preset };' +
'}' +
'function esOpen(i) {' +
'  var it = esItems[i], st = document.getElementById("esStatus");' +
'  var show = function (entry) { esEntry = entry; openExampleStyleEntry(entry, it.png); };' +
'  if (esJsonCache[it.n]) { show(esJsonCache[it.n]); return; }' +
'  st.textContent = "Loading style " + it.n + "\\u2026";' +
'  dlFetchText(it.json).then(function (t) {' +
'    var entry = esNormalize(JSON.parse(t), it.n);' +
'    if (!entry) throw new Error("not a style file");' +
'    esJsonCache[it.n] = entry;' +
'    st.textContent = "";' +
'    show(entry);' +
'  }).catch(function (err) { st.textContent = "Could not load style " + it.n + " (" + dlErr(err) + ")."; });' +
'}';
}

module.exports = { moreButtonHtml: moreButtonHtml, moreStylesModalHtml: moreStylesModalHtml, moreStylesScript: moreStylesScript, FOLDER: FOLDER };
