#include "./feature_controller.h"
#include <string.h>
#include "../data/watch_ui.h"
#include "../fonts/font_lookup.h"
#include "../input/input.h"
#include "./feature_layout.h"
#include "./feature_icons.h"
#include "./primitives/primitive_layout.h"
#include "./primitives/primitive_transport.h"

// The slot cache whose seconds needs the time service asks about (set in set_data, cleared when its layer is destroyed).
static FeaturesState *s_seconds_state;

// The controller owns feature-state refresh orchestration and the shared

static FontSlot s_corner_font_slot = FONT_SLOT_EMPTY;

void feature_controller_ensure_corner_custom_font(uint8_t font_id) {
  font_lookup_resolve(&s_corner_font_slot, font_id);
}

void feature_controller_unload_fonts(void) {
  font_lookup_release(&s_corner_font_slot);
}

static bool sequence_has_second_refresh(const PrimitiveFeature *feature) {
  if (!feature) return false;
  for (int i = 0; i < feature->count; i++)
    if (feature->items[i].refresh_class == PRIMITIVE_REFRESH_SECOND) return true;
  return false;
}

static void feature_controller_recompute_slot_value(FeatureSlot *slot, int slot_index, const WatchData *data,
                                                     GColor main_color, GColor accent_color, GColor bg_color,
                                                     GFont font, int16_t font_h, time_t now, struct tm *t) {
  slot->draw_pill = (slot->color_mode == 2);
  slot->pill_bg = bg_color;
  memset(&slot->primitives, 0, sizeof(slot->primitives));

  const uint8_t *ids = NULL;
  const uint8_t *aux = NULL;
#ifndef PBL_ROUND
  if (slot_index >= SLOT_CORNER_TL && slot_index <= SLOT_CORNER_BR) {
    int idx = slot_index - SLOT_CORNER_TL;
    ids = data->corner_primitive_ids[idx];
    aux = data->corner_primitive_aux[idx];
  } else
#endif
  if (slot_index >= SLOT_UPPER_L1 && slot_index <= SLOT_RIGHT_L2) {
    ids = data->edge_line_primitive_ids[slot_index];
    aux = data->edge_line_primitive_aux[slot_index];
  }
  if (ids && aux && ids[0] != PRIM_ID_NONE) {
    (void)primitive_transport_try_build(&slot->primitives, ids, aux, data, now, t,
                                        slot->color_mode, main_color, accent_color);
  }
  uint16_t tight_mask = (uint16_t)(data->primitive_tight_mask_lo | ((uint16_t)data->primitive_tight_mask_hi << 8));
#ifndef PBL_ROUND
  if (slot_index >= SLOT_CORNER_TL && slot_index <= SLOT_CORNER_BR)
    slot->primitives.tight = (tight_mask >> (slot_index - SLOT_CORNER_TL)) & 1u;
  else
#endif
  if (slot_index >= SLOT_UPPER_L1 && slot_index <= SLOT_RIGHT_L2)
    slot->primitives.tight = (tight_mask >> (4 + slot_index)) & 1u;
  slot->needs_second_refresh = sequence_has_second_refresh(&slot->primitives);
  if (slot->primitives.count > 0) primitive_layout_compute(&slot->primitives, slot, font, font_h);
}

static void feature_controller_recompute_all_values(FeaturesState *state) {
  if (!state->data) return;
  time_t now = time(NULL);
  // localtime() returns one shared buffer that later localtime() calls (weather update time, events, ISS...) overwrite,
  // so take a copy: otherwise a later slot can read the seconds of some other time (often 0).
  struct tm now_tm = *localtime(&now);
  struct tm *t = &now_tm;
  GColor bg, main_color, accent_color;
  watch_ui_get_active_color_scheme(state->data, now, &bg, &main_color, &accent_color);
  feature_controller_ensure_corner_custom_font(state->data->corner_font);
  GFont font = font_lookup_resolve(&s_corner_font_slot, state->data->corner_font);
  int16_t font_h = font_lookup_height(state->data->corner_font);

  for (int i = 0; i < FEATURES_MAX_SLOTS; i++) {
    if (!state->slots[i].active) continue;
    feature_controller_recompute_slot_value(&state->slots[i], i, state->data, main_color, accent_color, bg, font, font_h, now, t);
  }
}

