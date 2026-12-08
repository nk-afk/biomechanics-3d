/* ============================================================================
   Kinogram · NEW COMPONENT (.kino) — propose for the design system
   ----------------------------------------------------------------------------
   The key phases of the ball in the hero, side by side: the real frame at each
   phase on top (when footage exists), the measured figure underneath, and the
   measures taken at that phase. Selecting a phase moves the hero video there.

   BioKino.render(el, hero)     draw for the hero's current ball
   BioKino.mark(el, momentKey)  highlight the phase the video is on
   ============================================================================ */
window.BioKino = (function () {
  var K = window.Skeleton, U = window.BioUI;
  var AREAS = { bowling: 1 };
  var SKIP = { runup: 1 };                       // the run-up is a stretch, not a phase you can freeze
  var BOX = { w: 340, h: 255 };                  // figure crop, in skeleton units (4:3)

  function render(el, hero) {
    var st = hero.state;
    el.style.display = AREAS[st.area] ? '' : 'none';              // bowling only for now: batting phases need wider tiles (the bat)
    if (!AREAS[st.area]) { el.innerHTML = ''; return; }
    var clip = hero.clipFor(), rows = hero.rows(), meta = rows.meta[st.i] || {};
    var real = clip && window.BIO_POSES && window.Body3D ? window.BIO_POSES[clip.id] : null;   // 3D reconstructed from the frames
    var phases = hero.phases().filter(function (m) { return !SKIP[m.key]; });
    var vals = {}; rows.forEach(function (r) { vals[r.def.key] = r.events[st.i]; });

    var tiles = phases.map(function (m) {
      var here = rows.filter(function (r) { return hero.momentOf(r.def.key).key === m.key && r.events[st.i] !== null; });
      var meas = here.map(function (r) {
        var d = r.def, lv = hero.levelOf(r);
        return '<li class="kino-m' + (lv === 'outside' ? ' outside' : '') + (d.key === st.key ? ' on' : '') + '">' +
          '<span class="kino-mn">' + d.label + '</span><span class="kino-mv">' + U.val(r.events[st.i], d.unit, d.dp) + '</span></li>';
      }).join('');
      return '<button class="kino-ph" type="button" data-moment="' + m.key + '" aria-label="Go to ' + m.label.toLowerCase() + '">' +
        (clip ? '<span class="kino-img"><img src="' + clip.frames[m.key] + '" alt="" loading="lazy"></span>' : '') +
        (real && real[m.key] ? '<span class="kino-fig real"><canvas class="r3d" aria-hidden="true"></canvas><span class="kino-src">3D · from frame</span></span>'
                             : '<span class="kino-fig"><svg class="rp-svg" aria-hidden="true"></svg></span>') +
        '<span class="kino-cap"><span class="kino-top"><span class="kino-name">' + m.label + '</span>' +
          '<span class="kino-t num">' + hero.momentSec(m.key).toFixed(2) + ' s</span></span>' +
          (meas ? '<ul class="kino-ms">' + meas + '</ul>' : '<span class="kino-none">Nothing measured here</span>') + '</span></button>';
    }).join('');

    el.innerHTML = '<div class="chart-head"><span class="eyebrow">Kinogram<span class="chart-unit">' +
        (meta.label || ('Ball ' + (st.i + 1))) + ' · ' + phases.length + ' phases</span></span></div>' +
      '<div class="kino" style="--kino-n:' + phases.length + '">' + tiles + '</div>' +
      (clip ? '<p class="rp-note"><i class="ph ph-images"></i><span>Top row: the real clip at each phase (over ' + clip.over + ' · ball ' + clip.ball +
        ', standing in for this ball; only release is marked from the frames). ' +
        (real ? 'Middle row: the 3D body reconstructed from that frame (MediaPipe pose, one camera, in testing). Numbers: sample data for this ball.'
              : 'Bottom row: his figure and numbers for this ball, still sample data.') + '</span></p>' : '');

    // draw each figure, then crop the viewBox to the body so it fills its tile
    [].forEach.call(el.querySelectorAll('.kino-ph'), function (b, k) {
      var m = phases[k], svg = b.querySelector('svg');
      var key = (rows.filter(function (r) { return r.def.key === st.key && hero.momentOf(r.def.key).key === m.key; })[0] ||
                 rows.filter(function (r) { return hero.momentOf(r.def.key).key === m.key && r.flag; })[0] || {}).def;
      if (!svg) {                                    // real pose: as the camera saw him, the measured part in blue
        var ov = key ? K.overlays[key.key] || {} : {};
        Body3D.drawWorld(b.querySelector('canvas'), real[m.key].world, { view: 'camera', tilt: 20, hl: ov.hl || (ov.line === 'trunk' ? ['trunk'] : []) });
        return;
      }
      var o = { selected: key && key.key, showOverlay: !!key, noLabel: true };
      K.draw(svg, st.area, K.actions[st.area].views[0], m.t, vals, o);
      fit(svg);
      K.draw(svg, st.area, K.actions[st.area].views[0], m.t, vals, o);      // again, so the 3D body uses the cropped viewBox
    });
  }

  function fit(svg) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    [].forEach.call(svg.querySelectorAll('.rp-bone,.rp-joint,.rp-headc'), function (n) {
      try { var b = n.getBBox(); } catch (e) { return; }
      if (!b.width && !b.height) return;
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
    });
    if (!isFinite(x0)) { svg.setAttribute('viewBox', '40 36 560 315'); return; }   // hidden: fall back to the whole stage
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    svg.setAttribute('viewBox', (cx - BOX.w / 2) + ' ' + (cy - BOX.h / 2 + 8) + ' ' + BOX.w + ' ' + BOX.h);
  }

  function mark(el, key) {
    [].forEach.call(el.querySelectorAll('.kino-ph'), function (b) { b.classList.toggle('active', b.dataset.moment === key); });
  }
  return { render: render, mark: mark };
})();
