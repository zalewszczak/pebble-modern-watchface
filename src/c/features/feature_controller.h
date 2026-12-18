#pragma once

#include <pebble.h>
#include "../data/watch_data.h"
#include "./feature_slot.h"
#include "./primitives/primitive_ids.h"

// Refresh orchestration for the feature-slot cache. This module coordinates
void feature_controller_set_data(FeaturesState *state, WatchData *data);
void feature_controller_refresh_values(FeaturesState *state);
void feature_controller_refresh_second_slots(FeaturesState *state);
void feature_controller_refresh_primitive(FeaturesState *state, PrimitiveId primitive);
bool feature_controller_primitive_in_use(const WatchData *data, PrimitiveId primitive);
// True when a visible slot needs per-second values. A slot that is only shown on shake counts only while the shake
// window is open, so it does not keep the watch redrawing every second the rest of the time.
bool feature_controller_seconds_needed(const WatchData *data);
void feature_controller_forget_state(FeaturesState *state);

void feature_controller_ensure_corner_custom_font(uint8_t font_id);
void feature_controller_unload_fonts(void);
GFont feature_controller_font(uint8_t font_id);
