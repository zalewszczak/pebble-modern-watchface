#include "./marker_bitmap.h"
#include "../status/status_label.h"
#include "../../platform/platform_bw.h"

void marker_bitmap_release(GBitmap **bitmap, uint8_t *bitmap_style, bool *bitmap_tinted) {
  if (*bitmap) {
    gbitmap_destroy(*bitmap);
    *bitmap = NULL;
  }
  *bitmap_style = 255;
  *bitmap_tinted = false;
}

static uint32_t marker_bitmap_resource_id(uint8_t style) {
  switch (style) {
    case 3: return RESOURCE_ID_MODERN_BACKGROUND;
#if defined(PBL_BW)
    case 4: return RESOURCE_ID_SHADOW_BACKGROUND;
    case 5: return RESOURCE_ID_TALLY_BACKGROUND;
    case 6: return RESOURCE_ID_BELL_BACKGROUND;
    case 7: return RESOURCE_ID_FANCY_BACKGROUND;
    case 11: return RESOURCE_ID_MODERN_BOLD_BACKGROUND;
    case 12: return RESOURCE_ID_MODERN_F_BACKGROUND;
    case 13: return RESOURCE_ID_MODERN_H_BACKGROUND;
    case 14: return RESOURCE_ID_MODERN_P_BACKGROUND;
    case 15: return RESOURCE_ID_MODERN_PR_BACKGROUND;
    case 16: return RESOURCE_ID_MODERN_S_BACKGROUND;
    case 17: return RESOURCE_ID_MODERN_W_BACKGROUND;
    case 18: return RESOURCE_ID_MODERN_WR_BACKGROUND;
    case 19: return RESOURCE_ID_ROMAN_BACKGROUND;
#elif defined(PBL_ROUND)
    case 6: return RESOURCE_ID_BELL_BACKGROUND;
    case 11: return RESOURCE_ID_MODERN_BOLD_BACKGROUND;
#else
    case 4: return RESOURCE_ID_SHADOW_BACKGROUND;
    case 5: return RESOURCE_ID_TALLY_BACKGROUND;
#endif
    default: return 0;
  }
}

void marker_bitmap_ensure(GBitmap **bitmap, uint8_t *bitmap_style, bool *bitmap_tinted,
                          GColor *tint_color, bool *tint_transparent, uint8_t style) {
  if (!marker_style_is_bitmap(style)) { // not a bitmap style (custom rings draw instead)
    if (*bitmap) {
      gbitmap_destroy(*bitmap);
      *bitmap = NULL;
    }
    *bitmap_style = 255;
    *bitmap_tinted = false;
    return;
  }

  if (*bitmap_style == style && *bitmap) return;

  if (*bitmap) {
    gbitmap_destroy(*bitmap);
    *bitmap = NULL;
  }

  uint32_t res_id = marker_bitmap_resource_id(style);
  if (res_id != 0) {
    *bitmap = gbitmap_create_with_resource(res_id);
    if (!*bitmap) {
      // OUT OF MEMORY? Log the heap so `pebble logs` shows how much was left (gabbro PNG decode failures).
      APP_LOG(APP_LOG_LEVEL_ERROR, "marker bitmap %d: no memory (heap free %u, used %u)",
              (int)style, (unsigned)heap_bytes_free(), (unsigned)heap_bytes_used());
      status_label_set("MALLOC: Restart watch", STATUS_WARNING_COLOR, false);
    }
  }
  
  *bitmap_style = style;
  *bitmap_tinted = false;
  *tint_color = GColorClear;
  *tint_transparent = false;
}

void marker_bitmap_tint(GBitmap *bitmap, bool *bitmap_tinted, GColor *tint_color,
                        bool *tint_transparent, GColor tint, bool transparent) {
  if (!bitmap) return;
  if (*bitmap_tinted && tint_color->argb == tint.argb &&
      *tint_transparent == transparent) return;

#ifdef PBL_BW
  // No alpha on a 1-bit screen: the ink is always opaque and always black or white. The
  // semi-transparent option is a no-op here (the "inverted" blend below has a checkerboard version).
  tint = bw_color(tint);
  transparent = false;
#endif
  uint8_t forced_alpha_bits = transparent ? 0x80 : 0xC0;
  GBitmapFormat format = gbitmap_get_format(bitmap);

  if (format == GBitmapFormat1BitPalette || format == GBitmapFormat2BitPalette ||
      format == GBitmapFormat4BitPalette) {
    GColor *palette = gbitmap_get_palette(bitmap);
    if (palette) {
      int count = (format == GBitmapFormat1BitPalette) ? 2 :
                  (format == GBitmapFormat2BitPalette) ? 4 : 16;
      for (int i = 0; i < count; i++) {
        if ((palette[i].argb & 0xC0) == 0) continue;
        GColor new_color;
        new_color.argb = forced_alpha_bits | (tint.argb & 0x3F);
        palette[i] = new_color;
      }
    }
  } else if (format == GBitmapFormat8Bit) {
    uint8_t *data = gbitmap_get_data(bitmap);
    uint16_t stride = gbitmap_get_bytes_per_row(bitmap);
    GRect bounds = gbitmap_get_bounds(bitmap);
    for (int16_t y = 0; y < bounds.size.h; y++) {
      uint8_t *row = data + (int32_t)y * stride;
      for (int16_t x = 0; x < bounds.size.w; x++) {
        if ((row[x] & 0xC0) == 0) continue;
        row[x] = forced_alpha_bits | (tint.argb & 0x3F);
      }
    }
  }

  *bitmap_tinted = true;
  *tint_transparent = transparent;
  *tint_color = tint;
}

