/* ============================================================================
   Player profile · the whole player across the camp (not one session)
   ----------------------------------------------------------------------------
   Who he is · where he stands in every area · how his key measures moved session
   by session (D-27 → N04) against his camp range · load · his latest session.
   Video is one part of it: the latest-session clips, which open the N04 view.

   BioProfile.render(el, player, { open(sectionId) })
   ============================================================================ */
window.BioProfile = (function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI, C = window.BioClip, Ch = window.BioCharts, Fd = window.BioFindings, LEVEL = U.LEVEL;
  var val = U.val;

  function badge(level, normalText) {
    return U.tag(level);
  }
  function fact(k, v) { return '<div class="pf-fact"><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }

  function render(el, p) {
    var b = B.bioOf(p.id), att = B.attendanceOf(p.id), base = B.baselineOf(p.id), secs = Fd.forPlayer(p);
    var main = B.isBowler(p) ? 'bowling' : 'batting', rows = B.profile(p, main), ev = rows.meta;
    var load = B.bowlingLoad(p), run = B.runningLoad(p);
    var sec = function (id) { return secs.filter(function (s) { return s.id === id; })[0]; };

    /* ---- 1 · Who he is ----------------------------------------------------------------- */
    var who = '<div class="card span-4 stack pf-who">' +
      '<div class="pf-id"><span class="pf-ava">' + p.code + '</span><div><div class="pf-name">' + p.name + '</div><div class="row-sub">' + F.join(B.roles[p.role], p.style) + '</div></div></div>' +
      '<dl class="pf-facts">' +
        fact('Position', b.position) + fact('Age', b.age) + fact('Height', b.height + ' cm') + fact('Body mass', b.mass + ' kg') +
        (B.isBowler(p) ? fact('Bowling arm', p.hand === 'L' ? 'Left' : 'Right') : fact('Bats', p.hand === 'L' ? 'Left-handed' : 'Right-handed')) +
        fact('Joined camp', F.date(b.joined)) + (b.overseas ? fact('Squad', 'Overseas') : '') +
      '</dl>' +
      '<div class="divider"></div>' +
      '<div class="stack tight"><span class="eyebrow">Camp attendance</span>' +
        '<div class="pf-att">' + att.map(function (a, k) { return '<i class="' + (a ? 'on' : '') + '" data-tip="' + B.camp[k].label + ' · ' + F.date(B.camp[k].date, 'day') + (a ? '' : ' · missed') + '"></i>'; }).join('') + '</div>' +
        '<span class="row-sub">' + base.sessions + ' of ' + att.length + ' sessions · ' + (base.ready ? 'camp range set' : 'camp range still forming (' + base.sessions + ' of ' + base.need + ')') + '</span></div>' +
      '<div class="divider"></div>' +
      '<div class="stack tight"><span class="eyebrow">Injury history</span>' +
        (b.injuries.length ? b.injuries.map(function (x) { return '<div class="pf-inj"><i class="ph ph-first-aid"></i><div><div class="row-title">' + x.what + '</div><div class="row-sub">' + F.join(x.when, x.status) + '</div></div></div>'; }).join('')
          : '<span class="row-sub">Nothing recorded</span>') + '</div>' +
      '<p class="chart-note">Height and body mass feed the load estimates.</p>' +
    '</div>';

    /* ---- 2 · Where he stands -------------------------------------------------------------- */
    var standIds = B.isBowler(p) ? ['action', 'workload', 'running', 'fielding'] : ['technique', 'session', 'running', 'fielding'];
    var stand = '<div class="card"><div class="chart-head"><span class="eyebrow">Where he stands<span class="chart-unit">against his own camp range</span></span></div><div class="pf-stand">' +
      standIds.map(sec).filter(Boolean).map(function (s) {
        var icon = s.area === 'running' ? 'ph-person-simple-run' : s.area === 'fielding' ? 'ph-hand-grabbing' : s.id === 'workload' ? 'ph-chart-bar' : B.areas[s.area].icon;
        var name = s.id === 'workload' ? 'Bowling load' : s.id === 'action' ? 'Bowling action' : s.id === 'technique' ? 'Batting technique' : s.id === 'session' ? 'Batting outcomes' : s.tab;
        return '<button class="list-row pf-area" type="button" data-open="' + s.id + '"><span class="avatar area-ic"><i class="ph ' + icon + '"></i></span>' +
          '<div class="grow"><div class="row-title">' + name + '</div><div class="row-sub">' + s.a + '</div></div>' + badge(s.level) + '<i class="ph ph-caret-right chev"></i></button>';
      }).join('') + '</div></div>';

    /* ---- 3 · Latest session ------------------------------------------------------------------ */
    var played = ev.filter(function (e) { return e.outcome !== 'left'; }), fs = ev.filter(function (e) { return e.outcome === 'false'; }).length;
    var pace = rows.filter(function (r) { return r.def.key === 'pace'; })[0];
    var kp = B.isBowler(p)
      ? [{ n: ev.length, label: 'Balls bowled' }, { n: val(pace.current, '', 1).trim(), label: 'km/h, pace balls' }, { n: fs + ' of ' + played.length, label: 'False shots drawn' }]
      : [{ n: ev.length, label: 'Balls faced' }, { n: Math.round(100 * played.filter(function (e) { return e.outcome === 'control'; }).length / played.length) + '%', label: 'Control' }, { n: fs, label: 'False shots' }];
    var top = secs.filter(function (s) { return s.level !== 'normal' && s.id !== 'session'; }).sort(function (a, b) { return B.RANK[b.level] - B.RANK[a.level]; }).slice(0, 3);
    if (!top.length) top = secs.slice(0, 1);
    var latest = '<div class="card stack"><div class="toolbar"><div><span class="eyebrow">Latest session</span><div class="row-title">' + F.join(S.title, F.date(S.date)) + '</div></div>' +
      '<button class="btn sm" type="button" data-open="' + top[0].id + '"><i class="ph ph-play"></i>Open N04 findings</button></div>' +
      '<div class="kpis">' + kp.map(function (k) { return '<div class="kpi"><div class="kpi-num">' + k.n + '</div><div class="kpi-label">' + k.label + '</div></div>'; }).join('') + '</div>' +
      '<div class="grid pf-clips">' + top.map(function (s) {
        var c = s.clip, lv = LEVEL[s.level];
        return '<div class="span-4">' + C.thumb({ id: p.id, area: c.area, vs: 'pace', i: c.i, key: c.key, button: true, title: s.tab, tag: U.dot(s.level),
          meta: s.q, label: s.q }).replace('data-clip ', 'data-clip data-open="' + s.id + '" ') + '</div>';
      }).join('') + '</div></div>';

    /* ---- 4 · Across the camp: key measures session by session --------------------------------- */
    var keys = rows.filter(function (r) { return r.level !== 'normal'; }).concat(rows.filter(function (r) { return r.level === 'normal' && r.def.head; }))
      .filter(function (r, i, a) { return a.indexOf(r) === i; }).slice(0, 6);
    var labels = B.camp.map(function (c) { return c.label; });
    var trends = keys.map(function (r) {
      var d = r.def, vals = r.trend.slice(), lab = labels.slice(), cls = vals.map(function (v) { return v !== null && (v < r.range[0] || v > r.range[1]) ? 'out' : 't-stock'; });
      if (r.last12 !== null && r.last12 !== undefined) { vals.push(r.last12); lab.push('N04 · last 12'); cls.push(r.last12 < r.range[0] || r.last12 > r.range[1] ? 'out' : 't-stock'); }
      var lv = r.level;
      return '<button class="card span-6 pf-trend" type="button" data-key="' + d.key + '">' +
        '<div class="chart-head"><span class="eyebrow">' + d.label + '<span class="chart-unit">' + d.unit + (d.testing ? ' · in testing' : '') + '</span></span>' + (lv !== 'normal' ? U.dot(lv) : '') + '</div>' +
        '<div class="pf-now"><b>' + val(r.current, d.unit, d.dp) + '</b><span class="soft">N04 session' + (r.last12 !== null && r.last12 !== undefined ? ' · last 12: ' + val(r.last12, d.unit, d.dp) : '') + ' · camp range ' + U.rangeText(r.range, d.unit, d.dp) + '</span></div>' +
        Ch.points({ values: vals, labels: lab, cls: cls, range: r.range, unit: d.unit, dp: d.dp, big: true, height: 110,
          axis: lab.map(function (t, i) { return { at: i, text: i % 3 === 0 || i >= lab.length - 1 ? t.replace('N04 · last 12', 'L12') : '' }; }) }) +
      '</button>';
    }).join('');

    /* ---- 5 · Load ------------------------------------------------------------------------------- */
    var runs = B.runPerSession(p.id);
    var runVals = runs.map(function (v) { return v; }), runMax = Math.max.apply(null, runVals.filter(function (v) { return v; }));
    var runChart = '<div class="barchart pf-bars">' + runs.map(function (v, k) {
      return '<div class="bar' + (k === runs.length - 1 ? ' active' : '') + (v === null ? ' nodata' : '') + '" data-tip="' + B.camp[k].label + ' · ' + (v === null ? 'missed' : F.num(v) + ' m') + '">' +
        '<span class="bar-val">' + (v === null ? '—' : (v / 1000).toFixed(1)) + '</span><span class="bar-col" style="height:' + (v === null ? 0 : Math.round(v / runMax * 90)) + 'px"></span><span class="bar-lbl"><b>' + B.camp[k].label + '</b></span></div>';
    }).join('') + '</div>';
    var loadCard;
    if (load) {
      loadCard = '<div class="card span-8"><div class="chart-head"><span class="eyebrow">Balls per day<span class="chart-unit">last 28 days</span></span>' +
        '<span class="soft">7-day ' + load.sevenDay + ' · 28-day weekly average ' + load.avg28 + '</span></div>' + Ch.days({ days: load.days }) + '</div>' +
        '<div class="card span-4 stack"><span class="eyebrow">Bowling load</span><div class="kpis kpis-2x2">' +
          '<div class="kpi' + (load.level === 'watch' ? ' warn' : '') + '"><div class="kpi-num">' + load.ratio.toFixed(2) + '</div><div class="kpi-label">7:28</div></div>' +
          '<div class="kpi"><div class="kpi-num">' + load.sevenDay + '</div><div class="kpi-label">7-day balls</div></div>' +
          '<div class="kpi"><div class="kpi-num">' + load.weeks.join(' · ') + '</div><div class="kpi-label">By week</div></div>' +
          '<div class="kpi"><div class="kpi-num">' + load.maxEffort + '</div><div class="kpi-label">Max-effort balls today</div></div></div>' +
        '<p class="chart-note">7:28 is descriptive, not a risk model.</p></div>';
    } else {
      var faced = B.facedPerSession(p.id), fMax = Math.max.apply(null, faced.filter(function (v) { return v; }));
      loadCard = '<div class="card span-8"><div class="chart-head"><span class="eyebrow">Balls faced per session<span class="chart-unit">camp</span></span><span class="soft">' +
        faced.filter(function (v) { return v; }).reduce(function (s, v) { return s + v; }, 0) + ' across the camp</span></div><div class="barchart pf-bars">' +
        faced.map(function (v, k) {
          return '<div class="bar' + (k === faced.length - 1 ? ' active' : '') + (v === null ? ' nodata' : '') + '" data-tip="' + B.camp[k].label + ' · ' + (v === null ? 'missed' : v + ' balls') + '">' +
            '<span class="bar-val">' + (v === null ? '—' : v) + '</span><span class="bar-col" style="height:' + (v === null ? 0 : Math.round(v / fMax * 90)) + 'px"></span><span class="bar-lbl"><b>' + B.camp[k].label + '</b></span></div>';
        }).join('') + '</div></div>' +
        '<div class="card span-4 stack"><span class="eyebrow">Batting load</span><div class="kpis kpis-2x2">' +
          '<div class="kpi"><div class="kpi-num">' + faced[faced.length - 1] + '</div><div class="kpi-label">Balls faced, N04</div></div>' +
          '<div class="kpi"><div class="kpi-num">' + Math.round(B.mean(faced)) + '</div><div class="kpi-label">Camp average</div></div></div></div>';
    }
    var runCard = '<div class="card span-8"><div class="chart-head"><span class="eyebrow">Running distance per session<span class="chart-unit">km</span></span><span class="soft">Match simulations run longer</span></div>' + runChart + '</div>' +
      '<div class="card span-4 stack"><span class="eyebrow">Running load · N04 ' + U.testing() + '</span><div class="kpis kpis-2x2">' +
        '<div class="kpi"><div class="kpi-num">' + F.num(run.distance) + '</div><div class="kpi-label">Distance, m</div></div>' +
        '<div class="kpi"><div class="kpi-num">' + run.hsr + '</div><div class="kpi-label">High-speed, m</div></div>' +
        '<div class="kpi"><div class="kpi-num">' + run.sprints + '</div><div class="kpi-label">Sprints</div></div>' +
        '<div class="kpi"><div class="kpi-num">' + run.topSpeed + '</div><div class="kpi-label">Top speed, km/h</div></div></div>' +
      '<p class="chart-note">Checked against Catapult in the camps before it goes live.</p></div>';

    el.innerHTML =
      '<section class="page-section"><div class="grid">' + who + '<div class="span-8 col">' + stand + latest + '</div></div></section>' +
      '<section class="page-section"><div class="sec-head"><h2 class="sec-title">Across the camp</h2><span class="soft">Session averages, D-27 to N04, against his camp range' + (rows.some(function (r) { return r.last12 !== null && r.last12 !== undefined; }) ? ' · the last point is his last 12 balls today' : '') + ' · select one to see it on the figure</span></div>' +
        '<div class="grid">' + trends + '</div></section>' +
      '<section class="page-section"><div class="sec-head"><h2 class="sec-title">Load</h2><span class="soft">' + (load ? 'Bowling, then running' : 'Batting, then running') + '</span></div>' +
        '<div class="grid">' + loadCard + runCard + '</div></section>';
    C.mount(el);
  }
  return { render: render };
})();
