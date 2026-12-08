/* ============================================================================
   Report charts · NEW COMPONENTS (.rc-*) — propose for the design system
   ----------------------------------------------------------------------------
   The charts the two reports use, rebuilt from tokens for the dark theme.
   Every function returns an HTML string. Points that are balls carry data-i so
   a click can play that ball in the hero video.

   BioCharts.points(o)      dots over a shaded camp range (by over, ball by ball)
   BioCharts.days(o)        balls per day, last 28 days
   BioCharts.pitch(o)       pitch map from the bowler's end
   BioCharts.wagon(o)       where his attacking shots went, and how hard
   BioCharts.release(o)     point of release from behind the bowler
   BioCharts.scatter(o)     one measure against another, every ball
   BioCharts.rangeRows(o)   each measure: camp range, today, a second marker, team
   BioCharts.timeline(o)    first movement → set → ball arrives, in seconds
   ============================================================================ */
window.BioCharts = (function () {
  var U = window.BioUI;
  function f(v, u, dp) { return U.val(v, u, dp); }
  function esc(s) { return String(s).replace(/"/g, '&quot;'); }

  /* ---- points over a band ------------------------------------------------------ */
  function points(o) {
    var vals = o.values, n = vals.length, real = vals.filter(function (v) { return v !== null; });
    var lo = Math.min.apply(null, real.concat(o.range || [])), hi = Math.max.apply(null, real.concat(o.range || []));
    var pad = (hi - lo || 1) * 0.15; lo -= pad; hi += pad;
    var pos = function (v) { return Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)); };
    var s = '<div class="rc-points" style="height:' + (o.height || 150) + 'px">';
    if (o.range) {
      s += '<span class="bp-band" style="bottom:' + pos(o.range[0]) + '%;height:' + (pos(o.range[1]) - pos(o.range[0])) + '%"></span>' +
           '<span class="bp-edge" style="bottom:' + pos(o.range[1]) + '%">' + f(o.range[1], o.unit, o.dp) + '</span>' +
           '<span class="bp-edge low" style="bottom:' + pos(o.range[0]) + '%">' + f(o.range[0], o.unit, o.dp) + '</span>';
    }
    (o.seps || []).forEach(function (k) { s += '<span class="bp-sep" style="left:' + (k / n * 100) + '%"></span>'; });
    vals.forEach(function (v, i) {
      if (v === null) return;
      var out = o.range && (v < o.range[0] || v > o.range[1]);
      var cls = 'bp-dot' + (o.cls ? ' ' + o.cls[i] : out ? ' out' : '') + (i === o.current ? ' current' : '') + (o.big ? ' big' : '');
      var tip = (o.labels ? o.labels[i] + ' · ' : '') + f(v, o.unit, o.dp) + (o.tips ? ' · ' + o.tips[i] : '') + (out && !o.cls ? ' · outside his range' : '');
      s += (o.clickable ? '<button type="button" data-i="' + (o.index ? o.index[i] : i) + '"' : '<span') + ' class="' + cls + '" style="left:' + ((i + 0.5) / n * 100) + '%;bottom:' + pos(v) + '%" data-tip="' + esc(tip) + '"' +
           (o.clickable ? ' aria-label="' + esc(tip) + '"></button>' : '></span>');
    });
    s += '</div><div class="bp-axis">';
    (o.axis || []).forEach(function (a) { s += '<span style="left:' + ((a.at + 0.5) / n * 100) + '%">' + a.text + '</span>'; });
    return s + '</div>';
  }

  /* ---- balls per day ------------------------------------------------------------- */
  function days(o) {
    var max = Math.max.apply(null, o.days.map(function (d) { return d.balls; }).concat(1));
    return '<div class="loadchart rc-days">' + o.days.map(function (d) {
      return '<span class="lc-bar' + (d.day === 0 ? ' c-blue' : '') + '" style="height:' + Math.round(d.balls / max * 100) + 'px" data-tip="' +
        (d.day === 0 ? 'N04 · today' : 'Day ' + d.day) + ' · ' + (d.balls ? d.balls + ' balls' : 'no bowling') + '"></span>';
    }).join('') + '</div><div class="load-axis"><span>Day −27</span><span>Day −13</span><span>N04</span></div>';
  }

  /* ---- pitch map: from the bowler's end, off side on the left ----------------------- */
  var LEN_Y = { ft: [8, 22], y: [22, 50], f: [50, 120], g: [120, 170], sg: [170, 220], s: [220, 280] };
  function pitch(o) {
    var W = 200, H = 300, cx = 100;
    var s = '<svg class="rc-pitch" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Pitch map') + '">' +
      '<rect class="rc-strip" x="40" y="0" width="120" height="' + H + '" rx="4"/>';
    [['Yorker', 22, 50], ['Full', 50, 120], ['Good', 120, 170], ['Short of good', 170, 220], ['Short', 220, 280]].forEach(function (z, i) {
      s += '<rect class="rc-zone' + (i % 2 ? ' alt' : '') + '" x="40" y="' + z[1] + '" width="120" height="' + (z[2] - z[1]) + '"/>' +
           '<text class="rc-zlabel" x="164" y="' + (z[1] + 12) + '">' + z[0] + '</text>';
    });
    s += '<rect class="rc-stumps" x="' + (cx - 6) + '" y="2" width="12" height="5"/>';
    (o.balls || []).forEach(function (b) {
      var yr = LEN_Y[b.length] || LEN_Y.g, y = yr[0] + ((b.i * 37) % 100) / 100 * (yr[1] - yr[0]);
      var x = cx - 6 - b.line * 0.9 * (o.mirror ? -1 : 1);
      x = Math.max(44, Math.min(156, x));
      var cls = b.outcome === 'false' ? 'false' : b.outcome === 'left' ? 'left' : b.length === 'ft' ? 'ft' : 'ctrl';
      s += '<circle class="rc-ball ' + cls + '" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5" data-i="' + b.i + '"><title>' +
           esc(b.label + ' · ' + (b.lengthLabel || '') + ' · ' + (b.outcome === 'false' ? 'false shot' : b.outcome === 'left' ? 'left' : 'played with control')) + '</title></circle>';
    });
    return s + '<text class="rc-zlabel" x="40" y="' + (H - 4) + '">← off side</text><text class="rc-zlabel" x="114" y="' + (H - 4) + '">leg side →</text></svg>';
  }

  /* ---- wagon wheel ------------------------------------------------------------------- */
  var DIR = { straight: -90, off_front: -130, leg_front: -50, off_behind: 165, leg_behind: 15 };
  function wagon(o) {
    var c = [120, 120], R = 110, s = '<svg class="rc-wagon" viewBox="0 0 240 240" role="img" aria-label="' + esc(o.label || 'Scoring') + '">' +
      '<circle class="rc-ring" cx="120" cy="120" r="' + R + '"/><circle class="rc-ring dash" cx="120" cy="120" r="' + (R * 90 / 120) + '"/>' +
      '<line class="rc-axis" x1="120" y1="8" x2="120" y2="232"/><line class="rc-axis" x1="8" y1="120" x2="232" y2="120"/>' +
      '<text class="rc-zlabel" x="120" y="6" text-anchor="middle" dy="8">bowler</text>';
    (o.shots || []).forEach(function (b, k) {
      var a = DIR[b.exitDir] + ((k * 13) % 20 - 10);
      if (o.right) a = a === -90 ? a : 180 - a;            // a right-hander's off side is on the right
      var len = R * Math.min(1, b.exitSpeed / 120), x = c[0] + len * Math.cos(a * Math.PI / 180), y = c[1] + len * Math.sin(a * Math.PI / 180);
      s += '<line class="rc-shot' + (b.middled ? ' mid' : '') + '" x1="120" y1="120" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" data-i="' + b.i + '"><title>' +
           esc(b.label + ' · ' + b.shot + ' · ' + b.exitSpeed + ' km/h' + (b.middled ? ' · middled' : '')) + '</title></line>';
    });
    return s + '<circle class="rc-bat" cx="120" cy="120" r="4"/></svg>';
  }

  /* ---- point of release ---------------------------------------------------------------- */
  function release(o) {
    var W = 360, H = 200, xs = function (w) { return 20 + (w - o.x[0]) / (o.x[1] - o.x[0]) * (W - 40); }, ys = function (h) { return H - 20 - (h - o.y[0]) / (o.y[1] - o.y[0]) * (H - 40); };
    var s = '<svg class="rc-release" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Point of release">';
    if (o.zone) s += '<rect class="rc-zonebox" x="' + xs(o.zone[0]).toFixed(1) + '" y="' + ys(o.zone[3]).toFixed(1) + '" width="' + (xs(o.zone[1]) - xs(o.zone[0])).toFixed(1) + '" height="' + (ys(o.zone[2]) - ys(o.zone[3])).toFixed(1) + '" rx="4"/>' +
      '<text class="rc-zlabel" x="' + (xs(o.zone[0]) + 4).toFixed(1) + '" y="' + (ys(o.zone[3]) - 4).toFixed(1) + '">his usual zone</text>';
    [o.x[0], (o.x[0] + o.x[1]) / 2, o.x[1]].forEach(function (w) { s += '<text class="rc-zlabel" x="' + xs(w).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle">' + Math.round(w) + ' cm</text>'; });
    [o.y[0], o.y[1]].forEach(function (h) { s += '<text class="rc-zlabel" x="2" y="' + (ys(h) + 3).toFixed(1) + '">' + Math.round(h) + '</text>'; });
    o.balls.forEach(function (b) {
      s += '<circle class="rc-ball ' + (b.cls || 'ctrl') + (b.late ? ' late' : '') + '" cx="' + xs(b.x).toFixed(1) + '" cy="' + ys(b.y).toFixed(1) + '" r="4.5" data-i="' + b.i + '"><title>' + esc(b.tip) + '</title></circle>';
    });
    return s + '</svg>';
  }

  /* ---- scatter --------------------------------------------------------------------------- */
  function scatter(o) {
    var W = 360, H = 200, xs = function (v) { return 34 + (v - o.x[0]) / (o.x[1] - o.x[0]) * (W - 50); }, ys = function (v) { return H - 24 - (v - o.y[0]) / (o.y[1] - o.y[0]) * (H - 40); };
    var s = '<svg class="rc-scatter" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label) + '">';
    if (o.vline !== undefined) s += '<line class="rp-guide" x1="' + xs(o.vline) + '" y1="8" x2="' + xs(o.vline) + '" y2="' + (H - 24) + '"/>';
    s += '<text class="rc-zlabel" x="' + (W / 2) + '" y="' + (H - 4) + '" text-anchor="middle">' + o.xLabel + '</text>' +
         '<text class="rc-zlabel" x="2" y="12">' + o.yLabel + '</text>';
    [o.x[0], o.x[1]].forEach(function (v) { s += '<text class="rc-zlabel" x="' + xs(v) + '" y="' + (H - 14) + '" text-anchor="middle">' + v + '</text>'; });
    [o.y[0], o.y[1]].forEach(function (v) { s += '<text class="rc-zlabel" x="2" y="' + (ys(v) + 3) + '">' + v + '</text>'; });
    o.pts.forEach(function (p) { s += '<circle class="rc-ball ' + (p.cls || 'ctrl') + '" cx="' + xs(p.x).toFixed(1) + '" cy="' + ys(p.y).toFixed(1) + '" r="4.5" data-i="' + p.i + '"><title>' + esc(p.tip) + '</title></circle>'; });
    return s + '</svg>';
  }

  /* ---- range rows: technique overview (3.4) -------------------------------------------------- */
  function rangeRows(o) {
    return '<div class="rc-rows">' + o.rows.map(function (r) {
      var d = r.def, xs = [r.range[0], r.range[1], r.current].concat(r.angled !== null && r.angled !== undefined ? [r.angled] : []).concat(r.team !== null && r.team !== undefined ? [r.team] : []);
      var lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs), pad = (hi - lo || 1) * 0.2; lo -= pad; hi += pad;
      var pos = function (v) { return ((v - lo) / (hi - lo) * 100).toFixed(1); };
      var outA = r.current < r.range[0] || r.current > r.range[1], outB = r.angled !== null && r.angled !== undefined && (r.angled < r.range[0] || r.angled > r.range[1]);
      return '<button class="rc-row" type="button" data-key="' + d.key + '">' +
        '<span class="rc-label">' + d.label + ' <span class="soft">' + d.unit + '</span>' + (d.testing ? ' <span class="badge warning no-dot">In testing</span>' : '') + '</span>' +
        '<span class="rangebar rc-bar">' +
          '<span class="rb-band" style="left:' + pos(r.range[0]) + '%;width:' + (pos(r.range[1]) - pos(r.range[0])) + '%"></span>' +
          (r.team !== null && r.team !== undefined ? '<span class="rc-team" style="left:' + pos(r.team) + '%" data-tip="Team average today ' + f(r.team, d.unit, d.dp) + '"></span>' : '') +
          (r.angled !== null && r.angled !== undefined ? '<span class="rb-dot open' + (outB ? ' outside' : '') + '" style="left:' + pos(r.angled) + '%" data-tip="' + esc(o.secondLabel || 'Second') + ' ' + f(r.angled, d.unit, d.dp) + '"></span>' : '') +
          '<span class="rb-dot ' + (outA ? 'outside' : 'normal') + '" style="left:' + pos(r.current) + '%" data-tip="' + esc(o.firstLabel || 'Today') + ' ' + f(r.current, d.unit, d.dp) + '"></span>' +
        '</span>' +
        '<span class="rc-nums num">' + f(r.current, d.unit, d.dp) + (r.angled !== null && r.angled !== undefined ? ' / ' + f(r.angled, d.unit, d.dp) : '') +
          (r.team !== null && r.team !== undefined ? ' <span class="soft">· team ' + f(r.team, d.unit, d.dp) + '</span>' : '') +
          ' <span class="soft">· range ' + U.rangeText(r.range, d.unit, d.dp) + '</span></span>' +
      '</button>';
    }).join('') + '</div>';
  }

  /* ---- timeline: one delivery, second by second (3.6) ------------------------------------------ */
  function timeline(o) {
    var t0 = -0.2, t1 = 0.6, x = function (t) { return ((t - t0) / (t1 - t0) * 100).toFixed(1) + '%'; };
    var ticks = '';
    for (var t = -0.2; t <= 0.6001; t += 0.1) ticks += '<span class="rc-tick" style="left:' + x(t) + '">' + (t > 0 ? '+' : '') + t.toFixed(1) + ' s</span>';
    return '<div class="rc-timeline">' + o.rows.map(function (r) {
      return '<div class="rc-tl-row"><span class="rc-tl-label">' + r.label + '</span><div class="rc-tl-track">' +
        '<span class="rc-tl-move" style="left:' + x(r.moveFrom) + ';width:calc(' + x(r.moveTo) + ' - ' + x(r.moveFrom) + ')" data-tip="First movement: starts ' + Math.round(-r.moveFrom * 1000) + ' ms before release"></span>' +
        '<span class="rc-tl-set" style="left:' + x(r.moveTo) + ';width:calc(' + x(r.arrive) + ' - ' + x(r.moveTo) + ')" data-tip="Set and watching: ' + r.set + ' ms"><b>set and watching: ' + r.set + ' ms</b></span>' +
        '<span class="rc-tl-ball" style="left:' + x(r.arrive) + '" data-tip="Ball at the bat, ' + r.arrive.toFixed(2) + ' s"></span>' +
      '</div></div>';
    }).join('') + '<div class="rc-tl-axis"><span class="rc-tl-label"></span><div class="rc-tl-ticks">' + ticks + '<span class="rc-tl-release" style="left:' + x(0) + '">bowler releases</span></div></div></div>';
  }

  return { points: points, days: days, pitch: pitch, wagon: wagon, release: release, scatter: scatter, rangeRows: rangeRows, timeline: timeline };
})();