// Index of pixel (x, y) in a palette bitmap (1/2/4 bits per pixel, MSB first).
static uint8_t bitmap_pixel_index(const uint8_t *data, uint16_t stride, int bpp, int16_t x, int16_t y) {
  const uint8_t *row = data + (int32_t)y * stride;
  int per_byte = 8 / bpp;
  uint8_t byte = row[x / per_byte];
  int shift = 8 - bpp * ((x % per_byte) + 1);
  return (uint8_t)((byte >> shift) & ((1 << bpp) - 1));
}

// Source colour (argb8) of pixel (x, y), or 0 for an unsupported format.
static uint8_t bitmap_argb_at(GBitmap *bitmap, int bpp, const GColor *palette, int16_t x, int16_t y) {
  const uint8_t *src = gbitmap_get_data(bitmap);
  const uint16_t stride = gbitmap_get_bytes_per_row(bitmap);
  if (bpp == 8) return src[(int32_t)y * stride + x];
  return palette[bitmap_pixel_index(src, stride, bpp, x, y)].argb;
}

static int bitmap_bpp(GBitmap *bitmap) {
  GBitmapFormat f = gbitmap_get_format(bitmap);
  return (f == GBitmapFormat1BitPalette) ? 1 : (f == GBitmapFormat2BitPalette) ? 2 :
         (f == GBitmapFormat4BitPalette) ? 4 : (f == GBitmapFormat8Bit) ? 8 : 0;
}

// The picture squeezed to dw x dh (nearest pixel), written straight into the frame buffer; `origin` is the layer's
// position in it. Used while a bottom notification shrinks the dial.
static void marker_bitmap_draw_scaled(GContext *ctx, GBitmap *bitmap, GRect bounds, GPoint origin, int16_t dw, int16_t dh) {
  const int bpp = bitmap_bpp(bitmap);
  if (bpp == 0) return;
  const GColor *palette = (bpp < 8) ? gbitmap_get_palette(bitmap) : NULL;
  if (bpp < 8 && !palette) return;
  const GRect bb = gbitmap_get_bounds(bitmap);
  const int16_t dx0 = origin.x + bounds.origin.x + (bounds.size.w - dw) / 2;
  const int16_t dy0 = origin.y + bounds.origin.y + (bounds.size.h - dh) / 2;
  GBitmap *fb = graphics_capture_frame_buffer(ctx);
  if (!fb) return;
  const GRect fbb = gbitmap_get_bounds(fb);
  for (int16_t y = 0; y < dh; y++) {
    const int16_t fy = dy0 + y;
    if (fy < fbb.origin.y || fy >= fbb.origin.y + fbb.size.h) continue;
    const GBitmapDataRowInfo ri = gbitmap_get_data_row_info(fb, (uint16_t)fy);
    const int16_t sy = (int16_t)((int32_t)y * bb.size.h / dh);
    for (int16_t x = 0; x < dw; x++) {
      const int16_t fx = dx0 + x;
      if (fx < fbb.origin.x || fx >= fbb.origin.x + fbb.size.w || fx < ri.min_x || fx > ri.max_x) continue;
      const uint8_t argb = bitmap_argb_at(bitmap, bpp, palette, (int16_t)((int32_t)x * bb.size.w / dw), sy);
      const int cover = (argb >> 6) & 3;
      if (cover == 0) continue;
#ifdef PBL_BW
      if (argb & 0x3F) ri.data[fx >> 3] |= (uint8_t)(1 << (fx & 7)); else ri.data[fx >> 3] &= (uint8_t)~(1 << (fx & 7));
#else
      uint8_t *px = &ri.data[fx];
      int r = (*px >> 4) & 3, g = (*px >> 2) & 3, b = *px & 3;
      r = (r * (3 - cover) + ((argb >> 4) & 3) * cover + 1) / 3;
      g = (g * (3 - cover) + ((argb >> 2) & 3) * cover + 1) / 3;
      b = (b * (3 - cover) + (argb & 3) * cover + 1) / 3;
      *px = (uint8_t)(0xC0 | (r << 4) | (g << 2) | b);
#endif
    }
  }
  graphics_release_frame_buffer(ctx, fb);
}

