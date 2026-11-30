// A small PNG reader for the phone (PKJS has no canvas): enough to turn an index PNG from the GitHub folder into
// the 1-bit mask the watch stores. Handles non-interlaced PNGs of every colour type and bit depth.
// decodeMask(bytes) -> { w, h, bytes } in the watch's mask layout (rows padded to 4 bytes, least significant bit =
// leftmost pixel, 1 = ink), where ink is every pixel that is at least half opaque (same rule as the settings page).

var LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
var LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
var DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
var DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
var CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

// canonical Huffman table from code lengths: { count[], symbol[] }
function huffman(lengths) {
  var count = [], symbol = [], i, offs = [];
  for (i = 0; i < 16; i++) count[i] = 0;
  for (i = 0; i < lengths.length; i++) count[lengths[i]]++;
  count[0] = 0;
  offs[1] = 0;
  for (i = 1; i < 15; i++) offs[i + 1] = offs[i] + count[i];
  for (i = 0; i < lengths.length; i++) if (lengths[i]) symbol[offs[lengths[i]]++] = i;
  return { count: count, symbol: symbol };
}

var FIXED_LIT = null, FIXED_DIST = null;
function fixedTables() {
  if (FIXED_LIT) return;
  var l = [], i;
  for (i = 0; i < 144; i++) l[i] = 8;
  for (; i < 256; i++) l[i] = 9;
  for (; i < 280; i++) l[i] = 7;
  for (; i < 288; i++) l[i] = 8;
  FIXED_LIT = huffman(l);
  var d = [];
  for (i = 0; i < 30; i++) d[i] = 5;
  FIXED_DIST = huffman(d);
}

