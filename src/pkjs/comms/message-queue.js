// AppMessage send queue
var messageSchema = require('./message-schema');
var MSG_TYPE = messageSchema.MSG_TYPE;
var MSG_TYPE_SEND_ORDER = messageSchema.MSG_TYPE_SEND_ORDER;
var KEY_TYPE_MAP = messageSchema.KEY_TYPE_MAP;

var s_sendQueue = [];
var s_sendInFlight = false;

var PHONE_STARTUP_SEND_DELAY_MS = 5000;
var s_phoneStartupSendDelayElapsed = false;
setTimeout(function () {
  s_phoneStartupSendDelayElapsed = true;
  pumpSendQueue();
}, PHONE_STARTUP_SEND_DELAY_MS);

// Debug log of the last sent chunks (shown in the settings page). It lives in memory and is written to
// localStorage once per burst (when the queue drains) instead of after every chunk.
var RAW_MESSAGE_LOG_MAX = 10;
var s_rawLog = null;
var s_rawLogDirty = false;
function loadRawLog() {
  if (s_rawLog) return s_rawLog;
  s_rawLog = [];
  try {
    var raw = localStorage.getItem('RAW_MESSAGE_LOG');
    var parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) s_rawLog = parsed;
  } catch (e) {
  }
  return s_rawLog;
}
function recordRawMessage(batchIndex, batchTotal, dict) {
  var entries = loadRawLog();
  entries.push({ t: Date.now(), batchIndex: batchIndex, batchTotal: batchTotal, dict: dict });
  if (entries.length > RAW_MESSAGE_LOG_MAX) entries.splice(0, entries.length - RAW_MESSAGE_LOG_MAX);
  s_rawLogDirty = true;
}
function flushRawLog() {
  if (!s_rawLogDirty) return;
  s_rawLogDirty = false;
  try { localStorage.setItem('RAW_MESSAGE_LOG', JSON.stringify(s_rawLog)); } catch (e) { }
}
function rawLog() { return loadRawLog().slice(); }

// What the watch is known to hold, per key (JSON of the last acknowledged value). A "delta" send only
// transmits keys whose value differs, so a periodic refresh that changes nothing costs no messages.
// It is memory only: a fresh phone-side start (watch app launched) sends everything once.
var s_known = {};
function sig(v) { return JSON.stringify(v); }
function resetKnown() { s_known = {}; }

// Chunks are still split by message type on purpose: the watch inbox buffer (APPMSG_INBOX_SIZE) is sized
// for one type's worth of keys, and bigger messages would force a bigger buffer in the watch heap.
function enqueueFlatDict(flatDict, opts) {
  var delta = !!(opts && opts.delta);
  var buckets = {};
  Object.keys(flatDict).forEach(function (k) {
    if (delta && s_known[k] === sig(flatDict[k])) return;
    var type = KEY_TYPE_MAP[k];
    if (type === undefined) {
      console.log('modern: no MSG_TYPE mapping for key ' + k + ', defaulting to SETTINGS -- update KEY_TYPE_MAP');
      type = MSG_TYPE.SETTINGS;
    }
    if (!buckets[type]) buckets[type] = {};
    buckets[type][k] = flatDict[k];
  });
  var batch = [];
  MSG_TYPE_SEND_ORDER.forEach(function (type) {
    if (buckets[type]) {
      buckets[type]['MESSAGE_TYPE'] = type;
      batch.push(buckets[type]);
    }
  });
  batch.forEach(function (dict, i) {
    s_sendQueue.push({ dict: dict, batchIndex: i + 1, batchTotal: batch.length });
  });
  pumpSendQueue();
}

function noteAcked(chunk) {
  Object.keys(chunk).forEach(function (k) { if (k !== 'MESSAGE_TYPE') s_known[k] = sig(chunk[k]); });
}
function noteFailed(chunk) {
  Object.keys(chunk).forEach(function (k) { delete s_known[k]; });
}

function enqueueRaw(dict, opts) {
  opts = opts || {};
  s_sendQueue.push({
    dict: dict, raw: true, retries: opts.retries || 0,
    skipIf: opts.skipIf || null, onAck: opts.onAck || null, onFail: opts.onFail || null
  });
  pumpSendQueue();
}

function pumpSendQueue() {
  if (s_sendInFlight || s_sendQueue.length === 0) return;
  if (!s_phoneStartupSendDelayElapsed) return;
  var entry = s_sendQueue.shift();
  while (entry && entry.raw && entry.skipIf && entry.skipIf()) {
    entry = s_sendQueue.shift();
  }
  if (!entry) return;
  s_sendInFlight = true;
  var chunk = entry.dict;
  var msgType = chunk['MESSAGE_TYPE'];
  Pebble.sendAppMessage(chunk, function () {
    if (!entry.raw) {
      console.log('modern: chunk sent (type ' + msgType + '), ' + s_sendQueue.length + ' queued');
      noteAcked(chunk);
      recordRawMessage(entry.batchIndex, entry.batchTotal, chunk);
    } else if (entry.onAck) {
      try { entry.onAck(); } catch (err) { console.log('modern: onAck failed: ' + err.message); }
    }
    s_sendInFlight = false;
    if (s_sendQueue.length === 0) flushRawLog();
    pumpSendQueue();
  }, function (e) {
    if (entry.raw) {
      if (entry.retries > 0) {
        entry.retries--;
        s_sendQueue.unshift(entry);
      } else {
        console.log('modern: raw message failed, giving up: ' + JSON.stringify(e));
        if (entry.onFail) {
          try { entry.onFail(); } catch (err) { console.log('modern: onFail failed: ' + err.message); }
        }
      }
      s_sendInFlight = false;
      pumpSendQueue();
      return;
    }
    noteFailed(chunk);
    console.log('modern: chunk send failed (type ' + msgType + '), dropping: ' + JSON.stringify(e));
    s_sendInFlight = false;
    pumpSendQueue();
  });
}

module.exports = {
  enqueueFlatDict: enqueueFlatDict,
  resetKnown: resetKnown,
  rawLog: rawLog,
  enqueueRaw: enqueueRaw
};
