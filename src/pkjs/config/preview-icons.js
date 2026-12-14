// Preview "(token)" -> icon file name (resources/images/<style>/<name>.png).
var PREVIEW_ICON_TOKENS = {
  hr: 'heart',
  steps: 'foot',
  hi: '__hi', // high / low temperature arrows: drawn by the settings page itself
  lo: '__lo',
  flame: '__flame', // drawn by the settings page itself (the watch draws it as a vector glyph)
  bt: 'bluetooth',
  quiet: 'quiet_time',
  spkr: 'quiet_time_muted',
  bell: 'bell',
  rain: 'umbrella',
  humid: 'droplet',
  wind: 'wind',
  vis: 'eye',
  cloud: 'cloud',
  refresh: 'refresh',
  sleep: 'bed_clock',
  rest: 'bed_check_clock',
  qual: 'bed_check',
  bed: 'bed_arrow_in',
  wake: 'bed_arrow_out',
  pin: 'gps_pin',
  planets: 'planets',
  saturn: 'saturn_ring',
  iss: 'iss',
  aurora: 'aurora',
  sun: 'sun_time_rise',
  weather: 'weather_partly_cloudy'
};

module.exports = { PREVIEW_ICON_TOKENS: PREVIEW_ICON_TOKENS };
