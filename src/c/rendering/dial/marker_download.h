#pragma once

#include <pebble.h>

// The "Downloaded" index set: a 1-bit mask picked in the settings page (from the extras folder of the watchface's
// GitHub repository) and kept in persistent storage. Its pixels are a GBitmap 1BitPalette (1 = ink, rows padded to
// 4 bytes, least significant bit first), sent in <= 255 byte chunks. Compiled on every platform, so keep it small.
#define MARKER_STYLE_DOWNLOADED 20
#define MARKER_DL_SLOT 11   // the slot byte of the BG_IMG_BEGIN message that carries it

void marker_download_begin(uint32_t stamp, uint16_t chunks, uint16_t w, uint16_t h);
void marker_download_write(uint16_t index, const uint8_t *data, uint16_t len);
bool marker_download_commit(uint32_t stamp);
void marker_download_clear(void);
bool marker_download_active(void);   // a transfer is in progress
void marker_download_abort(void);
// Identifies the stored image (0 = none); changes whenever it does.
uint32_t marker_download_stamp(void);
// Draws the stored image (nothing when there is none) centred in `bounds`, in `color`, without allocating memory.
void marker_download_draw(GContext *ctx, GRect bounds, GColor color, bool translucent);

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
