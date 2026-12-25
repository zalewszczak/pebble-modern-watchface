#pragma once
#include <pebble.h>
#include "../platform/platform_class.h"

// Complications are painted in two passes so that no outline ever lands on top of a neighbouring icon or text:
// first the outlines (and pills) of EVERY slot, then the fills. FEATURE_PHASE_ALL = outline then fill per item.
#define FEATURE_PHASE_ALL 0
#define FEATURE_PHASE_OUTLINE 1
#define FEATURE_PHASE_FILL 2
void feature_draw_set_phase(uint8_t phase);
uint8_t feature_draw_phase(void);

// One icon in the looks that tint one piece of art: 0=simple, 1=hollow (the full color look is atlas-only).
// A resource id of 0 means "no art for this style yet" and is skipped rather
// than crashing -- lets new icon identities be wired up before every style's
// artwork exists (see feature_icons.c / feature_weather_icons.c tables).
// Full-colour art exists only on the colour watches. On the B&W ones the resource ids do not exist
// at all, so the tables must not name them: ICON_FULLCOLOR_ID(x) is the id there and 0 on B&W
// (the argument is never expanded, so an undefined RESOURCE_ID_* is fine).
#ifdef MODERN_PICTURES
#define ICON_FULLCOLOR_ID(x) x
#else
#define ICON_FULLCOLOR_ID(x) 0
#endif

typedef struct {
  uint32_t simple;
  uint32_t hollow;
  uint32_t fullcolor;
} IconResourceSet;

void feature_icon_assets_get_outline_offsets(uint8_t style, const GPoint **offsets, int *count);
void feature_icon_assets_draw_tiny(GContext *ctx, GPoint top_left, const uint8_t *pattern, int rows, int width, GColor color);
void feature_icon_assets_draw_bitmap_tinted_sized(GContext *ctx, GBitmap *bmp, GPoint top_left, GColor color, int16_t w, int16_t h, bool transparent);

// Resource-set icons (the forecast hour/day digits): simple or hollow art tinted with the text color, with the
// same shifted-copies outline as every atlas icon. All other icons are atlas cells (feature_icon_atlas.h).
uint32_t feature_icon_assets_resolve_styled(const IconResourceSet *set, uint8_t style);
void feature_icon_assets_draw_styled_with_outline(GContext *ctx, GPoint pos, const IconResourceSet *set, uint8_t style, uint8_t outline_style, GColor outline_color, GColor color, int16_t w, int16_t h);
