// Dota launcher: the only source of numbers is the local telemetry snapshot.
// Numbers come only from the snapshot: no pseudo-random values, no external requests.
(function () {
  'use strict';

  var STALE_MS = 48 * 60 * 60 * 1000;
  var format = new Intl.NumberFormat('ru-RU');

  function lost() {
    var current = document.getElementById('current-players');
    var peak = document.getElementById('peak-today');
    var label = document.getElementById('peak-label');
    if (current) current.textContent = 'SIGNAL LOST';
    if (peak) peak.textContent = 'SIGNAL LOST';
    if (label) label.textContent = 'Нет данных';
  }

  function pointsLabel(n) {
    var mod10 = n % 10, mod100 = n % 100;
    var word = mod10 === 1 && mod100 !== 11 ? 'точка' : (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) ? 'точки' : 'точек';
    return 'ПИК (наш замер, ' + n + ' ' + word + ')';
  }

  function show(data) {
    if (!data || typeof data.dota !== 'object' || data.dota === null) return lost();
    if (Date.now() - Date.parse(data.generatedAt) > STALE_MS) return lost();
    var dota = data.dota;
    var current = document.getElementById('current-players');
    var peak = document.getElementById('peak-today');
    var label = document.getElementById('peak-label');
    if (current) current.textContent = typeof dota.current === 'number' ? format.format(dota.current) : 'SIGNAL LOST';
    if (peak) peak.textContent = typeof dota.peakMeasured === 'number' ? format.format(dota.peakMeasured) : 'SIGNAL LOST';
    if (label) {
      var samples = typeof dota.samples === 'number' ? dota.samples : 0;
      label.textContent = pointsLabel(samples);
    }
  }

  function load() {
    fetch('/data/telemetry.json?v=local', { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) throw new Error('telemetry unavailable');
        return response.json();
      })
      .then(show)
      .catch(lost);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', load);
  } else {
    load();
  }
})();
