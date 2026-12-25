#pragma once

#include <pebble.h>
#include "../../platform/platform_class.h"

// The "Downloaded" index set: a 1-bit mask picked in the settings page (from the extras folder of the watchface's
// GitHub repository) and kept in persistent storage. Its pixels are a GBitmap 1BitPalette (1 = ink, rows padded to
// 4 bytes, least significant bit first), sent in <= 255 byte chunks. Colour watches only (the B&W ones keep all their indices inside the app).
#define MARKER_STYLE_DOWNLOADED 20
#define MARKER_DL_SLOT 11   // the slot byte of the BG_IMG_BEGIN message that carries it

#if defined(MODERN_COMPACT)
// The B&W watches (Pebble 2 Duo / 2 HR) have no downloaded indices: every bitmap style is a resource inside the app
// (marker_bitmap.c), and the code below is not compiled in. The only thing left is removing an image that an earlier
// version stored in persistent storage (marker_download_purge_stale, called once at start).
void marker_download_purge_stale(void);
static inline uint32_t marker_download_stamp(void) { return 0; }
static inline bool marker_download_active(void) { return false; }
#else
static inline void marker_download_purge_stale(void) {}
void marker_download_begin(uint32_t stamp, uint16_t chunks, uint16_t w, uint16_t h);
void marker_download_write(uint16_t index, const uint8_t *data, uint16_t len);
bool marker_download_commit(uint32_t stamp);
void marker_download_clear(void);
bool marker_download_active(void);   // a transfer is in progress
// Identifies the stored image (0 = none); changes whenever it does.
uint32_t marker_download_stamp(void);
// Draws the stored image (nothing when there is none) centred in `bounds`, in `color`, without allocating memory.
void marker_download_draw(GContext *ctx, GRect bounds, GColor color, bool translucent);

#endif

// Size an index picture of bw x bh is drawn at inside `bounds` (the unobstructed area). A bottom notification shrinks
// the area: round scales the whole picture down uniformly (it must stay a circle), square squeezes it vertically only,
// so the indices at the top and bottom stay visible. Full size when nothing is in the way.
static inline void marker_fit_size(int16_t bw, int16_t bh, GRect bounds, int16_t *dw, int16_t *dh) {
  *dw = bw; *dh = bh;
  if (bounds.size.h >= bh && bounds.size.w >= bw) return;
#ifdef PBL_ROUND
  int32_t s = 1000;
  if (bounds.size.w * 1000 / bw < s) s = bounds.size.w * 1000 / bw;
  if (bounds.size.h * 1000 / bh < s) s = bounds.size.h * 1000 / bh;
  *dw = (int16_t)(bw * s / 1000); *dh = (int16_t)(bh * s / 1000);
#else
  if (bounds.size.h < bh) *dh = bounds.size.h;
#endif
}
