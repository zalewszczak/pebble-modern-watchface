#!/usr/bin/env node
'use strict';
// Showcase recorder: plays the animations of one example style in the emulator and makes an animated GIF out of
// the screenshots (for the App Store page). It changes nothing in the watch app: the clock animation speed setting
// (CONFIG_CLOCK_ANIM_SPEED, up to 8 s per animation) already stretches every animation, so a screenshot every
// ~0.5-1 s catches several frames of it; the GIF then plays those frames at the real speed.
//
//   node tests/emulator/showcase.js --style 3                    one example style (number as in the app), emery + gabbro
//   node tests/emulator/showcase.js --style 3 --platform gabbro
//   node tests/emulator/showcase.js --style 3 --shake            also the on-shake step (shake animation / shake complications)
//   node tests/emulator/showcase.js --style 3 --tour 1,5,7       afterwards switch through these example styles (complications,
//                                                                fonts and colours change; each switch is a "new look" frame burst)
//   --anim N         clock animation style number (the page dropdown order: 0 Off, 1 Random, 2.. styles); default: what the style uses
//   --slow N         slow motion factor 1..4 (default 4 = speed setting 16); the GIF plays the frames back N times faster
//   --frames N       screenshots per animation burst (default 10)
//   --hold MS        how long still pictures stay in the GIF (default 1500)
//   --shake-slots A,B  make these slots on-shake complications (CONFIG_<A>_SHAKE=1, e.g. BOTTOM_MIDDLE_LINE2); they appear in the shake step
//   --set KEY=VALUE  any raw CONFIG_* override (repeatable)
//   --scale F        scale the GIF (default 1)
//   --no-build  --dry-run  -v
// Output: tests/emulator/out/showcase/<platform>/style-<n>/frame-NNN.png and showcase-style-<n>-<platform>.gif
// Storyboard: 1 startup animation, 2 time change (minute) animation, 3 shake (--shake), 4 tour of other styles (--tour).
// Needs the pebble CLI + emulator (not available in the cloud sandbox where this was written: it has been
// checked with --dry-run and the GIF step with synthetic frames only) and Python 3 with Pillow for the GIF.
var fs = require('fs');
var path = require('path');
var cp = require('child_process');
var Pebble = require('./lib/pebble');
var messages = require('./lib/messages');
var scenarioLib = require('./lib/scenario');
var cli = require('./cli.json');

var HERE = __dirname;
var PROJECT = path.resolve(HERE, '..', '..');
var OUT = path.join(HERE, 'out', 'showcase');

function parse(argv) {
  var o = { platforms: [], style: 1, tour: [], shake: false, shakeSlots: [], anim: null, slow: 4, frames: 10, hold: 1500, sets: [], scale: 1, build: true, dry: false, verbose: false };
  for (var i = 0; i < argv.length; i++) {
    var a = argv[i];
    if (a === '--platform') o.platforms.push(argv[++i]);
    else if (a === '--style') o.style = +argv[++i];
    else if (a === '--tour') o.tour = String(argv[++i]).split(',').map(Number).filter(Boolean);
    else if (a === '--shake') o.shake = true;
    else if (a === '--shake-slots') { o.shakeSlots = String(argv[++i]).split(','); o.shake = true; }
    else if (a === '--anim') o.anim = String(argv[++i]);
    else if (a === '--slow') o.slow = Math.max(1, Math.min(4, +argv[++i] || 4));
    else if (a === '--frames') o.frames = Math.max(2, +argv[++i] || 10);
    else if (a === '--hold') o.hold = +argv[++i] || 1500;
    else if (a === '--set') o.sets.push(argv[++i]);
    else if (a === '--scale') o.scale = +argv[++i] || 1;
    else if (a === '--no-build') o.build = false;
    else if (a === '--dry-run') o.dry = true;
    else if (a === '-v') o.verbose = true;
    else if (a === '-h' || a === '--help') o.help = true;
    else throw new Error('unknown argument ' + a);
  }
  return o;
}

function capture(effPath) {
  var env = Object.assign({}, process.env);
  if (cli.clockTimezone === 'utc') env.TZ = 'UTC';
  var r = cp.spawnSync(process.execPath, [path.join(HERE, 'lib', 'capture.js'), effPath], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: env, timeout: 60000, killSignal: 'SIGKILL' });
  if (r.status !== 0) throw new Error('message capture failed:\n' + (r.stderr || r.stdout));
  return JSON.parse(r.stdout);
}

