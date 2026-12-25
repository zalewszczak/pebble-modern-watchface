#pragma once

#include <pebble.h>
#include "../../platform/platform_class.h"
#include "../../data/watch_data.h"

// The custom background image, drawn behind the markers. Never kept in RAM:
// it is only ever drawn while the dial's static cache is (re)built
// (dial_cache.c), then forgotten.

// Draws the selected image (predefined resource, or the uploaded one from
// persistent storage) centred in `bounds`. `origin` is the layer's screen
// position. Does nothing when the feature is off.
// With d->bg_translucent set, every other pixel (checkerboard) of the drawn
// image is replaced by `bg`, so the plain background colour shows through.
// Returns false only when an image was supposed to be drawn but could not be
// (out of memory, storage read problem); the caller retries instead of caching.
#ifdef MODERN_COMPACT
static inline bool bg_image_draw(GContext *ctx, const WatchData *d, GRect bounds, GPoint origin, GColor bg) { (void)ctx; (void)d; (void)bounds; (void)origin; (void)bg; return true; }
#else
bool bg_image_draw(GContext *ctx, const WatchData *d, GRect bounds, GPoint origin, GColor bg);
#endif

// Identifies what bg_image_draw() would draw (0 = nothing), for the cache
// signature: changes whenever the selected image changes.
#ifdef MODERN_COMPACT
static inline uint32_t bg_image_signature(const WatchData *d) { (void)d; return 0; }
#else
uint32_t bg_image_signature(const WatchData *d);
#endif
