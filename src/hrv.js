// Heart rate variability (RMSSD) from the beat-to-beat intervals a chest strap sends.
//
// Only good straps (Polar H10, Garmin HRM, Wahoo Tickr …) send usable intervals. Many optical
// sensors send none, or made up ones. So nothing is shown until enough clean intervals came in.
// A single missed or doubled beat would skew the value for a whole minute, so intervals that
// cannot be a real beat are dropped before the calculation:
//
//   - outside 300–2000 ms (200 to 30 BPM)
//   - more than 20 % away from the median of the last few accepted ones
//
// A pair of intervals only counts when both were accepted one after the other; a dropped beat
// in between breaks the chain instead of producing a huge difference.

const DEFAULTS = {
  minMs: 300,
  maxMs: 2000,
  maxDeviation: 0.2,      // share of the recent median an interval may differ by
  medianOf: 7,            // the recent median is taken over this many accepted intervals
  resetAfterRejects: 5,   // this many dropped in a row: the heart rate really changed, start over
  windowMs: 90000,        // intervals older than this no longer count
  maxBeats: 60,           // and at most this many
  minPairs: 30,           // fewer successive pairs than this: no value yet
  staleMs: 10000,         // no interval for this long: no value
};

function createHrv(options = {}) {
  const o = { ...DEFAULTS, ...options };
  let beats = [];          // { rr, t, chained } accepted intervals, oldest first
  let recent = [];         // the last accepted ones, for the median
  let rejects = 0;
  let lastAt = 0;

  const median = (list) => {
    const s = [...list].sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };

  function accept(rr, now) {
    const chained = rejects === 0 && beats.length > 0;
    beats.push({ rr, t: now, chained });
    if (beats.length > o.maxBeats) beats.shift();
    recent.push(rr);
    if (recent.length > o.medianOf) recent.shift();
    rejects = 0;
  }

  return {
    // Intervals in milliseconds from one measurement, oldest first
    push(intervals, now = Date.now()) {
      for (const raw of intervals || []) {
        const rr = Number(raw);
        if (!Number.isFinite(rr)) continue;
        lastAt = now;
        if (rr < o.minMs || rr > o.maxMs) { rejects++; continue; }
        if (recent.length >= 3 && Math.abs(rr - median(recent)) > median(recent) * o.maxDeviation) {
          if (++rejects >= o.resetAfterRejects) { recent = []; rejects = 0; accept(rr, now); beats[beats.length - 1].chained = false; }
          continue;
        }
        accept(rr, now);
      }
    },

    // RMSSD in whole milliseconds, or null while there is not enough clean data
    value(now = Date.now()) {
      if (!lastAt || now - lastAt > o.staleMs) return null;
      const fresh = beats.filter(b => now - b.t <= o.windowMs);
      let sum = 0, pairs = 0;
      for (let i = 1; i < fresh.length; i++) {
        if (!fresh[i].chained) continue;
        const d = fresh[i].rr - fresh[i - 1].rr;
        sum += d * d;
        pairs++;
      }
      return pairs >= o.minPairs ? Math.round(Math.sqrt(sum / pairs)) : null;
    },

    reset() { beats = []; recent = []; rejects = 0; lastAt = 0; },
  };
}

// The intervals in a Heart Rate Measurement packet (GATT 0x2A37), in milliseconds.
// They come last, in 1/1024 s, when flag bit 4 is set; bit 3 means 2 bytes of energy come first.
function parseRrIntervals(data) {
  if (!data || data.length < 2) return [];
  const flags = data[0];
  if (!(flags & 0x10)) return [];
  let i = (flags & 0x01) ? 3 : 2;
  if (flags & 0x08) i += 2;
  const out = [];
  for (; i + 1 < data.length; i += 2) out.push(Math.round(((data[i] | (data[i + 1] << 8)) * 1000) / 1024));
  return out;
}

module.exports = { createHrv, parseRrIntervals, DEFAULTS };
