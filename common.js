/* Shared helpers for the biomechanics pages (player + replay). One copy only. */
window.BioUI = (function () {
  var F = MeridianFormat, B = window.BIO, S = B.session;

  var LEVEL = {
    outside: { badge: 'review',  long: 'Outside his range', short: 'Outside' },
    watch:   { badge: 'partial', long: 'To watch',          short: 'To watch' },
    normal:  { badge: 'plan',    long: 'Within range',      short: 'Within range' }
  };
  /* The ONE way to tag a status, on every page: red badge only for "outside his range" (start here),
     a neutral outline for "to watch", quiet text (or nothing) when within range.
     o.short: "Outside" instead of "Outside his range" · o.quiet: nothing for within range */
  function tag(level, o) {
    o = o || {};
    return level === 'outside' ? '<span class="badge review">' + (o.short ? 'Outside' : 'Outside his range') + '</span>'
         : level === 'watch' ? '<span class="pill outline">To watch</span>'
         : o.quiet ? '' : '<span class="soft">Within range</span>';
  }
  /* "In testing" is a label, not a status: a neutral pill, never a coloured badge */
  function testing() { return ''; }   // the "In testing" label is switched off on screen (user, 2026-12-08); the data still flags it
  /* where a status repeats (cards, charts, tabs): a small red dot for outside, nothing otherwise */
  function dot(level) { return level === 'outside' ? '<span class="tab-dot outside" role="img" aria-label="Outside his range" data-tip="Outside his range"></span>' : ''; }
  var BY = { bowling: 'Ball by ball', batting: 'Ball by ball', fielding: 'Throw by throw', running: 'Sprint by sprint' };

  /* Formatting: angles take no space ("29°"), % via pct, the rest via unit */
  function val(v, u, dp) {
    if (v === null || v === undefined || !isFinite(v)) return F.MISSING;
    var o = { dp: dp || 0 };
    if (u === '°') return F.num(v, o) + '°';
    if (u === '%') return F.pct(v, o);
    return F.unit(v, u, o);
  }
  function signed(v, u, dp) { return (v > 0 ? '+' : v < 0 ? '−' : '±') + val(Math.abs(v), u, dp); }
  function rangeText(r, u, dp) { return F.num(r[0], { dp: dp || 0 }) + '–' + val(r[1], u, dp); }

  // bars scaled over the trend AND the normal range, so a jump reads against what's usual
  function spark(trend, range) {
    var all = trend.concat(range || []);
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
    return '<span class="sparkline">' + trend.map(function (v) {
      return '<i style="height:' + Math.round(4 + (v - lo) / ((hi - lo) || 1) * 18) + 'px"></i>';
    }).join('') + '</span>';
  }
  function scale(values, pad) {
    var lo = Math.min.apply(null, values), hi = Math.max.apply(null, values), p = (hi - lo || 1) * pad;
    lo -= p; hi += p;
    return function (v) { return Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)); };
  }
  // "ball to ball" · "throw to throw" · "sprint to sprint"
  function eachTo(area, cap) {
    var e = area === 'bowling' ? 'ball' : B.areas[area].event, t = e + ' to ' + e;
    return cap ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }
  function outside(v, range) { return v < range[0] || v > range[1]; }

  // where the coach came in from: Squad (default) or Players — kept on every link deeper in
  var FROM = new URLSearchParams(location.search).get('from') === 'players' ? 'players' : 'squad';
  var FROM_Q = FROM === 'players' ? '&from=players' : '';
  function setNav() {
    if (FROM !== 'players') return;
    var sq = document.getElementById('navSquad'), pl = document.getElementById('navPlayers');
    if (sq) { sq.classList.remove('active'); sq.removeAttribute('aria-current'); }
    if (pl) pl.classList.add('active');
  }
  function playerUrl(id) { return 'player.html?id=' + id + FROM_Q; }
  function replayUrl(id, area, vs, i, key) {
    return 'player.html?id=' + id + '&area=' + area + (area === 'batting' ? '&vs=' + vs : '') + '&i=' + i + (key ? '&m=' + key : '') + FROM_Q;
  }

  /* Range bar (NEW COMPONENT in app.css): band = normal range, dot = value */
  function rangeBar(value, range, extra, level) {
    var pos = scale((extra || []).concat(range, [value]), 0.15);
    return '<div class="rangebar"><span class="rb-band" style="left:' + pos(range[0]) + '%;width:' + (pos(range[1]) - pos(range[0])) + '%"></span>' +
      '<span class="rb-dot ' + (level || 'normal') + '" style="left:' + pos(value) + '%"></span></div>';
  }

  /* Ball plot (NEW COMPONENT in app.css): one dot per event over the normal band.
     opts: { area, name (first name), current (index to ring), note (chart note) } */
  function ballPlot(row, opts) {
    var d = row.def, n = row.events.length, area = opts.area, pos = scale(row.events.concat(row.range), 0.12);
    var bandLo = pos(row.range[0]), bandHi = pos(row.range[1]);
    var dots = row.events.map(function (v, i) {
      var out = outside(v, row.range);
      return '<button class="bp-dot' + (out ? ' out' : '') + (i === opts.current ? ' current' : '') + '" type="button" data-i="' + i + '" style="left:' + ((i + 0.5) / n * 100) + '%;bottom:' + pos(v) + '%"' +
        ' aria-label="' + row.eventLabels[i] + ', ' + val(v, d.unit, d.dp) + '" data-tip="' + row.eventLabels[i] + ' · ' + val(v, d.unit, d.dp) + (out ? ' · outside normal' : '') + '"></button>';
    }).join('');
    var axis = '';
    if (area === 'bowling') {
      for (var o = 0; o < Math.ceil(n / 6); o++) axis += '<span style="left:' + ((o * 6 + 3) / n * 100) + '%">Over ' + (o + 1) + '</span>';
      for (var s = 1; s < Math.ceil(n / 6); s++) dots += '<span class="bp-sep" style="left:' + (s * 6 / n * 100) + '%"></span>';
    } else {
      var step = n > 20 ? 6 : 4;
      for (var k = 0; k < n; k += step) axis += '<span style="left:' + ((k + 0.5) / n * 100) + '%">' + (k + 1) + '</span>';
    }
    return '<div class="chart-head">' +
        '<span class="eyebrow">' + BY[area] + '<span class="chart-unit">' + d.moment + ' · ' + d.label + '</span></span>' +
        '<span class="soft">' + row.outsideCount + ' of ' + n + ' outside normal · ' + eachTo(area) + ' ±' + val(row.spread, d.unit, 1) + '</span></div>' +
      '<div class="ballplot">' +
        '<span class="bp-band" style="bottom:' + bandLo + '%;height:' + (bandHi - bandLo) + '%"></span>' +
        '<span class="bp-edge" style="bottom:' + bandHi + '%">' + val(row.range[1], d.unit, d.dp) + '</span>' +
        '<span class="bp-edge low" style="bottom:' + bandLo + '%">' + val(row.range[0], d.unit, d.dp) + '</span>' +
        dots + '</div>' +
      '<div class="bp-axis">' + axis + '</div>' +
      '<p class="chart-note">' + (opts.note || ('Shaded band = ' + opts.name + "'s normal range from the last " + S.baselineSessions + ' sessions. Select a ' + B.areas[area].event + ' to open its replay.')) + '</p>';
  }

  return { LEVEL: LEVEL, tag: tag, testing: testing, dot: dot, BY: BY, val: val, signed: signed, rangeText: rangeText, spark: spark, scale: scale,
           eachTo: eachTo, outside: outside, replayUrl: replayUrl, playerUrl: playerUrl, FROM: FROM, FROM_Q: FROM_Q, setNav: setNav, rangeBar: rangeBar, ballPlot: ballPlot };
})();
