/* Players · the squad list: every player by name, grouped by role, as sortable tables.
   Personal details (position, age, height, mass) live on his profile, not here.
   Selecting a player opens his profile (the whole camp), not the session. */
(function () {
  var F = MeridianFormat, B = window.BIO, S = B.session, U = window.BioUI, Fd = window.BioFindings, LEVEL = U.LEVEL;
  var val = U.val;

  var GROUPS = [{ v: 'bat', label: 'Batters', roles: ['batter', 'keeper'] }, { v: 'pace', label: 'Pace bowlers', roles: ['pace'] }, { v: 'spin', label: 'Spin bowlers', roles: ['spin'] }];
  var RANKS = { outside: 2, watch: 1, normal: 0 };

  var players = B.players.map(function (p) {
    var area = B.isBowler(p) ? 'bowling' : 'batting', rows = B.profile(p, area), ev = rows.meta, secs = Fd.forPlayer(p);
    var load = B.bowlingLoad(p), b = B.bioOf(p.id), base = B.baselineOf(p.id), att = B.attendanceOf(p.id);
    var look = window.BioAttention.of(p), status = look.status;   // same status and headline as Squad (attention.js)
    var played = ev.filter(function (e) { return e.outcome !== 'left'; });
    var pace = rows.filter(function (r) { return r.def.key === 'pace'; })[0];
    var latest = B.isBowler(p) ? ev.length + ' balls · ' + val(pace.current, 'km/h', 1)
                               : ev.length + ' faced · ' + Math.round(100 * played.filter(function (e) { return e.outcome === 'control'; }).length / played.length) + '% control';
    var faced = B.isBowler(p) ? null : B.facedPerSession(p.id);
    return Object.assign({}, p, { bio: b, base: base, att: att, look: look, load: load, status: status, latest: latest,
      group: GROUPS.filter(function (g) { return g.roles.indexOf(p.role) > -1; })[0].v,
      loadText: load ? load.ratio.toFixed(2) : String(faced.filter(function (v) { return v; }).slice(-4).reduce(function (s, v) { return s + v; }, 0)),
      loadSort: load ? load.ratio : -1 });
  });

  /* ---- Header + summary ------------------------------------------------------------ */
  document.getElementById('ctx').textContent = F.join(S.phase, S.title, F.date(S.date));
  document.getElementById('pageSub').textContent = players.length + ' players · the reports’ codes P01–P12 · select a player for his profile across the camp';
  document.getElementById('sumUnit').textContent = B.camp.length + ' sessions · ' + F.dateRange(B.camp[0].date, B.camp[B.camp.length - 1].date);
  document.getElementById('sumNote').textContent = 'A camp range needs ' + B.NORMAL_MIN + ' sessions';
  var count = function (f) { return players.filter(f).length; };
  document.getElementById('kpis').innerHTML = [
    { n: players.length, label: 'Players' },
    { n: count(function (p) { return p.status === 'outside'; }), label: 'Outside camp range', cls: 'bad' },
    { n: count(function (p) { return p.status === 'watch'; }), label: 'To watch', cls: 'warn' },
    { n: count(function (p) { return p.base.ready; }), label: 'Camp range set' },
    { n: count(function (p) { return p.bio.injuries.length; }), label: 'With injury history' },
    { n: count(function (p) { return p.att.every(Boolean); }), label: 'At every session' }
  ].map(function (k) { return '<div class="kpi ' + (k.cls || '') + '"><div class="kpi-num">' + F.num(k.n) + '</div><div class="kpi-label">' + k.label + '</div></div>'; }).join('');

  /* ---- Filters ---------------------------------------------------------------------- */
  var state = { group: 'all', norm: 'all', q: '' };
  var roster = document.getElementById('roster'), chipBox = document.getElementById('roleChips'), normDd = document.getElementById('normDd');
  chipBox.innerHTML = [{ v: 'all', label: 'All', n: players.length }].concat(GROUPS.map(function (g) { return { v: g.v, label: g.label, n: count(function (p) { return p.group === g.v; }) }; }))
    .map(function (c) { return '<button class="fchip" type="button" data-group="' + c.v + '">' + c.label + ' · ' + c.n + '</button>'; }).join('');
  function matches(p) {
    if (state.group !== 'all' && p.group !== state.group) return false;
    if (state.norm === 'ready' && !p.base.ready) return false;
    if (state.norm === 'forming' && p.base.ready) return false;
    if (state.norm === 'load' && !(p.load && p.load.level === 'watch')) return false;
    if (state.q && (p.name + ' ' + p.code).toLowerCase().indexOf(state.q) === -1) return false;
    return true;
  }

  /* ---- One table per role ------------------------------------------------------------------ */
  function row(p) {
    var st = window.BioAttention.mark(p.status);
    return '<tr class="clickable" data-player="' + p.id + '" tabindex="0">' +
      '<td data-sort="' + p.name + '"><div class="cell-player"><span class="pc-ava">' + p.code + '</span><div><span class="pc-name">' + p.name + '</span><span class="pc-sub">' + p.style + '</span></div></div></td>' +
      '<td data-sort="' + RANKS[p.status] + '">' + st + (p.status !== 'normal' && p.look.lead ? '<div class="pc-sub pl-why">' + window.BioAttention.what(p.look, true) + (p.look.more ? ' · +' + p.look.more + ' more' : '') + '</div>' : '') + '</td>' +
      '<td data-sort="' + p.base.sessions + '"><span class="att" data-tip="' + p.att.map(function (a, k) { return B.camp[k].label + (a ? '' : ' missed'); }).join(' · ') + '">' +
        p.att.map(function (a) { return '<i class="' + (a ? 'on' : '') + '"></i>'; }).join('') + '</span><div class="pc-sub nowrap">' + p.base.sessions + ' of ' + p.att.length + (p.base.ready ? '' : ' · range forming') + '</div></td>' +
      '<td class="num" data-sort="' + p.loadSort + '">' + (p.load && p.load.level === 'watch' ? '<span class="fl-up">' + p.loadText + '<i class="ph ph-arrow-up"></i></span>' : p.loadText) + '</td>' +
      '<td>' + p.latest + '</td>' +
      '<td>' + (p.bio.injuries.length ? '<i class="ph ph-first-aid soft" data-tip="' + p.bio.injuries.map(function (x) { return x.what + ' · ' + x.when + ' · ' + x.status; }).join(' / ') + '"></i>' : '') + '</td>' +
      '<td class="col-act"><i class="ph ph-caret-right soft"></i></td></tr>';
  }
  function render() {
    var shown = 0;
    roster.innerHTML = GROUPS.map(function (g) {
      var list = players.filter(function (p) { return p.group === g.v && matches(p); })
        .sort(function (a, b) { return RANKS[b.status] - RANKS[a.status] || a.code.localeCompare(b.code); });
      shown += list.length;
      if (!list.length) return '';
      return '<div class="role-sec"><div class="sec-head"><h2 class="sec-title">' + g.label + '</h2><span class="soft">' + list.length + '</span></div>' +
        '<div class="table-wrap"><table class="dtable" data-sortable><thead><tr>' +
          '<th class="sortable">Player</th><th class="sortable">Status</th><th class="sortable">Camp attendance</th>' +
          '<th class="sortable num">' + (g.v === 'bat' ? 'Balls faced, last 4' : 'Bowling load 7:28') + '</th><th>Latest session · ' + S.id + '</th><th><span class="sr">Injury</span></th><th class="col-act"></th>' +
        '</tr></thead><tbody>' + list.map(row).join('') + '</tbody></table></div></div>';
    }).join('');
    if (!shown) roster.innerHTML = '<div class="card"><div class="empty"><span class="empty-ic"><i class="ph ph-magnifying-glass"></i></span><span class="empty-title">No players match</span>' +
      '<span class="empty-text">Try a different name or clear the filters.</span><div class="empty-act"><button class="btn sm" type="button" data-clear>Clear filters</button></div></div></div>';
    MeridianTable.init(roster);
    var filtered = state.group !== 'all' || state.norm !== 'all' || state.q;
    document.getElementById('resultCount').textContent = shown + (shown === 1 ? ' player' : ' players');
    document.getElementById('clearBtn').hidden = !filtered;
    [].forEach.call(chipBox.children, function (b) { var on = b.dataset.group === state.group; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
  }
  function clearFilters() { state = { group: 'all', norm: 'all', q: '' }; normDd.dropdown.value = 'all'; document.getElementById('q').value = ''; render(); }

  chipBox.addEventListener('click', function (e) { var b = e.target.closest('[data-group]'); if (b) { state.group = b.dataset.group; render(); } });
  normDd.addEventListener('change', function (e) { state.norm = e.detail.value; render(); });
  document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value.trim().toLowerCase(); render(); });
  document.getElementById('clearBtn').addEventListener('click', clearFilters);
  function openRow(e) {
    if (e.target.closest('[data-clear]')) { clearFilters(); return; }
    var r = e.target.closest('[data-player]'); if (r) location.href = U.playerUrl(r.dataset.player) + '&view=profile&from=players';
  }
  roster.addEventListener('click', openRow);
  roster.addEventListener('keydown', function (e) { if (e.key === 'Enter') openRow(e); });
  render();
})();
