// Heart rate variability: parsing the intervals out of a strap's packet, and RMSSD with the
// artefact filter.
const { createHrv, parseRrIntervals } = require('../src/hrv');

const checks = [];
const check = (n, ok, info = '') => { checks.push(ok); console.log(ok ? 'PASS' : 'FAIL', n, ok ? '' : `→ ${info}`); };

// ── parsing ──
const le = (v) => [v & 0xff, v >> 8];
check('no intervals without flag bit 4', parseRrIntervals(Buffer.from([0x00, 72])).length === 0);
check('8 bit heart rate with two intervals (1/1024 s → ms)',
  JSON.stringify(parseRrIntervals(Buffer.from([0x10, 72, ...le(1024), ...le(512)]))) === '[1000,500]',
  JSON.stringify(parseRrIntervals(Buffer.from([0x10, 72, ...le(1024), ...le(512)]))));
check('16 bit heart rate and energy expended are skipped',
  JSON.stringify(parseRrIntervals(Buffer.from([0x19, 72, 0, ...le(300), ...le(870)]))) === '[850]');
check('a cut off byte at the end is ignored', JSON.stringify(parseRrIntervals(Buffer.from([0x10, 72, ...le(1024), 5]))) === '[1000]');
check('empty or missing data', parseRrIntervals(null).length === 0 && parseRrIntervals(Buffer.from([0x10])).length === 0);

// ── RMSSD ──
// alternating 800 / 840 ms: every successive difference is 40 ms
const steady = (n, a = 800, b = 840) => Array.from({ length: n }, (_, i) => (i % 2 ? b : a));
let T = 0;
const feed = (hrv, list) => { for (const rr of list) { T += Number.isFinite(rr) ? rr : 0; hrv.push([rr], T); } };

let hrv = createHrv();
feed(hrv, steady(20));
check('no value with too few intervals', hrv.value(T) === null, hrv.value(T));
feed(hrv, steady(40));
check('RMSSD of an even alternation is the step', hrv.value(T) === 40, hrv.value(T));

hrv = createHrv(); T = 0;
feed(hrv, steady(30));
feed(hrv, [400]);            // a doubled beat: half an interval
feed(hrv, [1650]);           // a missed beat: two intervals in one
feed(hrv, steady(30));
check('a doubled and a missed beat do not change the value', hrv.value(T) === 40, hrv.value(T));

hrv = createHrv(); T = 0;
feed(hrv, steady(30));
feed(hrv, [150, 2500, NaN]);
feed(hrv, steady(30));
check('impossible intervals are dropped', hrv.value(T) === 40, hrv.value(T));

hrv = createHrv(); T = 0;
feed(hrv, steady(40));
feed(hrv, steady(80, 500, 520));   // the heart rate jumps from 73 to 118 and stays there
check('a real change of heart rate is followed after a few beats', hrv.value(T) === 20, hrv.value(T));

check('no value once the strap stops sending intervals', hrv.value(T + 11000) === null);
hrv.reset();
check('reset clears everything', hrv.value(T) === null);

const failed = checks.filter(x => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