void marker_bitmap_draw(GContext *ctx, GBitmap *bitmap, GRect bounds, GPoint origin,
                        bool anim_active, int32_t anim_progress_1000) {
  if (!bitmap) return;

  GRect bmp_bounds = gbitmap_get_bounds(bitmap);
  int16_t dw, dh;
  marker_fit_size(bmp_bounds.size.w, bmp_bounds.size.h, bounds, &dw, &dh);
  if (dw != bmp_bounds.size.w || dh != bmp_bounds.size.h) {
    marker_bitmap_draw_scaled(ctx, bitmap, bounds, origin, dw, dh);
    return;
  }
  GRect dest = GRect(bounds.origin.x + (bounds.size.w - bmp_bounds.size.w) / 2,
                     bounds.origin.y + (bounds.size.h - bmp_bounds.size.h) / 2,
                     bmp_bounds.size.w, bmp_bounds.size.h);
  graphics_context_set_compositing_mode(ctx, GCompOpSet);

  // Bitmap marker styles currently draw immediately. The animation arguments
  // are retained so the renderer can share one call shape with procedural and
  // text markers if a true bitmap reveal is implemented later.
  (void)anim_active;
  (void)anim_progress_1000;
  graphics_draw_bitmap_in_rect(ctx, bitmap, dest);
}


// Blends the bitmap into what is already drawn as a contrast colour: pixels
// over a light background become black, over a dark background white. The
// bitmap's own colours are ignored; its palette alpha (anti-aliasing) is the
// coverage. `semi` halves the coverage, like the semi-transparent option.
// `origin` is the layer's position in the frame buffer.
#ifndef PBL_BW // the inverted blend is not available on the B&W watches
void marker_bitmap_draw_inverted(GContext *ctx, GBitmap *bitmap, GRect bounds, GPoint origin, bool semi) {
  if (!bitmap) return;
  GBitmapFormat format = gbitmap_get_format(bitmap);
  int bpp = (format == GBitmapFormat1BitPalette) ? 1 : (format == GBitmapFormat2BitPalette) ? 2 :
            (format == GBitmapFormat4BitPalette) ? 4 : (format == GBitmapFormat8Bit) ? 8 : 0;
  if (bpp == 0) return;
  const GColor *palette = (bpp < 8) ? gbitmap_get_palette(bitmap) : NULL;
  if (bpp < 8 && !palette) return;

  GRect bmp_bounds = gbitmap_get_bounds(bitmap);
  int16_t dw, dh;
  marker_fit_size(bmp_bounds.size.w, bmp_bounds.size.h, bounds, &dw, &dh);
  int16_t dest_x = origin.x + bounds.origin.x + (bounds.size.w - dw) / 2;
  int16_t dest_y = origin.y + bounds.origin.y + (bounds.size.h - dh) / 2;

  GBitmap *fb = graphics_capture_frame_buffer(ctx);
  if (!fb) return;
  if (gbitmap_get_format(fb) == GBitmapFormat8Bit || gbitmap_get_format(fb) == GBitmapFormat8BitCircular) {
    const GRect fb_bounds = gbitmap_get_bounds(fb);
    for (int16_t y = 0; y < dh; y++) {
      int16_t fy = dest_y + y;
      if (fy < fb_bounds.origin.y || fy >= fb_bounds.origin.y + fb_bounds.size.h) continue;
      const GBitmapDataRowInfo ri = gbitmap_get_data_row_info(fb, (uint16_t)fy);
      for (int16_t x = 0; x < dw; x++) {
        int16_t fx = dest_x + x;
        if (fx < fb_bounds.origin.x || fx >= fb_bounds.origin.x + fb_bounds.size.w) continue;
        if (fx < ri.min_x || fx > ri.max_x) continue;
        const uint8_t argb = bitmap_argb_at(bitmap, bpp, palette,
                                            (int16_t)((int32_t)x * bmp_bounds.size.w / dw),
                                            (int16_t)((int32_t)y * bmp_bounds.size.h / dh));
        int cover = (argb >> 6) & 3; // 0..3
        if (cover == 0) continue;
        if (semi && cover > 1) cover = 1 + (cover - 1) / 2; // 3->2, 2->1
        uint8_t *px = &ri.data[fx];
        int r = (*px >> 4) & 3, g = (*px >> 2) & 3, b = *px & 3;
        // Luminance 0..30 (weights 3/6/1 over 2-bit channels, roughly Rec.601).
        int lum = (r * 3 + g * 6 + b * 1);
        int target = (lum > 15) ? 0 : 3; // light background -> black, dark -> white
        // cover/3 mix toward the target, per channel.
        r = (r * (3 - cover) + target * cover + 1) / 3;
        g = (g * (3 - cover) + target * cover + 1) / 3;
        b = (b * (3 - cover) + target * cover + 1) / 3;
        *px = (uint8_t)(0xC0 | (r << 4) | (g << 2) | b);
      }
    }
  }
  graphics_release_frame_buffer(ctx, fb);
}
#endif // !PBL_BW
