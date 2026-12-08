/* Squad · the TEAM view of nets session N04: how the group is doing and what the staff should do.
   Individuals live on Players and each player's page; this page only names a player when he is the
   thing to act on (the staff list) or when a pattern turns out to be his, not the group's. */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI, A = window.BioAttention;
  var last = B.camp.length - 1;
  var pct = function (a, b) { return b ? Math.round(100 * a / b) : 0; };
  var mean = function (xs) { xs = xs.filter(function (x) { return x !== null && x !== undefined && !isNaN(x); }); return xs.length ? xs.reduce(function (s, x) { return s + x; }, 0) / xs.length : null; };
  var link = function (p) { return '<a class="link" href="' + U.playerUrl(p.id) + '">' + p.name + '</a>'; };
  var names = function (list) { return list.map(link).join('<span class="soft">, </span>'); };

  var pace = B.players.filter(function (p) { return p.role === 'pace'; }), spin = B.players.filter(function (p) { return p.role === 'spin'; });
  var bowlers = pace.concat(spin), batters = B.players.filter(function (p) { return !B.isBowler(p); });
  var rowsOf = function (p) { return B.profile(p, B.isBowler(p) ? 'bowling' : 'batting'); };
  var row = function (p, key) { return rowsOf(p).filter(function (r) { return r.def.key === key; })[0]; };
  var balls = function (list) { return [].concat.apply([], list.map(function (p) { return rowsOf(p).meta.map(function (e) { return Object.assign({ p: p }, e); }); })); };
  var played = function (ev) { return ev.filter(function (e) { return e.outcome !== 'left'; }); };
  var falsePct = function (ev) { var pl = played(ev); return pct(pl.filter(function (e) { return e.outcome === 'false'; }).length, pl.length); };

  /* ---- Header + glance ------------------------------------------------------------------- */
  var all = A.all(), count = function (st) { return all.filter(function (x) { return x.status === st; }).length; };
  var here = B.players.filter(function (p) { return B.attendanceOf(p.id)[last]; }).length;
  document.getElementById('ctx').textContent = F.join(S.phase, S.title, F.date(S.date));
  document.getElementById('title').textContent = S.title;
  document.getElementById('pageSub').textContent = F.join(S.phase, F.date(S.date), S.time, 'the squad as a group · each player is on Players');
  document.getElementById('kpis').innerHTML = [
    { n: here + ' of ' + B.players.length, label: 'Players at N04' },
    { n: F.num(balls(bowlers).length), label: 'Balls bowled' }, { n: F.num(balls(batters).length), label: 'Balls faced' }
  ].map(function (k) { return '<div class="kpi"><div class="kpi-num">' + k.n + '</div><div class="kpi-label">' + k.label + '</div></div>'; }).join('');
  var N = all.length, seg = [{ k: 'normal', n: count('normal'), label: 'as usual' }, { k: 'watch', n: count('watch'), label: 'to watch' }, { k: 'outside', n: count('outside'), label: 'outside their own range' }];
  document.getElementById('ready').innerHTML = '<span class="eyebrow">Where the squad is, against each player’s own range</span>' +
    '<div class="stackbar lg sq-bar">' + seg.map(function (s) { return s.n ? '<span class="sq-' + s.k + '" style="width:' + (100 * s.n / N) + '%" data-tip="' + s.n + ' ' + s.label + '"></span>' : ''; }).join('') + '</div>' +
    '<div class="sq-legend">' + seg.map(function (s) { return '<span><i class="sq-' + s.k + '"></i><b>' + s.n + '</b> ' + s.label + '</span>'; }).join('') + '</div>';
  document.getElementById('cond').innerHTML =
    '<span><i class="ph ph-map-pin"></i>' + S.venue + '</span><span><i class="ph ph-sun"></i>' + S.weather + '</span>' +
    '<span><i class="ph ph-video-camera"></i>' + S.cameras.join(' · ') + '</span>';

  /* ---- For the staff: what each coach looks at (from attention.js), grouped by who acts ------- */
  var GROUPS = [{ v: 'bowl', label: 'Bowling coach', icon: 'ph-baseball' }, { v: 'bat', label: 'Batting coach', icon: 'ph-cricket' }, { v: 'body', label: 'S&C and physio', icon: 'ph-heartbeat' }];
  function groupOf(x) {
    var l = x.lead; if (!l || l.key === 'load') return 'body';
    var area = l.sec.area; return area === 'batting' ? 'bat' : area === 'running' || area === 'fielding' ? 'body' : 'bowl';
  }
  var need = A.need();
  document.getElementById('staffNote').textContent = need.length + ' things to review · each opens the player at that moment';
  document.getElementById('staff').innerHTML = GROUPS.map(function (g) {
    var items = need.filter(function (x) { return groupOf(x) === g.v; });
    return '<div class="sq-group"><div class="sq-ghead"><i class="ph ' + g.icon + '"></i><span class="eyebrow">' + g.label + '</span><span class="soft">' + (items.length || 'Nothing') + '</span></div>' +
      (items.length ? items.map(function (x) {
        return '<a class="list-row sq-item" href="' + A.href(x) + '"><span class="avatar">' + x.p.code + '</span><div class="grow"><div class="row-title">' + x.p.name + '</div>' +
          '<div class="row-sub">' + A.what(x, true) + '</div><div class="sq-do"><i class="ph ph-arrow-right"></i>' + (A.NEXT[x.lead.key] || 'Open his page to review the clips') + '</div></div>' +
          A.mark(x.status) + '<i class="ph ph-caret-right chev"></i></a>';
      }).join('') : '<p class="row-sub sq-none">Nothing to review from N04</p>') + '</div>';
  }).join('');

  /* ---- Next session: what to set up to confirm (same as Sessions) ----------------------------- */
  var p09 = B.byId('p09');
  document.getElementById('next').innerHTML =
    '<span class="eyebrow">Next session</span>' +
    '<div><h3 class="card-title">N05 · Nets</h3><div class="row-sub">' + F.join(F.date('2027-03-12'), '07:00–09:00', S.venue) + '</div></div>' +
    '<div class="divider"></div><span class="eyebrow">Set up to confirm</span>' +
    '<div class="watch-list">' +
      '<a class="watch-row stacked" href="' + U.playerUrl('p02') + '&s=issue"><span class="row-title">Rohan Bhatia · P02</span><span class="row-sub">Two overs of right-arm pace from over the wicket, full on fourth stump.</span></a>' +
      '<a class="watch-row stacked" href="' + U.playerUrl('p07') + '&s=action"><span class="row-title">Kabir Sethi · P07</span><span class="row-sub">Bowl him at the death again after 30 balls: is it the spell length?</span></a>' +
      '<a class="watch-row stacked" href="' + U.playerUrl('p09') + '&s=workload"><span class="row-title">' + p09.name + ' · P09</span><span class="row-sub">Load at ' + B.bowlingLoad(p09).ratio.toFixed(2) + ': keep his planned balls down.</span></a>' +
    '</div>';

  /* ---- Across the squad: one player, or the group? ------------------------------------------- */
  // 1 · Late in the spell (pace bowlers): first 30 balls against the last 12
  var late = pace.map(function (p) {
    var k = row(p, 'front_knee'), s = row(p, 'pace');
    var out = function (r, v) { return v < r.range[0] || v > r.range[1]; };
    return { p: p, k: k, s: s, changed: (!out(k, k.first30) && out(k, k.last12)) || (!out(s, s.first30) && out(s, s.last12)) };
  });
  var changed = late.filter(function (x) { return x.changed; }), held = late.filter(function (x) { return !x.changed; });
  var lateCard = {
    eyebrow: 'Pace bowlers · late in the spell', group: changed.length >= 2,
    head: changed.length >= 2 ? changed.length + ' of ' + pace.length + ' pace bowlers change late in the spell'
        : changed.length === 1 ? 'Only ' + changed[0].p.name + ' changes late in the spell' : 'Every pace bowler holds his action late in the spell',
    body: '<table class="sq-mini"><thead><tr><th></th><th class="num">Front knee</th><th class="num">Pace, km/h</th></tr><tr class="sq-sub"><th></th><th class="num">first 30 → last 12</th><th class="num">first 30 → last 12</th></tr></thead><tbody>' +
      late.map(function (x) {
        return '<tr' + (x.changed ? ' class="on"' : '') + '><td>' + link(x.p) + '</td><td class="num">' + Math.round(x.k.first30) + '° → ' + Math.round(x.k.last12) + '°</td>' +
          '<td class="num">' + x.s.first30.toFixed(1) + ' → ' + x.s.last12.toFixed(1) + '</td></tr>';
      }).join('') + '</tbody></table>',
    so: changed.length >= 2 ? 'Shared by several bowlers: look at spell length and conditioning before technique.'
      : changed.length === 1 ? 'The other ' + held.length + ' hold their front knee and pace, so it is his, not the spell plan.' : 'Spell lengths look right for this group.',
    who: changed.length >= 2 ? 'Bowling coach · S&C' : 'Bowling coach'
  };

  // 2 · Batters by ball type: does any ball type trouble the GROUP?
  var TYPES = [{ v: 'angled', label: 'Right-arm pace, angled across' }, { v: 'pace_other', label: 'Other right-arm pace' }, { v: 'quick', label: 'Quicker than 140 km/h' },
               { v: 'la_pace', label: 'Left-arm pace' }, { v: 'offspin', label: 'Off-spin' }, { v: 'wrist', label: 'Wrist-spin' }];
  var faced = balls(batters), overall = falsePct(faced);
  var byType = TYPES.map(function (t) { var ev = faced.filter(function (e) { return e.faced === t.v; }); return Object.assign({ n: played(ev).length, f: falsePct(ev) }, t); })
    .filter(function (t) { return t.n; }).sort(function (a, b) { return b.f - a.f; });
  var worstType = byType.filter(function (t) { return t.n >= 15; })[0];
  var groupIssue = !!worstType && worstType.f >= overall * 1.5;
  var outlier = null;                                   // one batter far worse than the group on one ball type
  batters.forEach(function (p) { TYPES.forEach(function (t) {
    var ev = played(faced.filter(function (e) { return e.p.id === p.id && e.faced === t.v; })), f = ev.filter(function (e) { return e.outcome === 'false'; }).length;
    if (ev.length >= 5 && pct(f, ev.length) >= overall * 2 && (!outlier || f / ev.length > outlier.f / outlier.n)) outlier = { p: p, t: t, f: f, n: ev.length };
  }); });
  var maxF = Math.max.apply(null, byType.map(function (t) { return t.f; }).concat([1]));
  var typeCard = {
    eyebrow: 'Batters · by ball type', group: groupIssue,
    head: groupIssue ? 'The batting group struggles against ' + worstType.label.toLowerCase() : 'No ball type troubles the batting group',
    body: '<div class="sq-stats">' + byType.map(function (t) {
      return '<div class="stat"><span class="stat-label">' + t.label + '</span><span class="stat-track"><span class="stat-fill sq-fill' + (groupIssue && t === worstType ? ' on' : '') + '" style="width:' + (100 * t.f / maxF) + '%"></span></span>' +
        '<span class="stat-value">' + t.f + '%</span></div>';
    }).join('') + '</div><p class="chart-note">False shots per ball played · all ' + batters.length + ' batters · group ' + overall + '%</p>',
    so: groupIssue ? 'Build the next nets around it for the whole group.'
      : outlier ? 'The one exception is ' + link(outlier.p) + ': ' + outlier.f + ' false shots from ' + outlier.n + ' ' + outlier.t.label.toLowerCase() + '. His own work, not a group plan.' : 'Nothing to change in the net plan.',
    who: 'Batting coach'
  };

  // 3 · Bowling load across the attack
  var loads = bowlers.map(function (p) { return { p: p, l: B.bowlingLoad(p) }; }).sort(function (a, b) { return b.l.ratio - a.l.ratio; });
  var high = loads.filter(function (x) { return x.l.ratio >= 1.5; }), LMAX = 2;
  var loadCard = {
    eyebrow: 'Bowling load · last 7 days against the last 28', group: high.length >= 2,
    head: high.length ? high.length + ' of ' + bowlers.length + ' bowlers above 1.5' : 'Every bowler’s load is below 1.5',
    body: '<div class="sq-stats">' + loads.map(function (x) {
      return '<div class="stat"><span class="stat-label">' + link(x.p) + '</span><span class="stat-track sq-track"><span class="stat-fill sq-fill' + (x.l.ratio >= 1.5 ? ' on' : '') + '" style="width:' + Math.min(100, 100 * x.l.ratio / LMAX) + '%"></span>' +
        '<i class="sq-mark" style="left:' + (100 * 1.5 / LMAX) + '%"></i></span><span class="stat-value">' + x.l.ratio.toFixed(2) + '</span></div>';
    }).join('') + '</div><p class="chart-note">The line marks 1.5: above it, his week is well over his usual</p>',
    so: high.length ? 'Keep ' + names(high.map(function (x) { return x.p; })) + ' to fewer balls at N05; the other ' + (bowlers.length - high.length) + ' have room.' : 'Room to add balls at N05.',
    who: 'S&C and physio'
  };
  document.getElementById('patterns').innerHTML = [lateCard, typeCard, loadCard].map(function (c) {
    return '<div class="card span-4 stack sq-pattern"><span class="eyebrow">' + c.eyebrow + '</span>' +
      '<div class="sq-head"><span class="sq-scope">' + (c.group ? '<i class="ph ph-users-three"></i>The group' : '<i class="ph ph-user"></i>Not the group') + '</span><h3 class="card-title">' + c.head + '</h3></div>' +
      c.body + '<p class="sq-so">' + c.so + '</p><span class="sq-who"><i class="ph ph-arrow-right"></i>' + c.who + '</span></div>';
  }).join('');

  /* ---- How the units did: today, against the camp --------------------------------------------- */
  function campTrend(list) { return B.camp.map(function (c, k) { return mean(list.map(function (p) { return row(p, 'pace').trend[k]; })); }).filter(function (v) { return v !== null; }); }
  function bowlUnit(list, label, speedLabel) {
    var ev = balls(list), today = mean(list.map(function (p) { return row(p, 'pace').current; })), tr = campTrend(list), camp = mean(tr.slice(0, -1));
    var drop = mean(list.map(function (p) { var r = row(p, 'pace'); return r.first30 - r.last12; }));
    return { label: label, n: list.length + ' bowlers · ' + ev.length + ' balls', m: [
      { k: speedLabel, v: today.toFixed(1), u: ' km/h', sub: 'camp ' + camp.toFixed(1), spark: U.spark(tr) },
      { k: 'On a good length', v: pct(ev.filter(function (e) { return e.length === 'g'; }).length, ev.length), u: '%', sub: pct(ev.filter(function (e) { return e.length === 'f' || e.length === 'y'; }).length, ev.length) + '% full or yorker' },
      { k: 'False shots drawn', v: falsePct(ev), u: '%', sub: 'of balls the batter played' },
      { k: 'Speed lost late in the spell', v: drop.toFixed(1), u: ' km/h', sub: 'first 30 balls against the last 12' }
    ] };
  }
  var fv = balls(batters), vsPace = fv.filter(function (e) { return ['angled', 'pace_other', 'quick', 'la_pace'].indexOf(e.faced) > -1; }), vsSpin = fv.filter(function (e) { return ['offspin', 'wrist'].indexOf(e.faced) > -1; });
  var units = [bowlUnit(pace, 'Pace attack', 'Speed, pace balls'), bowlUnit(spin, 'Spin', 'Speed'),
    { label: 'Batters', n: batters.length + ' batters · ' + fv.length + ' balls', m: [
      { k: 'In control', v: 100 - falsePct(fv), u: '%', sub: 'of balls played' },
      { k: 'False shots against pace', v: falsePct(vsPace), u: '%', sub: played(vsPace).length + ' balls played' },
      { k: 'False shots against spin', v: falsePct(vsSpin), u: '%', sub: played(vsSpin).length + ' balls played' },
      { k: 'Left alone', v: pct(fv.filter(function (e) { return e.outcome === 'left'; }).length, fv.length), u: '%', sub: 'of balls faced' }
    ] }];
  document.getElementById('unitNote').textContent = 'N04 · the speed bars are the unit’s average in each of the 12 camp sessions';
  document.getElementById('units').innerHTML = units.map(function (u) {
    return '<div class="card span-4 stack"><div class="toolbar"><div><div class="row-title">' + u.label + '</div><div class="row-sub">' + u.n + '</div></div></div>' +
      '<div class="sq-metrics">' + u.m.map(function (m) {
        return '<div class="sq-metric"><span class="sq-mk">' + m.k + '</span><span class="sq-mv"><b>' + m.v + '</b>' + m.u + (m.spark || '') + '</span><span class="sq-ms">' + m.sub + '</span></div>';
      }).join('') + '</div></div>';
  }).join('');

  /* ---- The session plan, block by block --------------------------------------------------------- */
  var TESTED = { 'Block 1': 'Length with the new ball', 'Block 2': 'Control and variations', 'Block 3': 'Yorkers and slower balls under pressure' };
  var bb = balls(bowlers);
  document.querySelector('#blocks tbody').innerHTML = ['Block 1', 'Block 2', 'Block 3'].map(function (k) {
    var ev = bb.filter(function (e) { return e.plan === k; }), quick = ev.filter(function (e) { return e.p.role === 'pace' && e.vals && e.vals.pace; });
    var net = S.nets.filter(function (n) { return n.block.indexOf(k) === 0; })[0];
    return '<tr><td><div class="row-title">' + (net ? net.block : k) + '</div></td><td class="muted">' + TESTED[k] + '</td>' +
      '<td class="num">' + ev.length + '</td><td class="num">' + (quick.length ? mean(quick.map(function (e) { return e.vals.pace; })).toFixed(1) + ' km/h' : '—') + '</td>' +
      '<td class="num">' + pct(ev.filter(function (e) { return e.length === 'g'; }).length, ev.length) + '%</td>' +
      '<td class="num">' + pct(ev.filter(function (e) { return e.length === 'f' || e.length === 'y'; }).length, ev.length) + '%</td>' +
      '<td class="num">' + falsePct(ev) + '%</td></tr>';
  }).join('');
})();
