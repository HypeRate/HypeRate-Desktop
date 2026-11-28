hyperate.on('heartRate', ({ bpm, hrv }) => { document.getElementById('bpm').textContent = bpm; if (hrv != null) hyperate.log('hrv ' + hrv); });
hyperate.on('message', ({ n }) => { document.getElementById('n').textContent = n; hyperate.log('got ' + n); });