function main() {
  var args = parse(process.argv.slice(2));
  if (args.help) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 24).map(function (l) { return l.replace(/^\/\/ ?/, ''); }).join('\n')); return 0; }
  var pb = new Pebble({ dryRun: args.dry, cwd: PROJECT, verbose: args.verbose || args.dry });
  var defaults = JSON.parse(fs.readFileSync(path.join(HERE, 'scenarios', '_defaults.json'), 'utf8'));
  var uuid = JSON.parse(fs.readFileSync(path.join(PROJECT, 'package.json'), 'utf8')).pebble.uuid;
  var keys = messages.loadKeyIds(PROJECT);
  var platforms = args.platforms.length ? args.platforms : cli.platformsDefault;
  var speed = String(4 * args.slow);   // clock animation speed in half seconds: 4 = 2 s (normal), 16 = 8 s
  if (args.build) pb.run(cli.commands.build, { timeoutMs: 600000 });

  platforms.forEach(function (platform) {
    var dir = path.join(OUT, platform, 'style-' + args.style);
    fs.mkdirSync(dir, { recursive: true });
    var genDir = path.join(OUT, 'generated', platform);
    fs.mkdirSync(genDir, { recursive: true });
    var frames = [], n = 0;
    var v = { platform: platform };
    var sentSig = {};

    function scenarioFor(style, name) {
      var settings = {
        CONFIG_STARTUP_CLOCK_ANIM_MODE: '4', CONFIG_CLOCK_ANIM_SPEED: speed, CONFIG_CLOCK_ANIM_WHEN: '1'
      };
      if (args.anim !== null) settings.CONFIG_CLOCK_ANIM_STYLES = args.anim;
      if (args.shake) settings.CONFIG_SHAKE_ANIM_MODE = '2';
      args.shakeSlots.forEach(function (k) { settings['CONFIG_' + k + '_SHAKE'] = '1'; });
      args.sets.forEach(function (kv) { var i = kv.indexOf('='); settings[kv.slice(0, i)] = kv.slice(i + 1); });
      var sc = { name: name, group: 'showcase', exampleStyle: style, settings: settings };
      var rs = scenarioLib.resolve(sc, defaults, platform, cli);
      // the defaults switch the animations off for stable screenshots: the showcase wants them on
      rs.eff.settingsBase = Object.assign({}, rs.eff.settingsBase, { CONFIG_STARTUP_CLOCK_ANIM_MODE: '4', CONFIG_SHAKE_ANIM_MODE: args.shake ? '2' : '0' });
      return { rs: rs, sc: sc };
    }
    function send(s) {
      var effPath = path.join(genDir, s.sc.name + '.json');
      fs.writeFileSync(effPath, JSON.stringify(s.rs.eff, null, 1));
      var cap = args.dry ? { messages: [] } : capture(effPath);
      cap.messages.forEach(function (m) { pb.run(messages.messageArgs(m, keys.ids, cli, platform, uuid)); pb.sleep(cli.timing.betweenMessagesMs); });
      pb.sleep(s.rs.settleMs);
    }
    function shoot() {
      var f = path.join(dir, 'frame-' + ('00' + (n++)).slice(-3) + '.png');
      pb.run(messages.expandAll(cli.commands.screenshot, Object.assign({ file: f }, v)));
      return { file: f, t: Date.now() };
    }
    // a burst of screenshots as fast as the CLI allows; the GIF delay is the real time between them divided by the slow factor
    function burst(label) {
      var shots = [];
      for (var i = 0; i < args.frames; i++) shots.push(shoot());
      for (var j = 0; j < shots.length; j++) {
        var dt = j + 1 < shots.length ? shots[j + 1].t - shots[j].t : 200 * args.slow;
        frames.push({ file: shots[j].file, ms: Math.round(dt / args.slow), label: label });
      }
    }
    function still(label) { var s = shoot(); frames.push({ file: s.file, ms: args.hold, label: label }); }
    function setTime(unix) { pb.run(messages.expandAll(cli.commands.setTime, Object.assign({ unix: unix, time: '' }, v))); }

    console.log('== ' + platform + ': example style ' + args.style);
    pb.run(cli.commands.kill, { allowFail: true });
    pb.run(cli.commands.wipe, { allowFail: true });
    pb.run(messages.expandAll(cli.commands.install, v));
    pb.sleep(cli.timing.afterInstallMs);
    pb.run(messages.expandAll(cli.commands.timeFormat, Object.assign({ format: defaults.clock.format }, v)));
    pb.run(messages.expandAll(cli.commands.battery, Object.assign({ percent: defaults.battery.percent }, v)));

    var first = scenarioFor(args.style, 'showcase-' + args.style);
    send(first);
    var t0 = first.rs.clock.unix;
    // 1. startup animation: the app starts again with the settings in place (install keeps them) -> launch animation
    pb.run(messages.expandAll(cli.commands.install, v));
    pb.sleep(1000);
    burst('startup');
    pb.sleep(1500 * args.slow);
    // 2. time change animation
    setTime(t0 - 60); pb.sleep(1500 * args.slow);
    still('hold');
    setTime(t0);
    burst('minute change');
    pb.sleep(1500 * args.slow);
    still('hold');
    // 3. shake
    if (args.shake) {
      pb.run(messages.expandAll(cli.commands.tap, v));
      burst('shake');
      pb.sleep(2000 * args.slow);
      still('hold');
    }
    // 4. other looks: complications, fonts and colours change with the example style
    args.tour.forEach(function (st, i) {
      var s = scenarioFor(st, 'showcase-' + st);
      send(s);
      setTime(t0 + 60 * (i + 1));
      burst('style ' + st);
      pb.sleep(1500 * args.slow);
      still('style ' + st);
    });

    var listPath = path.join(dir, 'frames.json');
    fs.writeFileSync(listPath, JSON.stringify(frames, null, 1));
    var gif = path.join(OUT, 'showcase-style-' + args.style + '-' + platform + '.gif');
    if (args.dry) { console.log('  dry run: would write ' + gif + ' from ' + frames.length + ' frames'); return; }
    var r = cp.spawnSync('python3', [path.join(HERE, 'lib', 'make_gif.py'), listPath, gif, String(args.scale)], { encoding: 'utf8' });
    console.log(r.status === 0 ? '  ' + r.stdout.trim() : '  GIF step failed: ' + (r.stderr || r.stdout) + '\n  The screenshots are in ' + dir + ' (frames.json lists the delays); ffmpeg/ImageMagick can build the GIF as well.');
  });
  return 0;
}

try { process.exit(main()); } catch (e) { console.error(e.message); process.exit(1); }
