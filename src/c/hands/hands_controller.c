#include <pebble.h>
#include "./hands_controller.h"
#include "./hand_layer.h"
#include "../input/input.h"
#include "../power/battery_saver.h"
#include "../data/watch_ui.h"
#include "../features/feature_controller.h"
#include "../timing/hourly_vibration.h"
#include "../rendering/render_math.h"

static WatchData *s_data = NULL;
static Layer *s_hands_layer = NULL;
static HandsControllerInvalidateHandler s_invalidate_handler = NULL;
static void *s_invalidate_context = NULL;

#define STARTUP_CLOCK_ANIM_MS 1400
#define STARTUP_ANIM_FRAME_MS 40  // 25 fps.
#define STARTUP_ANIM_PHASE_A_MS ((STARTUP_CLOCK_ANIM_MS * 3) / 10)  // Grow from center before rotating to the target.

static AppTimer *s_startup_anim_timer = NULL;
static bool s_startup_clock_anim_active = false;
static bool s_startup_clock_anim_played = false; // Prevent replay after settings/data updates.

static uint16_t s_startup_anim_elapsed_ms = 0;
static uint32_t s_startup_anim_start_ms = 0;

static uint32_t startup_now_ms(void) {
  time_t sec; uint16_t ms;
  time_ms(&sec, &ms);
  return (uint32_t)sec * 1000u + ms;
}

// Animation progress uses integer 0..1000 values. Easing is a lookup table (render_math.c).
#define ease_out_cubic_1000 render_math_ease_out_1000

// Ease out with a decaying oscillation for the analog-hand settle. 32-bit maths only.
static int32_t ease_out_wiggle_1000(int32_t t) {
  int32_t base = ease_out_cubic_1000(t);
  int32_t inv = 1000 - t;
  int32_t decay = (inv * inv) / 1000;                                   // 0..1000
  int32_t wiggle_angle = (t * (TRIG_MAX_ANGLE / 8) * 5 / 125);          // t * TRIG_MAX_ANGLE * 5 / 1000
  int32_t wiggle = (sin_lookup(wiggle_angle) * decay) / TRIG_MAX_RATIO / 12;
  return base + wiggle;
}

// Phase A grows from -60° to 12 o'clock; phase B takes the shortest path to the target.
static void compute_startup_hand_anim(int32_t target_angle, uint16_t elapsed_ms,
                                       int32_t *out_angle, uint16_t *out_length_scale_1000) {
  if (elapsed_ms <= STARTUP_ANIM_PHASE_A_MS) {
    int32_t p = ((int32_t)elapsed_ms * 1000) / STARTUP_ANIM_PHASE_A_MS;
    if (p > 1000) p = 1000;
    int32_t eased = ease_out_cubic_1000(p);
    *out_length_scale_1000 = (uint16_t)eased;
    int32_t start_angle = -(TRIG_MAX_ANGLE / 6);
    int32_t angle = start_angle + ((-start_angle) * eased) / 1000;
    if (angle < 0) angle += TRIG_MAX_ANGLE;
    *out_angle = angle;
  } else {
    *out_length_scale_1000 = 1000;
    uint16_t phase_b_elapsed = elapsed_ms - STARTUP_ANIM_PHASE_A_MS;
    uint16_t phase_b_total = STARTUP_CLOCK_ANIM_MS - STARTUP_ANIM_PHASE_A_MS;
    int32_t p = ((int32_t)phase_b_elapsed * 1000) / phase_b_total;
    if (p > 1000) p = 1000;
    int32_t eased = ease_out_wiggle_1000(p);

    int32_t delta = target_angle;
    if (delta > TRIG_MAX_ANGLE / 2) delta -= TRIG_MAX_ANGLE;
    int32_t angle = (delta * eased) / 1000;
    if (angle < 0) angle += TRIG_MAX_ANGLE;
    *out_angle = angle;
  }
}

