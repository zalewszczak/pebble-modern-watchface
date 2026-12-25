// changelog.js -- release notes shown by the "NEW!" button in the settings page.
//
// Newest version FIRST. When you bump "version" in package.json, add a new entry on top here (keep its version
// identical to package.json -- tests/pkjs/changelog.test.js checks that) and add short bullets while you work.
// Keep every bullet to a few words. The version at index 0 is what the NEW! button pulses for.
module.exports = [
  { version: '4.0.12', items: [
    'Groundwork for Pebble Time (basalt)',
    'Platform code split into compact / 1-bit / colour',
  ] },
  { version: '4.0.11', items: [
    'Sunrise/sunset: horizon fix, plugin sun times',
    'Pressure trend from weather plugin',
    'New long complications: health, weather, status',
    'Phone app starts faster and uses less memory',
    'Watch gets only changed data, fewer messages',
    'Watch saves only changed settings to storage',
    'Smaller app, more free memory',
    'Removed debug logging',
    'Weather: no lone unit after high/low',
  ] },
  { version: '4.0.10', items: [
    'Outlines for icons and text improevements',
    'Animate only "show on shake" complications',
    'Air quality, KP and ISS complicaitons fixed',
    'Better plugin support for example styles',
    'Legacy watches: downloadable indices removed to save RAM',
    'Improving complications data fetching on watch',
    'Battery tips would sometimes jump to wrong setting - fixed',
  ] },
  { version: '4.0.9', items: [
    'Color scheme picker with live watch previews',
    'Rain outlook shortened (3H, 2D)',
    'Full color icons: outline contrasts with the art',
    'Forecast hour glyphs follow the text color',
    'Settings page UI/UX improvements',
    'Long complication text can scroll on shake',
    'Round: improved shrunk dial on notifications',
    'Default complicaitons no longer fills side and corner slots',
    'Weather and forecasts now come from plugins',
    'Calendar and music text scrolls on shake',
    'Baroque Beach weather background removed',
    'Animate "show on shake" complications',
    'Battery breakdown rows jump to the setting',
    'Android plugin bugfixes and improvements',
    'Fewer permissions, each explained'
  ] },
  { version: '4.0.8', items: [
    'Battery usage estimate',
    'Smarter data update triggers',
    'Separate settings per platform',
    'Calendar complications',
    'Calories burned complication',
    'Rain outlook complication',
    'Chime icon complication',
    'Multi-line plugin text complication',
    'Hourly chimes with volume and preview',
    'Chime when Bluetooth is lost',
    'Complications startup animation',
    'Seconds indices animation',
    'Downloadable indices from GitHub',
    'Custom complication builder improvements',
    'Legacy watches: tweaked hands and complications'
  ] },
  { version: '4.0.7', items: [
    'Moved complication text preparation to phone',
    'Optimized combined complications',
    'Improved round indices',
    'Refreshed previews'
  ] },
  { version: '4.0.6', items: [
    'Plugin image preview in settings',
    'Image cycling on B&W watches',
    'Round: lower memory use, fixed image loading',
    'Round: complication spacing fixes',
    'Per-platform example styles',
    'Border ring tweaks',
    'Numerals no longer animate',
    'My Styles JSON export fix',
    'Pebble logo drawing fix'
  ] },
  { version: '4.0.5', items: [
    'Calendar border ring',
    'Phone battery complication',
    'Music complications (Android)',
    '"Features" renamed to "complications"',
    'Fisheye lens effect for round',
    'Per-platform indices and offsets',
    'Auto colors from plugin image',
    'Plugin image progress bar',
    'Optional plugin image caching',
    'Odd-state option for status icons',
    'Permission warnings',
    'Black & white screen tweaks',
    'Settings page tweaks'
  ] },
  { version: '4.0.4', items: [
    'Fixed permissions',
    'Fixed opening external links'
  ] },
  { version: '4.0.3', items: [
    'Restored live preview',
    'Fixed donate button'
  ] },
  { version: '4.0.2', items: [
    'Black & white artwork tweaks'
  ] },
  { version: '4.0.1', items: [
    'Black & white watches support'
  ] },
  { version: '4.0.0', items: [
    'Round watch support (beta)',
    'Pebble plugins support',
    'Plugin images as background',
    'Weather backgrounds',
    'Weather border ring',
    'Custom complication builder',
    'Live settings updates',
    'Example styles',
    'Translucent backgrounds',
    'Semi-transparent hands on shake',
    'Inverted indices mode',
    'Vibrate when Bluetooth is lost',
    'Preferred settings from Pebble app',
    'Whole-degree border temperatures',
    'Font tweaks'
  ] }
];
