// GENERATED FILE -- do not hand-edit.
// Produced by scripts/generate-weather-backgrounds.js from resources/square/weatherbg/<style>/.
#pragma once

#include <pebble.h>
#include "../rendering/dial/bg_picture.h"

#define WEATHERBG_STYLE_COUNT 1

// Resource id of the weather background for style (1-based), detailed weather
// class wx (0-9) and time of day, or 0 when that exact image does not exist.
// On a round watch only images that exist in resources/round/weatherbg/ are available, on a black
// and white one (flint, diorite) only those in resources/legacy/weatherbg/.
static inline BgPicture weatherbg_picture_exact(uint8_t style, uint8_t wx, bool night) {
#ifdef PBL_ROUND
  switch (style) {
    case 1:
      switch (wx * 2 + (night ? 1 : 0)) {
        case 0: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_CLEAR_SKY_DAY_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_CLEAR_SKY_DAY_P1);
        case 1: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_CLEAR_SKY_NIGHT_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_CLEAR_SKY_NIGHT_P1);
        case 2: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_PARTLY_CLOUDY_DAY_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_PARTLY_CLOUDY_DAY_P1);
        case 3: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_PARTLY_CLOUDY_NIGHT_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_PARTLY_CLOUDY_NIGHT_P1);
        case 4: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_OVERCAST_DAY_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_OVERCAST_DAY_P1);
        case 5: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_OVERCAST_NIGHT_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_OVERCAST_NIGHT_P1);
        case 6: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_FOG_DAY_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_FOG_DAY_P1);
        case 7: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_FOG_NIGHT_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_FOG_NIGHT_P1);
        case 8: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_DRIZZLE_DAY_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_DRIZZLE_DAY_P1);
        case 9: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_DRIZZLE_NIGHT_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_DRIZZLE_NIGHT_P1);
        case 10: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_RAIN_DAY_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_RAIN_DAY_P1);
        case 11: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_RAIN_NIGHT_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_RAIN_NIGHT_P1);
        case 12: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_HEAVY_RAIN_DAY_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_HEAVY_RAIN_DAY_P1);
        case 13: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_HEAVY_RAIN_NIGHT_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_HEAVY_RAIN_NIGHT_P1);
        case 14: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_SNOW_DAY_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_SNOW_DAY_P1);
        case 15: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_SNOW_NIGHT_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_SNOW_NIGHT_P1);
        case 16: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_THUNDERSTORM_DAY_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_THUNDERSTORM_DAY_P1);
        case 17: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_THUNDERSTORM_NIGHT_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_THUNDERSTORM_NIGHT_P1);
        case 18: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_SLEET_DAY_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_SLEET_DAY_P1);
        case 19: return BG_PIC2(RESOURCE_ID_WEATHERBG_MANHATTAN_SLEET_NIGHT_P0, RESOURCE_ID_WEATHERBG_MANHATTAN_SLEET_NIGHT_P1);
        default: return BG_PIC_NONE;
      }
    default: return BG_PIC_NONE;
  }
#elif defined(PBL_BW)
  // No weather backgrounds on the 1-bit watches.
  (void)style; (void)wx; (void)night;
  return BG_PIC_NONE;
#else
  switch (style) {
    case 1:
      switch (wx * 2 + (night ? 1 : 0)) {
        case 0: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_CLEAR_SKY_DAY);
        case 1: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_CLEAR_SKY_NIGHT);
        case 2: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_PARTLY_CLOUDY_DAY);
        case 3: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_PARTLY_CLOUDY_NIGHT);
        case 4: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_OVERCAST_DAY);
        case 5: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_OVERCAST_NIGHT);
        case 6: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_FOG_DAY);
        case 7: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_FOG_NIGHT);
        case 8: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_DRIZZLE_DAY);
        case 9: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_DRIZZLE_NIGHT);
        case 10: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_RAIN_DAY);
        case 11: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_RAIN_NIGHT);
        case 12: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_HEAVY_RAIN_DAY);
        case 13: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_HEAVY_RAIN_NIGHT);
        case 14: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_SNOW_DAY);
        case 15: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_SNOW_NIGHT);
        case 16: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_THUNDERSTORM_DAY);
        case 17: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_THUNDERSTORM_NIGHT);
        case 18: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_SLEET_DAY);
        case 19: return BG_PIC1(RESOURCE_ID_WEATHERBG_MANHATTAN_SLEET_NIGHT);
        default: return BG_PIC_NONE;
      }
    default: return BG_PIC_NONE;
  }
#endif
}

// Same, falling back to the other time of day and then to clear sky.
static inline BgPicture weatherbg_picture(uint8_t style, uint8_t wx, bool night) {
  if (wx > 9) wx = 0;
  BgPicture p = weatherbg_picture_exact(style, wx, night);
  if (!p.id[0]) p = weatherbg_picture_exact(style, wx, !night);
  if (!p.id[0]) p = weatherbg_picture_exact(style, 0, night);
  if (!p.id[0]) p = weatherbg_picture_exact(style, 0, !night);
  return p;
}