// zlib stream -> array of bytes
function inflate(src, start) {
  var pos = start + 2, bitBuf = 0, bitCnt = 0, out = [];            // skip the 2-byte zlib header
  function bits(n) {
    while (bitCnt < n) {
      if (pos >= src.length) throw new Error('png: data ends early');
      bitBuf |= src[pos++] << bitCnt; bitCnt += 8;
    }
    var v = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n; bitCnt -= n;
    return v;
  }
  function decode(h) {
    var code = 0, first = 0, index = 0;
    for (var len = 1; len < 16; len++) {
      code |= bits(1);
      var c = h.count[len];
      if (code - c < first) return h.symbol[index + (code - first)];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    throw new Error('png: bad code');
  }
  function codes(lit, dist) {
    for (;;) {
      var sym = decode(lit);
      if (sym < 256) { out.push(sym); continue; }
      if (sym === 256) return;
      sym -= 257;
      if (sym >= 29) throw new Error('png: bad length');
      var len = LEN_BASE[sym] + bits(LEN_EXTRA[sym]);
      var ds = decode(dist);
      if (ds >= 30) throw new Error('png: bad distance');
      var d = DIST_BASE[ds] + bits(DIST_EXTRA[ds]);
      if (d > out.length) throw new Error('png: distance too far');
      for (var i = 0; i < len; i++) out.push(out[out.length - d]);
    }
  }
  var last;
  do {
    last = bits(1);
    var type = bits(2);
    if (type === 0) {
      bitBuf = 0; bitCnt = 0;
      var n = src[pos] | (src[pos + 1] << 8);
      pos += 4;
      for (var k = 0; k < n; k++) out.push(src[pos++]);
    } else if (type === 1) {
      fixedTables();
      codes(FIXED_LIT, FIXED_DIST);
    } else if (type === 2) {
      var nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4, lengths = [], i;
      for (i = 0; i < 19; i++) lengths[CL_ORDER[i]] = i < ncode ? bits(3) : 0;
      for (i = 0; i < 19; i++) if (lengths[i] === undefined) lengths[i] = 0;
      var cl = huffman(lengths), all = [];
      while (all.length < nlen + ndist) {
        var sym = decode(cl);
        if (sym < 16) all.push(sym);
        else {
          var prev = 0, rep;
          if (sym === 16) { if (!all.length) throw new Error('png: bad repeat'); prev = all[all.length - 1]; rep = 3 + bits(2); }
          else if (sym === 17) rep = 3 + bits(3);
          else rep = 11 + bits(7);
          while (rep--) all.push(prev);
        }
      }
      codes(huffman(all.slice(0, nlen)), huffman(all.slice(nlen)));
    } else throw new Error('png: bad block');
  } while (!last);
  return out;
}

function u32(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }

// -> { w, h, alpha: Uint8 per pixel (0-255) }
function decodeAlpha(bytes) {
  var sig = [137, 80, 78, 71, 13, 10, 26, 10], i;
  for (i = 0; i < 8; i++) if (bytes[i] !== sig[i]) throw new Error('png: not a PNG file');
  var pos = 8, w = 0, h = 0, depth = 0, ctype = 0, interlace = 0, plte = null, trns = null, idat = [];
  while (pos + 8 <= bytes.length) {
    var len = u32(bytes, pos), tag = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]), d = pos + 8;
    if (tag === 'IHDR') { w = u32(bytes, d); h = u32(bytes, d + 4); depth = bytes[d + 8]; ctype = bytes[d + 9]; interlace = bytes[d + 12]; }
    else if (tag === 'PLTE') plte = Array.prototype.slice.call(bytes, d, d + len);
    else if (tag === 'tRNS') trns = Array.prototype.slice.call(bytes, d, d + len);
    else if (tag === 'IDAT') for (i = 0; i < len; i++) idat.push(bytes[d + i]);
    else if (tag === 'IEND') break;
    pos = d + len + 4;
  }
  if (!w || !h || w > 2000 || h > 2000) throw new Error('png: bad size');
  if (interlace) throw new Error('png: interlaced files are not supported');
  var channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ctype];
  if (!channels) throw new Error('png: bad colour type');
  var raw = inflate(idat, 0);
  var bpp = Math.max(1, (channels * depth) >> 3), stride = (w * channels * depth + 7) >> 3;
  if (raw.length < (stride + 1) * h) throw new Error('png: data too short');
  var cur = [], prev = [];
  for (i = 0; i < stride; i++) prev[i] = 0;
  var alpha = new Array(w * h), luma = new Array(w * h);
  var maxv = (1 << depth) - 1;
  for (var y = 0; y < h; y++) {
    var ft = raw[y * (stride + 1)], o = y * (stride + 1) + 1, x;
    for (x = 0; x < stride; x++) {
      var a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0, v = raw[o + x];
      if (ft === 1) v += a;
      else if (ft === 2) v += b;
      else if (ft === 3) v += (a + b) >> 1;
      else if (ft === 4) {
        var p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      }
      cur[x] = v & 255;
    }
    for (x = 0; x < w; x++) {
      var al;
      if (ctype === 6) al = cur[x * 4 + 3];
      else if (ctype === 4) al = cur[x * 2 + (depth === 16 ? 2 : 1)];
      else if (ctype === 3) {
        var idx = depth === 8 ? cur[x] : ((cur[(x * depth) >> 3] >> (8 - depth - ((x * depth) & 7))) & maxv);
        al = trns && idx < trns.length ? trns[idx] : 255;
      } else if (ctype === 2) al = 255;
      else al = 255;
      if (ctype === 6 && depth === 16) al = cur[x * 8 + 6];
      if (ctype === 4 && depth === 16) al = cur[x * 4 + 2];
      alpha[y * w + x] = al;
      var lu = 255;                                   // brightness, for pictures that have no transparency at all
      if (ctype === 0 || ctype === 4) lu = depth === 8 ? cur[x * channels] : (depth === 16 ? cur[x * channels * 2] : ((cur[(x * depth) >> 3] >> (8 - depth - ((x * depth) & 7))) & maxv) * 255 / maxv);
      else if (ctype === 3 && plte) { var pi = depth === 8 ? cur[x] : ((cur[(x * depth) >> 3] >> (8 - depth - ((x * depth) & 7))) & maxv); lu = (plte[pi * 3] + plte[pi * 3 + 1] + plte[pi * 3 + 2]) / 3; }
      else if (ctype === 2 || ctype === 6) { var q = x * channels * (depth === 16 ? 2 : 1), st = depth === 16 ? 2 : 1; lu = (cur[q] + cur[q + st] + cur[q + 2 * st]) / 3; }
      luma[y * w + x] = lu;
    }
    var t = prev; prev = cur; cur = t.length ? t : [];
  }
  return { w: w, h: h, alpha: alpha, luma: luma };
}

function decodeMask(bytes) {
  var img = decodeAlpha(bytes), stride = ((img.w + 31) >> 5) << 2, out = [], i;
  for (i = 0; i < stride * img.h; i++) out[i] = 0;
  var opaque = img.alpha.every(function (a) { return a === 255; }); // no transparency: white pixels are the ink
  for (var y = 0; y < img.h; y++) for (var x = 0; x < img.w; x++) {
    var ink = opaque ? img.luma[y * img.w + x] >= 128 : img.alpha[y * img.w + x] >= 128;
    if (ink) out[y * stride + (x >> 3)] |= 1 << (x & 7);
  }
  return { w: img.w, h: img.h, bytes: out };
}

module.exports = { decodeMask: decodeMask, decodeAlpha: decodeAlpha, inflate: inflate };
