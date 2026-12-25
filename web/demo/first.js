// The website's demo only, before boot.js puts the look on: once per browser, the looks saved when the demo
// had only Plain and Plain night (until Build 67, saved without the visitor choosing them) are let go, so the
// demo opens in Calm (app.js FIRST_DAY, he asked). Light, Dark or System, if picked, stays.
try {
  if (!localStorage.getItem('demoLooks')) {
    var mode = localStorage.getItem('lookMode');
    [['skin', ''], ['skinDay', '"calm"'], ['skinNight', '"night"']].forEach(function (k) {
      if (!/^"plain(night)?"$/.test(localStorage.getItem(k[0]) || '')) return;
      if (mode && k[1]) localStorage.setItem(k[0], k[1]); else localStorage.removeItem(k[0]);
    });
    localStorage.setItem('demoLooks', '1');
  }
} catch (e) { /* storage not allowed: the look's own defaults */ }