static void feature_controller_recompute_second_slots(FeaturesState *state) {
  if (!state->data) return;
  time_t now = time(NULL);
  // localtime() returns one shared buffer that later localtime() calls (weather update time, events, ISS...) overwrite,
  // so take a copy: otherwise a later slot can read the seconds of some other time (often 0).
  struct tm now_tm = *localtime(&now);
  struct tm *t = &now_tm;
  GColor bg, main_color, accent_color;
  watch_ui_get_active_color_scheme(state->data, now, &bg, &main_color, &accent_color);
  GFont font = font_lookup_resolve(&s_corner_font_slot, state->data->corner_font);
  int16_t font_h = font_lookup_height(state->data->corner_font);

  for (int i = 0; i < FEATURES_MAX_SLOTS; i++) {
    if (!state->slots[i].active || !state->slots[i].needs_second_refresh) continue;
    if (state->slots[i].shake_only && !input_shake_features_active()) continue;
    feature_controller_recompute_slot_value(&state->slots[i], i, state->data, main_color, accent_color, bg, font, font_h, now, t);
  }
}

void feature_controller_set_data(FeaturesState *state, WatchData *data) {
  state->data = data;
  s_seconds_state = data ? state : NULL;
  feature_icons_set_media_art(data ? data->media_art : NULL);
  feature_layout_recompute(state);
  for (int i = 0; i < FEATURES_MAX_SLOTS; i++) {
    state->slots[i].shake_only = data && ((data->shake_only_mask >> i) & 1u);
    state->slots[i].big_icons = data && ((data->big_icon_mask >> i) & 1u);
  }
  feature_controller_recompute_all_values(state);
}

void feature_controller_refresh_values(FeaturesState *state) {
  feature_controller_recompute_all_values(state);
}

void feature_controller_forget_state(FeaturesState *state) {
  if (s_seconds_state == state) s_seconds_state = NULL;
}

bool feature_controller_seconds_needed(const WatchData *data) {
  if (s_seconds_state && s_seconds_state->data == data) {
    for (int i = 0; i < FEATURES_MAX_SLOTS; i++) {
      const FeatureSlot *slot = &s_seconds_state->slots[i];
      if (!slot->active || !slot->needs_second_refresh) continue;
      if (slot->shake_only && !input_shake_features_active()) continue;
      return true;
    }
    return false;
  }
  // No slot cache yet: fall back to "any seconds primitive configured".
  static const PrimitiveId ids[] = { PRIM_TIME_HMS, PRIM_SECOND, PRIM_SECOND_PAD, PRIM_SECOND_TENS, PRIM_SECOND_ONES };
  for (size_t i = 0; i < sizeof(ids) / sizeof(ids[0]); i++)
    if (feature_controller_primitive_in_use(data, ids[i])) return true;
  return false;
}

bool feature_controller_primitive_in_use(const WatchData *data, PrimitiveId primitive) {
  if (!data || primitive == PRIM_ID_NONE) return false;
#ifndef PBL_ROUND
  for (int slot = 0; slot < 4; slot++)
    for (int i = 0; i < 10 && data->corner_primitive_ids[slot][i] != PRIM_ID_NONE; i++)
      if (data->corner_primitive_ids[slot][i] == primitive) return true;
#endif
  for (int slot = 0; slot < 8; slot++)
    for (int i = 0; i < 10 && data->edge_line_primitive_ids[slot][i] != PRIM_ID_NONE; i++)
      if (data->edge_line_primitive_ids[slot][i] == primitive) return true;
  return false;
}

void feature_controller_refresh_primitive(FeaturesState *state, PrimitiveId primitive) {
  if (!state || !state->data || primitive == PRIM_ID_NONE) return;
  time_t now = time(NULL);
  // localtime() returns one shared buffer that later localtime() calls (weather update time, events, ISS...) overwrite,
  // so take a copy: otherwise a later slot can read the seconds of some other time (often 0).
  struct tm now_tm = *localtime(&now);
  struct tm *t = &now_tm;
  GColor bg, main_color, accent_color;
  watch_ui_get_active_color_scheme(state->data, now, &bg, &main_color, &accent_color);
  GFont font = font_lookup_resolve(&s_corner_font_slot, state->data->corner_font);
  int16_t font_h = font_lookup_height(state->data->corner_font);
  for (int i = 0; i < FEATURES_MAX_SLOTS; i++) {
    FeatureSlot *slot = &state->slots[i];
    if (!slot->active) continue;
    bool found = false;
    for (int j = 0; j < slot->primitives.count; j++)
      if (slot->primitives.items[j].id == primitive) { found = true; break; }
    if (found) feature_controller_recompute_slot_value(slot, i, state->data, main_color, accent_color, bg, font, font_h, now, t);
  }
}

void feature_controller_refresh_second_slots(FeaturesState *state) {
  feature_controller_recompute_second_slots(state);
}

GFont feature_controller_font(uint8_t font_id) {
  feature_controller_ensure_corner_custom_font(font_id);
  return font_lookup_resolve(&s_corner_font_slot, font_id);
}

