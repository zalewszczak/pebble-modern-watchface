#pragma once

#include <pebble.h>

// Which kind of watch this build is for. Three macros replace the old all-purpose PBL_BW:
//
//   MODERN_COMPACT  144x168 watches with a 64 KB app region: flint, diorite (black and white) and basalt (colour).
//                   Compact geometry (platform_bw.h), small limits (items per slot, fonts, phone slot buffer), 1-bit
//                   art, and none of the features that need a picture buffer in RAM (background pictures, uploaded
//                   and downloaded images, full-colour icons, the 8-bit dial cache).
//   PBL_BW          the SDK's own macro: a 1-bit screen. Pixel code that writes the 1-bit frame buffer, and colours
//                   that have to become black or white.
//   PBL_COLOR       the SDK's own macro: a colour screen (basalt, emery, gabbro). Colour behaviour.
//
// So: flint/diorite = COMPACT + BW, basalt = COMPACT + COLOR, emery/gabbro = COLOR only.
//
// MODERN_PICTURES is the opposite of COMPACT for colour watches: they have the RAM for 8-bit pictures and the
// full-colour icon atlas.
#if defined(PBL_BW) || defined(PBL_PLATFORM_BASALT)
#define MODERN_COMPACT 1
#endif

#if defined(PBL_COLOR) && !defined(MODERN_COMPACT)
#define MODERN_PICTURES 1
#endif
