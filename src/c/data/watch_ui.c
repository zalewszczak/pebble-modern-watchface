#include <pebble.h>
#include "../platform/platform_class.h"
#include "./watch_ui.h"
#ifndef MODERN_COMPACT
#include "../generated/bg_luma.h"
#include "../generated/weather_backgrounds.h"
#endif

#define TWILIGHT_S 1800

static GColor watch_ui_color_from_packed(uint8_t packed) {
  GColor color;
  color.argb = packed;
  return color;
}

bool watch_ui_is_daylight(const WatchData *d, time_t now) {
  if (!d->valid || d->sun_rise == 0 || d->sun_set == 0) return true;
  // The stored times may be from an earlier day, so compare time-of-day
  // offsets from the (twilight-extended) sunrise rather than absolute times.
  int32_t start = (int32_t)(d->sun_rise - TWILIGHT_S);
  int32_t span = (int32_t)(d->sun_set + TWILIGHT_S) - start;
  span %= SECONDS_PER_DAY;
  if (span <= 0) span += SECONDS_PER_DAY;
  int32_t offset = (int32_t)((now - start) % SECONDS_PER_DAY);
  if (offset < 0) offset += SECONDS_PER_DAY;
  return offset <= span;
}

// Brightness threshold of "Day/night colors from picture brightness" (the phone uses the same one).
#define BG_LUMA_BRIGHT 110

// bg_scheme_override == 3: the picture is built into the watchface (predefined image or weather background),
// so the watch knows its brightness itself (generated/bg_luma.h) and follows the picture that is shown now.
// Returns true when that picture is dark; without a known brightness it falls back to sunrise/sunset.
static bool watch_ui_builtin_picture_is_dark(const WatchData *d, time_t now, bool *known) {
  *known = false;
#ifndef MODERN_COMPACT
  uint8_t luma = 255;
  if (d->custom_bg_mode == 1) luma = bg_preset_luma(d->custom_bg_preset);
  else if (d->custom_bg_mode == 3) luma = weatherbg_luma(d->custom_bg_preset, d->valid ? d->weather_wx_now : 0, !watch_ui_is_daylight(d, now));
  if (luma != 255) { *known = true; return luma < BG_LUMA_BRIGHT; }
#else
  (void)d; (void)now;
#endif
  return false;
}

void watch_ui_get_active_color_scheme(const WatchData *data, time_t now,
                                      GColor *background, GColor *text, GColor *accent) {
  // A plugin picture can force the scheme by its brightness (1 = day colors, 2 = night colors, 3 = by the brightness of a built-in picture);
  // otherwise the night scheme, when enabled, follows sunrise/sunset.
  bool night = data->night_scheme_enabled && !watch_ui_is_daylight(data, now);
  if (data->bg_scheme_override == 3) {
    bool known;
    const bool dark = watch_ui_builtin_picture_is_dark(data, now, &known);
    if (known) night = dark;
  } else if (data->bg_scheme_override) {
    night = data->bg_scheme_override == 2;
  }
  if (night) {
    *background = watch_ui_color_from_packed(data->night_custom_bg);
    *text = watch_ui_color_from_packed(data->night_custom_text);
    *accent = watch_ui_color_from_packed(data->night_custom_accent);
  } else {
    *background = watch_ui_color_from_packed(data->custom_bg);
    *text = watch_ui_color_from_packed(data->custom_text);
    *accent = watch_ui_color_from_packed(data->custom_accent);
  }
}

bool watch_ui_get_next_sun_event(time_t now, time_t sunrise, time_t sunset,
                                 time_t sunrise_tomorrow, time_t *event_time,
                                 bool *is_sunrise) {
  if (sunrise != 0 && now < sunrise) {
    *event_time = sunrise;
    *is_sunrise = true;
    return true;
  }
  if (sunset != 0 && now < sunset) {
    *event_time = sunset;
    *is_sunrise = false;
    return true;
  }
  if (sunrise_tomorrow != 0) {
    *event_time = sunrise_tomorrow;
    *is_sunrise = true;
    return true;
  }
  return false;
}
