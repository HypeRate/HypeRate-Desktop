// What a window may do: stay on its own page, open web links only, and never have the saved
// broker password sent to another broker.
const path = require('path');
const ROOT = path.join(__dirname, '..');
const { isWebLink, guardWindow } = require(ROOT + '/src/window-guard');
const { brokerKey, belongsTo, adopt, withoutPrivate } = require(ROOT + '/src/broker-password');

const checks = [];
const check = (n, ok, info = '') => { checks.push(ok); console.log(ok ? 'PASS' : 'FAIL', n, ok ? '' : `→ ${JSON.stringify(info)}`); };

check('web and mail links may be opened', isWebLink('https://hyperate.io/x') && isWebLink('mailto:a@example.com'));
const bad = ['file:///usr/share/applications/x.desktop', 'http://a.test/', 'smb://host/x', '\\\\host\\x', 'javascript:1', '', null, undefined, {}].filter(isWebLink);
check('nothing else may', !bad.length, bad);

{
  const on = {}, opened = [];
  let handler;
  guardWindow({ webContents: { on: (name, fn) => { on[name] = fn; }, setWindowOpenHandler: (fn) => { handler = fn; } } }, (url) => opened.push(url));
  let stopped = false;
  on['will-navigate']({ preventDefault: () => { stopped = true; } });
  check('the page cannot be left', stopped);
  const answers = ['https://hyperate.io/', 'file:///etc/passwd'].map((url) => handler({ url }).action);
  check('no window opens, a web link goes to the browser', answers.join() === 'deny,deny' && opened.join() === 'https://hyperate.io/', { answers, opened });
}

{
  const store = { mqttPassword: 'enc:x', mqttHost: 'Broker.local', mqttPort: 1883 };
  check('without a noted broker the password goes nowhere', !belongsTo(store, { host: 'Broker.local', port: 1883 }));
  check('an older password is given to the broker in the settings', adopt(store) && store.mqttPasswordFor === 'broker.local:1883', store);
  check('only once', !adopt(store));
  check('it belongs to that broker', belongsTo(store, { host: ' broker.LOCAL', port: '1883' }));
  check('not to another address or port', !belongsTo(store, { host: '127.0.0.1', port: 1883 }) && !belongsTo(store, { host: 'broker.local', port: 1884 }) && !belongsTo(store, {}));
  check('no password, nothing to give away', !adopt({}) && !belongsTo({ mqttPasswordFor: brokerKey({}) }, {}));
  const open = withoutPrivate({ ...store, desktopPushToken: 'enc:y', hrId: 'ab12' });
  check('windows never see or write the secrets', Object.keys(open).join() === 'mqttHost,mqttPort,hrId', open);
}

// A name from outside inside an inline handler is code, however it is escaped (makeCard only
// gets a time stamp)
{
  const page = require('fs').readFileSync(ROOT + '/src/windows/settings/index.html', 'utf8');
  const handlers = (page.match(/\son\w+="[^"]*\$\{[^"]*"/g) || []).filter((x) => !x.includes('makeCard(${s.startedAt}'));
  check('no inline handler is built from values', !handlers.length, handlers);
}

const failed = checks.filter(x => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
