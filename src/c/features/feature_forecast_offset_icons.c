#include "./feature_forecast_offset_icons.h"
#include "./feature_icon_assets.h"
#include "../platform/platform_bw.h"

// Each icon here is a full 16x16 canvas like every other icon in this app
// (so this reuses feature_icon_assets_draw_styled_with_outline() completely
// unchanged -- no separate narrow-icon code path), but only the LEFT 8px
// actually has content ("1".."6" or "1d".."3d"); the right half is blank/
// transparent. That's what lets feature_icons.c's own width table give
// this icon kind a layout width of roughly half a normal icon (see
// s_icon_plus_gap_width there) so the weather icon drawn right after it
// sits snug against the populated half instead of leaving a gap sized for
// a full icon -- the whole point of drawing it "oversized" like this
// rather than adding new fixed-width-icon drawing code.
//
// Unlike every other icon table in this app, there's only ONE piece of art
// per index here, not a simple/hollow/fullcolor triple -- these are plain
// digit glyphs with nothing for "hollow" or "full color" to add, so the
// same resource is reused for all three IconResourceSet fields rather than
// tripling the number of image files for no visual benefit. The outline
// pass and simple/hollow tinting in feature_icon_assets_draw_styled_with_outline()
// still apply on top of that one piece of art, same as any other icon (the
// full color style draws it like Simple, see feature_forecast_offset_icons_draw_with_outline()).
//
// Index 0-5 = "+1h" through "+6h" (features_layer.c content ids 87-92),
// 6-8 = "+1 day" through "+3 days" (content ids 93-95), 9-14 = "+7h" through "+12h" -- both computed as
// content-87 by weather resolver, the same index forecast_temp_c/
// forecast_condition in watch_data.h already use for this same data.
#define FORECAST_ICON(n) { RESOURCE_ID_ICON_FORECAST_##n, RESOURCE_ID_ICON_FORECAST_##n, RESOURCE_ID_ICON_FORECAST_##n }
static const IconResourceSet FORECAST_OFFSET_ICON_SETS[15] = {
  FORECAST_ICON(0), FORECAST_ICON(1), FORECAST_ICON(2),
  FORECAST_ICON(3), FORECAST_ICON(4), FORECAST_ICON(5),
  FORECAST_ICON(6), FORECAST_ICON(7), FORECAST_ICON(8),
  // 9-14 = "+7h" through "+12h" (images/forecast_9.png .. forecast_14.png).
  FORECAST_ICON(9), FORECAST_ICON(10), FORECAST_ICON(11),
  FORECAST_ICON(12), FORECAST_ICON(13), FORECAST_ICON(14),
};
#undef FORECAST_ICON

#define ICON_W PL_ICON_DRAW
#define ICON_H PL_ICON_DRAW

void feature_forecast_offset_icons_draw_with_outline(GContext *ctx, GPoint top_left, uint8_t idx,
                                                      uint8_t style, uint8_t outline_style,
                                                      GColor outline_color, GColor color) {
  if (idx > 14) return;
  // The digit glyphs have no full color art: drawn as full color they were the raw black ink, untinted, while the
  // outline still followed the text color (black on black = invisible). Full color therefore draws them like Simple,
  // tinted with the text color, so glyph and outline contrast with each other like any text.
  if (style == 2) style = 0;
  feature_icon_assets_draw_styled_with_outline(ctx, top_left, &FORECAST_OFFSET_ICON_SETS[idx], style,
                                               outline_style, outline_color, color, ICON_W, ICON_H);
}
