/* ============================================================================
   Who needs a look · shared by Squad, Players and Sessions
   ----------------------------------------------------------------------------
   One status per player (outside his own range > to watch > within), ONE
   headline per player (the number and his usual range), what to do about it,
   and how many more things are on his page. Every page says it the same way,
   and red is kept for "outside his range" only.

   BioAttention.all()          → [{ p, secs, load, status, lead, more }] for every player
   BioAttention.need()         → the players who need a look, worst first
   BioAttention.status(p)      → 'outside' | 'watch' | 'normal'
   BioAttention.mark(status)   → the status tag (red badge · neutral pill · quiet text)
   BioAttention.what(x)        → "Front knee at landing: <b>152°</b> · his usual 156–160°"
   BioAttention.row(x)         → one clickable row (.fl-row), clip or load number on the left
   ============================================================================ */
window.BioAttention = (function () {
  var B = window.BIO, U = window.BioUI, Fd = window.BioFindings, F = window.MeridianFormat;
  var RANKS = { outside: 2, watch: 1, normal: 0 };
  var NEXT = {                                       // what to do, by the headline measure
    front_knee: 'Watch his front-knee landing late in the spell, with the bowling coach',
    separation: 'Review his hip and shoulder timing with the bowling coach',
    shoulder_twist: 'Review his hip and shoulder timing with the bowling coach',
    pace: 'Check whether his speed drops late in the spell',
    rel_width: 'Check his release line with the bowling coach',
    runup: 'Check his run-up rhythm in the next nets',
    foot_across: 'Review his false shots against right-arm pace with the batting coach',
    head_off_line: 'Review his head position at contact with the batting coach',
    head_drift: 'Review his head position at contact with the batting coach',
    first_move: 'Check his trigger against 140+ in the next nets',
    landing_lr: 'Watch it in the next running drill and tell the physio if it stays',
    contact_lr: 'Watch it in the next running drill and tell the physio if it stays',
    load: 'Plan a lighter next session'
  };
  var cache = null;

  function build(p) {
    var secs = Fd.forPlayer(p), load = B.bowlingLoad(p);
    var levels = secs.map(function (s) { return s.level; }).concat(load ? [load.level] : []);
    var status = levels.indexOf('outside') > -1 ? 'outside' : levels.indexOf('watch') > -1 ? 'watch' : 'normal';
    var items = secs.filter(function (s) { return s.level !== 'normal' && s.id !== 'session' && s.clip && s.clip.key; }).map(function (s) {
      var c = s.clip, r = B.profile(p, c.area).filter(function (x) { return x.def.key === c.key; })[0];
      return r ? { sec: s, key: c.key, level: s.level, row: r, v: r.events[c.i] } : null;
    }).filter(Boolean);
    if (load && load.level !== 'normal') items.push({ key: 'load', level: load.level });
    // the first thing outside his range, in the reports' order; else load; else the first to watch
    var lead = items.filter(function (x) { return x.level === 'outside'; })[0] ||
               items.filter(function (x) { return x.key === 'load'; })[0] || items[0] || null;
    var more = 0;
    if (lead) {
      var keys = items.filter(function (x) { return x.key !== lead.key && !(lead.key === 'load' && x.sec && x.sec.id === 'workload'); })   // workload only restates the load
        .map(function (x) { return x.key; });
      more = keys.filter(function (k, i, a) { return a.indexOf(k) === i; }).length;
    }
    return { p: p, secs: secs, load: load, status: status, lead: lead, more: more };
  }
  function all() { return cache || (cache = B.players.map(build)); }
  function need() {
    return all().filter(function (x) { return x.status !== 'normal'; }).sort(function (a, b) {
      return RANKS[b.status] - RANKS[a.status] || (b.load ? b.load.ratio : 0) - (a.load ? a.load.ratio : 0) || a.p.code.localeCompare(b.p.code);
    });
  }
  function of(p) { return all().filter(function (x) { return x.p.id === p.id; })[0]; }

  function mark(status, short) { return U.tag(status, { short: short }); }
  function what(x, plain) {
    var l = x.lead; if (!l) return '';
    if (l.key === 'load') return 'Bowling load up: <b>' + x.load.ratio.toFixed(2) + '</b> × his usual' + (plain ? '' : ' <span class="soft">· last 7 days against the last 28</span>');
    var d = l.row.def;
    return d.label + ': <b>' + U.val(l.v, d.unit, d.dp) + '</b> <span class="soft">· his usual ' + U.rangeText(l.row.range, d.unit, d.dp) + '</span>';
  }
  function hrefOf(x) {
    var l = x.lead; if (!l) return U.playerUrl(x.p.id);
    if (l.key === 'load') return U.playerUrl(x.p.id) + '&s=workload';
    var c = l.sec.clip; return U.playerUrl(x.p.id) + '&s=' + l.sec.id + '&area=' + c.area + '&i=' + c.i + '&m=' + c.key;
  }
  function row(x) {
    var l = x.lead, p = x.p, media;
    if (l.key === 'load') media = '<span class="fl-num"><b>' + x.load.ratio.toFixed(2) + '</b><span>load 7:28</span></span>';
    else { var c = l.sec.clip; media = window.BioClip.thumb({ id: p.id, area: c.area, vs: 'pace', i: c.i, key: c.key, plain: true }); }
    return '<a class="fl-row" href="' + hrefOf(x) + '"><span class="fl-media">' + media + '</span>' +
      '<span class="fl-body"><span class="fl-who"><span class="row-title">' + p.name + '</span><span class="soft">' + F.join(p.code, B.roles[p.role]) + '</span></span>' +
        '<span class="fl-what">' + what(x) + '</span>' +
        '<span class="fl-do"><i class="ph ph-arrow-right"></i>' + (NEXT[l.key] || 'Open his page to review the clips') + '</span></span>' +
      '<span class="fl-end">' + mark(x.status) + (x.more ? '<span class="soft">+' + x.more + ' more on his page</span>' : '') + '</span>' +
      '<i class="ph ph-caret-right chev"></i></a>';
  }
  return { all: all, need: need, of: of, status: function (p) { return of(p).status; }, mark: mark, what: what, href: hrefOf, row: row, NEXT: NEXT, RANKS: RANKS };
})();
