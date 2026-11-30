#pragma once

#include <pebble.h>
#include "./marker_download.h"

// Bitmap marker resource management is kept separate from procedural marker
// geometry. The caller owns the state fields and this module owns the bitmap
// resource/tint operations.
// Bitmap marker styles: 3-5 (Modern, Shadow, Tally, the only ones inside the app) and 20 (the downloaded set,
// marker_download.c; Bell, Fancy and the Modern/Roman variants, formerly 6, 7 and 11-19, are downloaded too: the
// phone sends 20 for them). 0-2, 8-10 are ring-based (see marker_layer.c).
static inline bool marker_style_is_bitmap(uint8_t style) {
  return (style >= 3 && style <= 5) || style == MARKER_STYLE_DOWNLOADED;
}
void marker_bitmap_release(GBitmap **bitmap, uint8_t *bitmap_style, bool *bitmap_tinted);
void marker_bitmap_ensure(GBitmap **bitmap, uint8_t *bitmap_style, bool *bitmap_tinted,
                          GColor *tint_color, bool *tint_transparent, uint8_t style);
void marker_bitmap_tint(GBitmap *bitmap, bool *bitmap_tinted, GColor *tint_color,
                        bool *tint_transparent, GColor tint, bool transparent);
void marker_bitmap_draw(GContext *ctx, GBitmap *bitmap, GRect bounds,
                        bool anim_active, int32_t anim_progress_1000);
#ifdef PBL_BW
static inline void marker_bitmap_draw_inverted(GContext *ctx, GBitmap *bitmap, GRect bounds, GPoint origin, bool semi) { (void)ctx; (void)bitmap; (void)bounds; (void)origin; (void)semi; }
#else
void marker_bitmap_draw_inverted(GContext *ctx, GBitmap *bitmap, GRect bounds, GPoint origin, bool semi);
#endif
