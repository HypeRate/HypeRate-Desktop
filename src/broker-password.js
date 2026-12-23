// The saved MQTT password belongs to the broker it was entered for (address and port). For any
// other broker it has to be typed again, so nothing can have it sent somewhere else.
//
// In the settings: mqttPassword (encrypted) and mqttPasswordFor (the broker).

/** Settings a window may neither read nor write: only the main process handles them. */
const PRIVATE_KEYS = ['mqttPassword', 'mqttPasswordFor', 'desktopPushToken'];

// the defaults are those of src/mqtt.js
const brokerKey = ({ host, port } = {}) => `${String(host || 'localhost').trim().toLowerCase()}:${Number(port) || 1883}`;

/** Whether the saved password may be sent to this broker. */
const belongsTo = (store, broker) => !!store.mqttPassword && store.mqttPasswordFor === brokerKey(broker);

/**
 * Passwords saved before the broker was noted belong to the one in the settings. Run once at
 * the start, before any window can change that address. Returns whether the store changed.
 */
function adopt(store) {
  if (!store.mqttPassword || store.mqttPasswordFor) return false;
  store.mqttPasswordFor = brokerKey({ host: store.mqttHost, port: store.mqttPort });
  return true;
}

const withoutPrivate = (data) => Object.fromEntries(Object.entries(data || {}).filter(([key]) => !PRIVATE_KEYS.includes(key)));

module.exports = { brokerKey, belongsTo, adopt, withoutPrivate };