static void hands_controller_update_proc(Layer *layer, GContext *ctx) {

  GRect bounds = layer_get_unobstructed_bounds(layer);
  GPoint center = GPoint(bounds.origin.x + bounds.size.w / 2, bounds.origin.y + bounds.size.h / 2);
  // Round: while a bottom notification shrinks the dial, the hands shrink with it (like the background picture).
  int32_t shrink_1000 = 1000;
#ifdef PBL_ROUND
  {
    const GRect full = layer_get_bounds(layer);
    const int16_t full_min = full.size.w < full.size.h ? full.size.w : full.size.h;
    const int16_t now_min = bounds.size.w < bounds.size.h ? bounds.size.w : bounds.size.h;
    if (full_min > 0 && now_min < full_min) shrink_1000 = (int32_t)now_min * 1000 / full_min;
  }
#endif

  time_t now = time(NULL);
  // localtime() returns one shared buffer that later localtime() calls (weather update time, events, ISS...) overwrite,
  // so take a copy: otherwise a later slot can read the seconds of some other time (often 0).
  struct tm now_tm = *localtime(&now);
  struct tm *t = &now_tm;

  GColor bg, main_color, accent_color;
  watch_ui_get_active_color_scheme(s_data, now, &bg, &main_color, &accent_color);

  feature_controller_ensure_corner_custom_font(s_data->corner_font);

  // Without a visible second hand the hour and minute hands sit on whole minutes: the angle does not depend on the
  // seconds, so any redraw within the same minute (a message, a battery change, a seconds-based complication)
  // draws exactly the same picture. With the second hand shown they keep their second-precise angles.
  // In battery saver sleep the second hand is not drawn at all: it would not move anyway (no second ticks) and
  // it could cover the complications, so the hands then behave as if "show seconds" were off.
  const bool awake = battery_saver_phase() == BATTERY_SAVER_AWAKE;
  const bool smooth_shake = awake && input_shake_animation_active() && (s_data->shake_anim_mode & 1);
  // With the second hand switched off, the smooth-seconds shake effect shows it for the length of the animation only.
  // show_seconds: 0 off, 1 only while the shake window is open (one tick a second), 2 always.
  const bool second_on = awake && (s_data->show_seconds == 2 || (s_data->show_seconds == 1 && input_shake_features_active()));
  const bool show_second_hand = second_on || smooth_shake;
  const int hands_sec = (awake && s_data->show_seconds == 2) ? t->tm_sec : 0;

  int32_t hour_angle = (int32_t)(((uint32_t)((t->tm_hour % 12) * 3600 + t->tm_min * 60 + hands_sec) * TRIG_MAX_ANGLE) / (12 * 3600));

  int32_t min_angle = ((t->tm_min * 60 + hands_sec) * TRIG_MAX_ANGLE) / (60 * 60);

  int32_t sec_angle;
  // Shake modes that request smooth seconds use the sub-second timestamp.

  if (smooth_shake) {

    time_t smooth_now;
    uint16_t smooth_ms;
    time_ms(&smooth_now, &smooth_ms);
    struct tm *smooth_t = localtime(&smooth_now);
    sec_angle = (int32_t)((((uint32_t)smooth_t->tm_sec * 1000 + smooth_ms) * TRIG_MAX_ANGLE) / 60000);
  } else {
    sec_angle = (t->tm_sec * TRIG_MAX_ANGLE) / 60;
  }

  uint16_t hour_length_scale_1000 = 1000, min_length_scale_1000 = 1000, sec_length_scale_1000 = 1000;
  if (s_startup_clock_anim_active) {
    int32_t target_hour_angle = hour_angle, target_min_angle = min_angle, target_sec_angle = sec_angle;

    compute_startup_hand_anim(target_hour_angle, s_startup_anim_elapsed_ms, &hour_angle, &hour_length_scale_1000);
    compute_startup_hand_anim(target_min_angle, s_startup_anim_elapsed_ms, &min_angle, &min_length_scale_1000);
    compute_startup_hand_anim(target_sec_angle, s_startup_anim_elapsed_ms, &sec_angle, &sec_length_scale_1000);
  }

  hour_length_scale_1000 = (uint16_t)(hour_length_scale_1000 * shrink_1000 / 1000);
  min_length_scale_1000 = (uint16_t)(min_length_scale_1000 * shrink_1000 / 1000);
  sec_length_scale_1000 = (uint16_t)(sec_length_scale_1000 * shrink_1000 / 1000);

  HandConfig hour_cfg = s_data->hand_hour;
  HandConfig min_cfg = s_data->hand_minute;
  HandConfig sec_cfg = s_data->hand_second;

  // "Semi-transparent hands on shake": all hands are drawn translucent while
  // the shake animation runs (input.c keeps it running for the shake duration).
  if (s_data->shake_hands_translucent && input_shake_animation_active()) {
    hour_cfg.translucent = true;
    min_cfg.translucent = true;
    sec_cfg.translucent = true;
  }

  // Hourly-vibration flash: for the flash's whole duration, one of
  // the hour/minute hands (see hourly_vibration.h's own comment on
  // which) swaps main/background color for one second out of every
  // two -- an inverted-colors blink rather than a font change, since
  // hands don't have one.
  bool flash_inverted = hourly_vibration_flash_is_inverted();
  bool flash_hour = flash_inverted && hourly_vibration_flash_targets_hour_hand();
  bool flash_min = flash_inverted && !hourly_vibration_flash_targets_hour_hand();
  GColor hour_main = flash_hour ? bg : main_color, hour_bg = flash_hour ? main_color : bg;
  GColor min_main = flash_min ? bg : main_color, min_bg = flash_min ? main_color : bg;


  hand_layer_draw(ctx, center, hour_angle, &hour_cfg, hour_main, accent_color, hour_bg, s_data->shadow_translucent, s_data->shadow_angle_deg, hour_length_scale_1000);
  hand_layer_draw(ctx, center, min_angle, &min_cfg, min_main, accent_color, min_bg, s_data->shadow_translucent, s_data->shadow_angle_deg, min_length_scale_1000);
  if (show_second_hand) {
    hand_layer_draw(ctx, center, sec_angle, &sec_cfg, main_color, accent_color, bg, s_data->shadow_translucent, s_data->shadow_angle_deg, sec_length_scale_1000);
  }

  hand_layer_draw_center_circle_outlined(ctx, center, (uint8_t)(s_data->center_circle_radius * shrink_1000 / 1000), s_data->center_circle_color,
                                         (uint8_t)(s_data->center_circle_outline > 3 ? s_data->center_circle_outline - 3 : s_data->center_circle_outline),
                                         s_data->center_circle_outline > 3 ? 2 : 1,
                                         main_color, accent_color, bg);
}

