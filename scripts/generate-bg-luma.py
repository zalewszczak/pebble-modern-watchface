#!/usr/bin/env python3
"""Brightness table of the pictures built into the watchface -> src/c/generated/bg_luma.h

"Day/night colors from picture brightness" needs the mean brightness (0-254, 255 = unknown) of the picture the
watch is showing. Own and plugin pictures are measured on the phone; the predefined and weather pictures are
resources, so their brightness is measured here, at build time, and compiled into the watch app (about 200 bytes).

Run it after generate-weather-backgrounds.js (the weather style order comes from the generated manifest
src/pkjs/data/generated/weather-backgrounds.js). Optional argument: resources folder (default ./resources).
"""
import os, re, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RES = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'resources')
CONDITIONS = ['clear_sky', 'partly_cloudy', 'overcast', 'fog', 'drizzle', 'rain', 'heavy_rain', 'snow', 'thunderstorm', 'sleet']

def luma(path):
    if not os.path.exists(path):
        return 255
    im = Image.open(path).convert('RGB').resize((32, 32))
    raw = im.tobytes()
    px = [(raw[i], raw[i + 1], raw[i + 2]) for i in range(0, len(raw), 3)]
    return min(254, int(round(sum(0.299 * r + 0.587 * g + 0.114 * b for r, g, b in px) / len(px))))

def presets(shape):
    d = os.path.join(RES, shape, 'backgrounds')
    out = []
    n = 1
    while os.path.exists(os.path.join(d, '%d.png' % n)):
        out.append(luma(os.path.join(d, '%d.png' % n)))
        n += 1
    return out

manifest = open(os.path.join(ROOT, 'src', 'pkjs', 'data', 'generated', 'weather-backgrounds.js'), encoding='utf8').read()
styles = [m.group(1) for m in re.finditer(r'\{ id: "([^"]+)"', manifest)]

def weather(shape):
    rows = []
    for s in styles:
        row = []
        for c in CONDITIONS:
            for tod in ('day', 'night'):
                row.append(luma(os.path.join(RES, shape, 'weatherbg', s, '%s_%s.png' % (c, tod))))
        rows.append(row)
    return rows

def arr(name, values):
    return 'static const uint8_t %s[] = { %s };' % (name, ', '.join(map(str, values)) or '255')

lines = ['// GENERATED FILE -- do not hand-edit.',
         '// Produced by scripts/generate-bg-luma.py: mean brightness (0-254, 255 = unknown) of the built-in pictures.',
         '#pragma once', '', '#include <pebble.h>', '']
for shape, macro, guard in (('round', 'RD', '#ifdef PBL_ROUND'), ('square', 'SQ', '#else')):
    p = presets(shape)
    rows = weather(shape)
    lines.append(guard)
    lines.append(arr('BG_PRESET_LUMA', p))
    lines.append('static const uint8_t WBG_LUMA[][20] = {')
    for r in rows:
        lines.append('  { %s },' % ', '.join(map(str, r)))
    if not rows:
        lines.append('  { 255 },')
    lines.append('};')
    lines.append('#define BG_PRESET_LUMA_N %d' % len(p))
    lines.append('#define WBG_LUMA_N %d' % len(rows))
lines.append('#endif')
lines.append('')
lines += [
 '// Brightness of predefined background n (1-based), 255 when unknown.', 'static inline uint8_t bg_preset_luma(uint8_t n) { return (n >= 1 && n <= BG_PRESET_LUMA_N) ? BG_PRESET_LUMA[n - 1] : 255; }',
 '',
 '// Brightness of the weather background for style (1-based), weather class wx and time of day, with the same',
 '// fallbacks as weatherbg_picture(): other time of day, then clear sky. 255 when unknown.',
 'static inline uint8_t weatherbg_luma(uint8_t style, uint8_t wx, bool night) {',
 '  if (style < 1 || style > WBG_LUMA_N) return 255;',
 '  if (wx > 9) wx = 0;',
 '  const uint8_t *r = WBG_LUMA[style - 1];',
 '  uint8_t v = r[wx * 2 + (night ? 1 : 0)];',
 '  if (v == 255) v = r[wx * 2 + (night ? 0 : 1)];',
 '  if (v == 255) v = r[night ? 1 : 0];',
 '  if (v == 255) v = r[night ? 0 : 1];',
 '  return v;',
 '}', '']
open(os.path.join(ROOT, 'src', 'c', 'generated', 'bg_luma.h'), 'w').write('\n'.join(lines))
print('wrote src/c/generated/bg_luma.h (%d presets square, %d round, %d weather styles)' % (len(presets('square')), len(presets('round')), len(styles)))
