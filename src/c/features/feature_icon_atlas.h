#pragma once
#include <pebble.h>
#include "../platform/platform_class.h"
#include "../generated/icon_atlas.h"
#include "../platform/platform_bw.h"

// Icon atlases: every styled complication icon is one cell of a vertical strip (one strip per icon style, see
// scripts/generate-icon-atlas.py). A cell is PL_SUN_ICON_DRAW_W x PL_ICON_DRAW pixels. Drawing an icon is drawing a
// PL_ICON_DRAW-tall window of the strip, and so is the "slide in" animation: when the icon at a place changes, the
// window scrolls from the old icon (or from one a couple of cells away, through the icons in between) to the new
// one, like a slot machine reel. The window is the icon's own size, so nothing is drawn outside its area.

// Per icon position in a complication (one per item of a FeatureSlot).
typedef struct {
  uint8_t cell;    // 0 = nothing drawn here yet, ICON_ANIM_BLANK = a non-atlas icon (or nothing), else cell + 1
  uint8_t from;    // same encoding: where the running slide started
  uint16_t start;  // millisecond clock (mod 65536) when the slide started
} IconAnim;

#define ICON_ANIM_BLANK 0xFF

// Marks the position as showing something that is not an atlas icon (the next atlas icon slides in from nothing).
void icon_atlas_set_blank(IconAnim *anim);

// Per paint of the complications layer: begin before the first icon, end after the last. `end` frees the atlases
// (they are only kept for the duration of one paint) and, while an icon is sliding, schedules the next paint of `layer`.
void icon_atlas_begin_paint(Layer *layer);
void icon_atlas_end_paint(Layer *layer);
// Stops the animation timer (layer going away).
void icon_atlas_deinit(void);

#ifdef MODERN_PICTURES
// Start-up slide for icons that are drawn by code (battery, moon, compass...; colour watches only, the black-and-white
// ones are size-limited and just show them). Around the normal drawing call:
//   left = icon_atlas_blank_left(anim);                // 1000 -> 0 during the slide, 0 = nothing to do
//   bg = left ? icon_slide_capture(ctx, r) : NULL;     // copy the pixels behind the icon (r in layer coordinates)
//   ...draw the icon as usual...
//   if (bg) icon_slide_apply(ctx, r, bg, left);        // move what the icon drew up from below; frees bg
int16_t icon_atlas_blank_left(IconAnim *anim);
uint8_t *icon_slide_capture(GContext *ctx, GRect r);
// Large icons: restores the background captured in `bg` and redraws the icon's pixels (those that differ from it) twice as large,
// growing from `anchor_x` to the right and from the middle of the rows of `r` up and down. Frees `bg`.
void icon_zoom_apply(GContext *ctx, GRect r, uint8_t *bg, int16_t anchor_x);
void icon_slide_apply(GContext *ctx, GRect r, uint8_t *bg, int16_t left);
#endif

// Draws atlas icon `cell` at `pos`, w x h pixels (h = PL_ICON_DRAW), in icon style `style` (0 simple, 1 hollow, 2 full
// color; tinted with `color` except full color), with the outline pass when outline_style != 0. `anim` (may be NULL)
// tracks the position: a change of `cell` starts the slide.
void icon_atlas_draw(GContext *ctx, GPoint pos, uint8_t cell, IconAnim *anim, uint8_t style, uint8_t outline_style,
                     GColor outline_color, GColor color, int16_t w, int16_t h);
