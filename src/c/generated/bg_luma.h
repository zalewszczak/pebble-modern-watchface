// GENERATED FILE -- do not hand-edit.
// Produced by scripts/generate-bg-luma.py: mean brightness (0-254, 255 = unknown) of the built-in pictures.
#pragma once

#include <pebble.h>

#ifdef PBL_ROUND
static const uint8_t BG_PRESET_LUMA[] = { 117, 68, 80, 89, 83, 160, 103, 147, 120 };
static const uint8_t WBG_LUMA[][20] = {
  { 114, 32, 116, 34, 100, 34, 130, 47, 93, 32, 78, 28, 57, 24, 121, 59, 48, 23, 90, 34 },
  { 100, 27, 102, 28, 100, 34, 146, 53, 94, 32, 74, 27, 52, 25, 127, 63, 38, 22, 91, 34 },
};
#define BG_PRESET_LUMA_N 9
#define WBG_LUMA_N 2
#else
static const uint8_t BG_PRESET_LUMA[] = { 191, 210, 144, 79, 47, 127, 150, 118, 223, 139, 207, 129, 120, 202, 181, 53, 56, 19 };
static const uint8_t WBG_LUMA[][20] = {
  { 136, 38, 139, 41, 120, 41, 156, 56, 110, 39, 93, 33, 69, 31, 149, 74, 58, 28, 109, 41 },
  { 125, 35, 129, 36, 127, 44, 180, 66, 118, 42, 94, 36, 67, 33, 162, 79, 51, 29, 116, 45 },
};
#define BG_PRESET_LUMA_N 18
#define WBG_LUMA_N 2
#endif

// Brightness of predefined background n (1-based), 255 when unknown.
static inline uint8_t bg_preset_luma(uint8_t n) { return (n >= 1 && n <= BG_PRESET_LUMA_N) ? BG_PRESET_LUMA[n - 1] : 255; }

// Brightness of the weather background for style (1-based), weather class wx and time of day, with the same
// fallbacks as weatherbg_picture(): other time of day, then clear sky. 255 when unknown.
static inline uint8_t weatherbg_luma(uint8_t style, uint8_t wx, bool night) {
  if (style < 1 || style > WBG_LUMA_N) return 255;
  if (wx > 9) wx = 0;
  const uint8_t *r = WBG_LUMA[style - 1];
  uint8_t v = r[wx * 2 + (night ? 1 : 0)];
  if (v == 255) v = r[wx * 2 + (night ? 0 : 1)];
  if (v == 255) v = r[night ? 1 : 0];
  if (v == 255) v = r[night ? 0 : 1];
  return v;
}
