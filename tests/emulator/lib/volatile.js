'use strict';
// Volatile regions: parts of a screenshot that legitimately differ from one take to the next because they show the
// time the emulator clock has reached (a second hand, a seconds complication) or a value derived from it (the emulator's
// calories). The emulator clock keeps running after `emu-set-time`, so how many seconds have gone by when the screenshot is
// taken depends on how fast the computer was that run, and no sleep can make that exact.
//
// When golden images are written (--update), the runner takes a few more screenshots a second or more apart. Every pixel
// that differs from the golden in any of them is volatile; neighbouring volatile pixels are merged into rectangles
// (a sweeping hand becomes one box that covers every position it can have). A comparison then ignores those rectangles,
// and everything outside them must still match exactly. The rectangles live next to the golden: <scenario>.mask.json.
var fs = require('fs');

var GROW = 3;   // px added around every volatile pixel before neighbours are merged, and around the final boxes

function differs(a, b, o) {
  var ea = a.data[o + 3] === 0, eb = b.data[o + 3] === 0;
  if (ea && eb) return false;
  if (ea !== eb) return true;
  return a.data[o] !== b.data[o] || a.data[o + 1] !== b.data[o + 1] || a.data[o + 2] !== b.data[o + 2];
}

// Rectangles [x0, y0, x1, y1] (inclusive) covering every pixel where any probe differs from the golden.
function buildMask(golden, probes) {
  var w = golden.width, h = golden.height, hit = new Uint8Array(w * h);
  probes.forEach(function (p) {
    if (p.width !== w || p.height !== h) return;
    for (var i = 0; i < w * h; i++) if (differs(golden, p, i * 4)) hit[i] = 1;
  });
  // grow every hit by GROW pixels
  var grown = new Uint8Array(w * h);
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    if (!hit[y * w + x]) continue;
    for (var dy = -GROW; dy <= GROW; dy++) for (var dx = -GROW; dx <= GROW; dx++) {
      var nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h) grown[ny * w + nx] = 1;
    }
  }
  // connected pieces (8 neighbours) -> bounding boxes
  var seen = new Uint8Array(w * h), rects = [];
  for (var s = 0; s < w * h; s++) {
    if (!grown[s] || seen[s]) continue;
    var stack = [s], x0 = w, y0 = h, x1 = -1, y1 = -1;
    seen[s] = 1;
    while (stack.length) {
      var c = stack.pop(), cx = c % w, cy = (c / w) | 0;
      if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
      for (var ay = -1; ay <= 1; ay++) for (var ax = -1; ax <= 1; ax++) {
        var mx = cx + ax, my = cy + ay;
        if (mx < 0 || my < 0 || mx >= w || my >= h) continue;
        var m = my * w + mx;
        if (grown[m] && !seen[m]) { seen[m] = 1; stack.push(m); }
      }
    }
    rects.push([x0, y0, x1, y1]);
  }
  return mergeOverlapping(rects);
}

function overlap(a, b) { return a[0] <= b[2] + 1 && b[0] <= a[2] + 1 && a[1] <= b[3] + 1 && b[1] <= a[3] + 1; }
function mergeOverlapping(rects) {
  var list = rects.slice(), again = true;
  while (again) {
    again = false;
    outer: for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
      if (overlap(list[i], list[j])) {
        list[i] = [Math.min(list[i][0], list[j][0]), Math.min(list[i][1], list[j][1]), Math.max(list[i][2], list[j][2]), Math.max(list[i][3], list[j][3])];
        list.splice(j, 1); again = true; break outer;
      }
    }
  }
  return list.sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
}

function maskPath(goldenPng) { return goldenPng.replace(/\.png$/i, '.mask.json'); }

function readMask(goldenPng) {
  try {
    var j = JSON.parse(fs.readFileSync(maskPath(goldenPng), 'utf8'));
    return Array.isArray(j.rects) ? j.rects : [];
  } catch (e) { return []; }
}

function writeMask(goldenPng, rects) {
  var p = maskPath(goldenPng);
  if (!rects.length) { if (fs.existsSync(p)) fs.unlinkSync(p); return; }
  fs.writeFileSync(p, JSON.stringify({
    _comment: 'Pixels that change with the emulator clock (second hand, seconds, calories). Written by run.js --update; compare ignores these boxes [x0,y0,x1,y1].',
    rects: rects
  }) + '\n');
}

function area(rects) { return rects.reduce(function (n, r) { return n + (r[2] - r[0] + 1) * (r[3] - r[1] + 1); }, 0); }

module.exports = { buildMask: buildMask, readMask: readMask, writeMask: writeMask, maskPath: maskPath, area: area };
