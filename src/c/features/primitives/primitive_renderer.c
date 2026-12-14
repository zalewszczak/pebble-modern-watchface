#include "./primitive_renderer.h"
#include "../feature_slot.h"
#include "../feature_render.h"
#include "../feature_icons.h"
#include "./startup_flip.h"
#include "../feature_icon_assets.h"

static const char *spacer_glyph(PrimitiveKind kind) {
  switch (kind) {
    case PRIMITIVE_KIND_SPACE: return " ";
    case PRIMITIVE_KIND_SLASH: return "/";
    case PRIMITIVE_KIND_DASH: return "-";
    default: return "";
  }
}

static bool is_text_like(PrimitiveKind kind) {
  return kind == PRIMITIVE_KIND_TEXT || kind == PRIMITIVE_KIND_SPACE
      || kind == PRIMITIVE_KIND_SLASH || kind == PRIMITIVE_KIND_DASH || kind == PRIMITIVE_KIND_PUNCT;
}

static GRect text_box_for(const PrimitiveInstance *p, int16_t box_x, int16_t box_y,
                          int16_t row_height, int16_t font_h, int16_t font_offset) {
  int16_t seg_x = box_x + p->x_offset;
  int16_t box_h = font_h + font_offset + 2;
  return GRect(seg_x, box_y + (row_height - box_h) / 2 - 1, p->width + 2, box_h);
}

void primitive_renderer_draw_feature(GContext *ctx, int16_t box_x, int16_t box_y, int16_t row_height,
                                     const PrimitiveFeature *feature, const FeatureSlot *slot,
                                     GFont font, int16_t font_h, int16_t font_offset,
                                     uint8_t outline_style, uint8_t icon_style, IconAnim *icon_anims, bool draw_debug) {
  if (!feature || feature->count == 0) return;
  uint8_t effective_outline_style = (slot && slot->allow_outline) ? outline_style : 0;
  startup_flip_set_slot(slot && slot->shake_only);
  feature_icons_set_zoom(slot && slot->big_icons);

  // Draw text outlines before drawing text content (icons split their own outline from their fill, see
  // feature_draw_phase(): in the OUTLINE phase only outlines are drawn, in the FILL phase only fills).
  uint8_t phase = feature_draw_phase();
  for (int i = 0; i < feature->count && phase != FEATURE_PHASE_FILL; i++) {
    const PrimitiveInstance *p = &feature->items[i];
    if (!is_text_like(p->kind)) continue;
    const char *text = (p->kind == PRIMITIVE_KIND_TEXT || p->kind == PRIMITIVE_KIND_PUNCT) ? p->text : spacer_glyph(p->kind);
    char flip[24];
    if (p->kind == PRIMITIVE_KIND_TEXT || p->kind == PRIMITIVE_KIND_PUNCT) {
      if (!p->aux_flag) {   // aux_flag of a text = scrolling ticker text: never flipped
        text = startup_flip_text(text, flip, sizeof(flip), (uint8_t)(box_y + i));
        if (!text) continue;
      }
    }
    GRect box = text_box_for(p, box_x, box_y, row_height, font_h, font_offset);
    feature_render_draw_text_outline_only(ctx, text, font, box, GTextOverflowModeTrailingEllipsis,
                                          GTextAlignmentLeft, p->color, effective_outline_style);
  }

  // Pass 2 -- colored content for every primitive.
  for (int i = 0; i < feature->count; i++) {
    const PrimitiveInstance *p = &feature->items[i];
    int16_t seg_x = box_x + p->x_offset;
    if (p->kind == PRIMITIVE_KIND_ICON) {
      feature_icons_draw_render_icon(ctx, p->icon_kind, p->aux, p->aux_flag, p->color, p->color2,
                                     seg_x, box_y, row_height, effective_outline_style, icon_style,
                                     icon_anims ? &icon_anims[i] : NULL, draw_debug);
      continue;
    }
    if (phase == FEATURE_PHASE_OUTLINE) continue;
    const char *text = (p->kind == PRIMITIVE_KIND_TEXT || p->kind == PRIMITIVE_KIND_PUNCT) ? p->text : spacer_glyph(p->kind);
    char flip[24];
    if (p->kind == PRIMITIVE_KIND_TEXT || p->kind == PRIMITIVE_KIND_PUNCT) {
      if (!p->aux_flag) {   // aux_flag of a text = scrolling ticker text: never flipped
        text = startup_flip_text(text, flip, sizeof(flip), (uint8_t)(box_y + i));
        if (!text) continue;
      }
    }
    GRect box = text_box_for(p, box_x, box_y, row_height, font_h, font_offset);
    feature_render_draw_text_content_only(ctx, text, font, box, GTextOverflowModeTrailingEllipsis,
                                          GTextAlignmentLeft, p->color);
    (void)draw_debug;
  }
}
