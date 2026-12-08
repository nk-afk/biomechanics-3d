/* Sessions · the preseason camp session by session (the reports' D-27 … N04), with a drawer for each */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI, C = window.BioClip;
  var CAMP = B.camp, last = CAMP.length - 1;

  /* ---- per session: who was there, balls, flags --------------------------------------- */
  var hist = {}; B.players.forEach(function (p) { hist[p.id] = B.flagHistory(p.id); });
  var loads = {}; B.players.filter(B.isBowler).forEach(function (p) { loads[p.id] = B.bowlingLoad(p); });
  var A = window.BioAttention, need = A.need();   // N04: who needs a look, one per player, exactly as on Squad
  var outN = need.filter(function (x) { return x.status === 'outside'; }).length;

  var sessions = CAMP.map(function (c) {
    var there = B.players.filter(function (p) { return B.attendanceOf(p.id)[c.k]; });
    var bowled = Object.keys(loads).reduce(function (s, id) { var d = loads[id].days.filter(function (x) { return x.day === c.day; })[0]; return s + (d && B.attendanceOf(id)[c.k] ? d.balls : 0); }, 0);
    var batters = there.filter(function (p) { return !B.isBowler(p); }).length;
    var flaggedAt = function (k) { return B.players.filter(function (p) { return hist[p.id][k]; }); };
    var flags = flaggedAt(c.k).length, prevIds = c.k ? flaggedAt(c.k - 1).map(function (p) { return p.id; }) : [];
    var fresh = flaggedAt(c.k).filter(function (p) { return prevIds.indexOf(p.id) === -1; }).length;
    return Object.assign({}, c, { there: there, missed: B.players.filter(function (p) { return !B.attendanceOf(p.id)[c.k]; }),
      bowled: c.k === last ? B.players.filter(B.isBowler).reduce(function (s, p) { return s + B.eventsOf(p, 'bowling').length; }, 0) : bowled,
      faced: c.k === last ? batters * 48 : Math.round(bowled * 1.15), flags: c.k === last ? need.length : flags,
      fresh: c.k === last ? need.filter(function (x) { return prevIds.indexOf(x.p.id) === -1; }).length : fresh });
  });

  /* ---- Header -------------------------------------------------------------------------- */
  document.getElementById('ctx').textContent = F.join(S.phase, S.title, F.date(S.date));
  document.getElementById('pageSub').textContent = F.join(S.phase, CAMP.length + ' sessions', F.dateRange(CAMP[0].date, CAMP[last].date),
    CAMP.filter(function (c) { return c.type !== 'Nets'; }).length + ' match simulations', 'next: N05, ' + F.date('2027-03-12'));

  /* ---- Flags per session --------------------------------------------------------------- */
  var max = Math.max.apply(null, sessions.map(function (s) { return s.flags; }).concat(1));
  document.getElementById('chart').innerHTML = sessions.map(function (s) {
    return '<button class="bar' + (s.k === last ? ' active' : '') + '" type="button" data-k="' + s.k + '" data-tip="' + F.join(s.label, F.date(s.date), s.type, s.flags + (s.flags === 1 ? ' player' : ' players') + ' needed a look') + '">' +
      '<span class="bar-val">' + s.flags + '</span><span class="bar-col" style="height:' + Math.round(4 + s.flags / max * 170) + 'px"></span>' +
      '<span class="bar-lbl"><b>' + s.label + '</b>' + F.date(s.date, 'day').replace(/ \d{4}$/, '') + '</span></button>';
  }).join('');
  document.getElementById('chartNote').textContent = 'N04: ' + need.length + ' players' + (outN ? ' · ' + outN + ' outside their own range' : '');

  /* ---- Next session: what to look for, from the reports ---------------------------------- */
  document.getElementById('next').innerHTML =
    '<span class="eyebrow">Next session</span>' +
    '<div><h3 class="card-title">N05 · Nets</h3><div class="row-sub">' + F.join(F.date('2027-03-12'), '07:00–09:00', S.venue) + '</div></div>' +
    '<div class="blocks"><span class="pill outline">Block 1 · New ball</span><span class="pill outline">Block 2 · Middle overs</span><span class="pill outline">Block 3 · Death</span></div>' +
    '<div class="divider"></div><span class="eyebrow">Set up to confirm</span>' +
    '<div class="watch-list">' +
      '<a class="watch-row stacked" href="' + U.playerUrl('p02') + '&s=issue"><span class="row-title">Rohan Bhatia · P02</span><span class="row-sub">Two overs of right-arm pace from over the wicket, full on fourth stump. Pattern holds if his front foot lands 9 cm+ across and his head drifts 5 cm+.</span></a>' +
      '<a class="watch-row stacked" href="' + U.playerUrl('p07') + '&s=action"><span class="row-title">Kabir Sethi · P07</span><span class="row-sub">Bowl him at the death again after 30 balls. If his front knee and shoulder twist move again, it is the spell length, not the ball types.</span></a>' +
      '<a class="watch-row stacked" href="' + U.playerUrl('p09') + '&s=workload"><span class="row-title">Dev Malhotra · P09</span><span class="row-sub">Bowling load 7:28 at ' + loads.p09.ratio.toFixed(2) + '. Check his planned balls.</span></a>' +
    '</div>';

  /* ---- N04: who needed a look, one row per player (same as Squad) --------------------------- */
  function needList() { return '<div class="card fl-list">' + need.map(A.row).join('') + '</div>'; }
  document.getElementById('reelTitle').textContent = 'N04 · needs a look';
  document.getElementById('reelNote').textContent = need.length + ' players · one thing each, the rest is on their page';
  document.getElementById('reel').innerHTML = needList();
  C.mount(document.getElementById('reel'));

  /* ---- All sessions ---------------------------------------------------------------------------- */
  var tb = document.querySelector('#sessTable tbody');
  tb.innerHTML = sessions.slice().reverse().map(function (s) {
    return '<tr class="clickable" data-k="' + s.k + '" tabindex="0">' +
      '<td data-sort="' + s.k + '"><div class="row-title">' + s.label + (s.k === last ? ' <span class="pill outline">Latest</span>' : '') + '</div><div class="row-sub">' + (s.k === last ? S.title : s.type + ' session') + '</div></td>' +
      '<td data-sort="' + s.date + '">' + F.date(s.date) + '</td><td>' + s.type + '</td>' +
      '<td class="num">' + s.there.length + ' of ' + B.players.length + '</td>' +
      '<td class="num" data-sort="' + s.bowled + '">' + F.num(s.bowled) + '</td>' +
      '<td class="num" data-sort="' + s.faced + '">' + F.num(s.faced) + '</td>' +
      '<td class="num" data-sort="' + s.flags + '">' + s.flags + (s.fresh ? ' <span class="soft">· ' + s.fresh + ' new</span>' : '') + '</td>' +
      '<td class="col-act"><i class="ph ph-caret-right soft"></i></td></tr>';
  }).join('');

  function open(k) {
    var s = sessions[k], isLast = k === last;
    document.getElementById('drwTitle').innerHTML = (isLast ? S.title : s.label + ' · ' + s.type) + '<span class="drw-sub">' + F.join(F.date(s.date, 'long'), isLast ? S.time : null) + '</span>';
    var flaggedNow = isLast ? need : B.players.filter(function (p) { return hist[p.id][k]; }).map(function (p) { return { p: p, f: B.flagsFor(p.id).filter(function (f) { return f.key === 'first_move'; })[0] }; });
    document.getElementById('drwBody').innerHTML =
      '<div class="kpis"><div class="kpi"><div class="kpi-num">' + s.there.length + '</div><div class="kpi-label">Players</div></div>' +
        '<div class="kpi"><div class="kpi-num">' + F.num(s.bowled) + '</div><div class="kpi-label">Balls bowled</div></div>' +
        '<div class="kpi"><div class="kpi-num">' + s.flags + '</div><div class="kpi-label">Needed a look</div></div></div>' +
      (isLast ? '<div class="stack"><span class="eyebrow">Conditions</span><div class="glance-cond"><span><i class="ph ph-map-pin"></i>' + S.venue + '</span><span><i class="ph ph-sun"></i>' + S.weather + '</span>' +
        S.nets.map(function (n) { return '<span><i class="ph ph-rectangle"></i>' + n.id + ' · ' + n.block + ' · ' + n.pitch + '</span>'; }).join('') + '<span><i class="ph ph-video-camera"></i>' + S.coverage + '</span></div></div>' : '') +
      '<div class="stack"><span class="eyebrow">Needed a look</span>' +
        (isLast ? needList() :
         flaggedNow.length ? '<div class="drw-list">' + flaggedNow.map(function (x) {
           return '<a class="list-row" href="' + U.playerUrl(x.p.id) + '&s=quick"><span class="avatar">' + x.p.code + '</span><div class="grow"><div class="row-title">' + x.p.name + '</div><div class="row-sub">' + x.f.marker + '</div></div>' + A.mark('watch') + '<i class="ph ph-caret-right chev"></i></a>';
         }).join('') + '</div><p class="chart-note">Clips are kept for the latest session in this sample.</p>' :
         '<div class="empty sm"><span class="empty-ic"><i class="ph ph-check-circle"></i></span><span class="empty-title">Nobody needed a look</span><span class="empty-text">Every measure was inside each player’s camp range.</span></div>') + '</div>' +
      '<div class="stack"><span class="eyebrow">Missed</span><p class="row-sub">' + (s.missed.length ? s.missed.map(function (p) { return p.code + ' ' + p.name; }).join(', ') : 'Everyone was there') + '</p></div>';
    document.getElementById('drwFoot').innerHTML = isLast
      ? '<button class="btn ghost" type="button" data-close>Close</button><a class="btn primary" href="index.html"><i class="ph ph-users-three"></i>Open squad view</a>'
      : '<span class="soft drw-note">The squad view shows the latest session</span><button class="btn ghost" type="button" data-close>Close</button>';
    MeridianDialog.open('sessDrawer');
    C.mount(document.getElementById('drwBody'));
  }
  function fromEvent(e) { var t = e.target.closest('[data-k]'); return t ? +t.dataset.k : null; }
  document.getElementById('chart').addEventListener('click', function (e) { var k = fromEvent(e); if (k !== null) open(k); });
  tb.addEventListener('click', function (e) { var k = fromEvent(e); if (k !== null) open(k); });
  tb.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var k = fromEvent(e); if (k !== null) open(k); } });
  var q = new URLSearchParams(location.search).get('s');
  if (q) { var hit = CAMP.filter(function (c) { return c.label === q; })[0]; if (hit) open(hit.k); }
})();