static void startup_anim_timer_callback(void *data) {
  // Wall clock, not nominal frame length: frames are slower than STARTUP_ANIM_FRAME_MS.
  uint32_t elapsed = startup_now_ms() - s_startup_anim_start_ms;
  s_startup_anim_elapsed_ms = elapsed > STARTUP_CLOCK_ANIM_MS ? STARTUP_CLOCK_ANIM_MS : (uint16_t)elapsed;
  if (s_startup_anim_elapsed_ms >= STARTUP_CLOCK_ANIM_MS) {
    s_startup_clock_anim_active = false;
    s_startup_anim_timer = NULL;
  } else {
    s_startup_anim_timer = app_timer_register(STARTUP_ANIM_FRAME_MS, startup_anim_timer_callback, NULL);
  }
  if (s_invalidate_handler) s_invalidate_handler(s_invalidate_context);
  else if (s_hands_layer) layer_mark_dirty(s_hands_layer);
}

void hands_controller_init(WatchData *data, HandsControllerInvalidateHandler handler, void *context) {
  s_data = data;
  s_invalidate_handler = handler;
  s_invalidate_context = context;
}

void hands_controller_deinit(void) {
  if (s_startup_anim_timer) {
    app_timer_cancel(s_startup_anim_timer);
    s_startup_anim_timer = NULL;
  }
  s_data = NULL;
  s_invalidate_handler = NULL;
  s_invalidate_context = NULL;
}

Layer *hands_controller_create_layer(GRect frame) {
  s_hands_layer = layer_create(frame);
  if (!s_hands_layer) return NULL;
  layer_set_update_proc(s_hands_layer, hands_controller_update_proc);
  return s_hands_layer;
}

void hands_controller_destroy_layer(Layer *layer) {
  if (layer) layer_destroy(layer);
  if (layer == s_hands_layer) s_hands_layer = NULL;
}

void hands_controller_start_startup_animation(void) {
  if (s_startup_clock_anim_played || !s_data || !(s_data->startup_clock_anim_mode & 1)) return;
  s_startup_clock_anim_played = true;
  s_startup_clock_anim_active = true;
  s_startup_anim_elapsed_ms = 0;
  s_startup_anim_start_ms = startup_now_ms();
  s_startup_anim_timer = app_timer_register(STARTUP_ANIM_FRAME_MS, startup_anim_timer_callback, NULL);
}
