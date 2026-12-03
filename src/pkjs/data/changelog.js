// changelog.js -- release notes shown by the "NEW!" button in the settings page.
//
// Newest version FIRST. When you bump "version" in package.json, add a new entry on top here (keep its version
// identical to package.json -- tests/pkjs/changelog.test.js checks that) and add short bullets while you work.
// Keep every bullet to a few words. The version at index 0 is what the NEW! button pulses for.
module.exports = [
  { version: '4.0.9', items: [
    'Color scheme picker with live watch previews',
    'Rain outlook shortened (3H, 2D)',
    'Settings top buttons scroll sideways',
    'Full color icons: outline contrasts with the art',
    'Forecast hour glyphs follow the text color',
    'MORE example styles from GitHub',
    'Hands style popup with live preview',
    'Long complication text can scroll on shake',
    'Round: indices follow the shrunk dial on notifications',
    'Permissions explain why they are needed',
    'Fresh install no longer fills side and corner slots',
    'More indices are downloaded: smaller install',
    'Weather and forecasts only from plugins',
    'Calendar and music text scrolls on shake',
    'Second hand editable while disabled',
    'Rain outlook counts snow, sleet',
    'Baroque Beach moved out',
    'Round: Modern, Bell, Modern Bold built in',
    'Bottom notification also shrinks hands and border',
    'Animate "show on shake" complications',
    'On shake animation: multiple choice',
    'Background and Border style popups',
    'Indices style opens its popup directly',
    'Preview respects indices margins',
    'Color picker: watch colors first, night/day backdrop',
    'Battery breakdown rows jump to the setting',
    'COLOR scheme shows a gradient legend',
    'COLOR legends for all value-colored complications',
    'Battery rows open the right tab and section',
    'Missing extras plugin: ERR plus a warning',
    'Image cycling only on the IMAGE tab',
    'Plugin picture shown in the popup preview',
    'Hands style button shows its hands',
    'Simple / realistic preview switch in popups',
    'Chimes bell only on watches with a speaker',
    'Watch-screen colors toggle in scheme picker',
    'Indices scale down with bottom notification',
    'Rain and Precipitation outlook split',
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
