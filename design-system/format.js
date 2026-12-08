/* ============================================================================
   MERIDIAN DESIGN SYSTEM · FORMAT
   ----------------------------------------------------------------------------
   Include once:  <script src="design-system/format.js"></script>
   Every date, time, number and unit on screen goes through these, so the whole
   product writes them the same way (see "Content & formatting" in styleguide.html).

     MeridianFormat.date('2026-11-25')            → "Wed 25 Nov"
     MeridianFormat.date(d, 'long')               → "Wednesday 25 November"
     MeridianFormat.date(d, 'day')                → "25 Nov"            (no weekday — tight spaces, ranges)
     MeridianFormat.date(d, 'relative')           → "Today" / "Yesterday" / "Tomorrow" / "Wed 25 Nov"
     MeridianFormat.dateRange(a, b)               → "23–29 Nov" / "28 Nov – 4 Dec"
     MeridianFormat.time(d)                       → "09:30"          (24-hour)
     MeridianFormat.timeRange(a, b)               → "09:30–10:45"
     MeridianFormat.clock(28.3)                   → "00:28"          (clip position / length)
     MeridianFormat.minutes(75)                   → "1 h 15 min"     ("45 min" under an hour)
     MeridianFormat.num(1240.5)                   → "1,241"          ({dp:1} → "1,240.5")
     MeridianFormat.pct(8.46, {dp:1})             → "8.5%"           ({sign:true} → "+8.5%")
     MeridianFormat.unit(62, 'm/min')             → "62 m/min"       (space before every unit but %)
     MeridianFormat.delta(-8, '%')                → "−8%"            (true minus sign, + for gains)
     MeridianFormat.player(3)                     → "Player 03"      ·  MeridianFormat.shirt(3) → "#03"
     MeridianFormat.join('Midfielder', '#03', …)  → "Midfielder · #03 · …"   (skips empty parts)
   Missing / null / NaN values always come back as "—" (em dash), never 0 or "N/A".
   Dates: Date objects or "YYYY-MM-DD" strings (read as local dates, not UTC).
   ============================================================================ */
(function () {
  var DASH = '—', MINUS = '−', EN = '–';
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function missing(v) { return v === null || v === undefined || v === '' || (typeof v === 'number' && !isFinite(v)); }
  function toDate(d) {
    if (missing(d)) return null;
    if (d instanceof Date) return isNaN(d) ? null : d;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d));
    var x = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(d);
    return isNaN(x) ? null : x;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function yearSuffix(x) { return x.getFullYear() !== new Date().getFullYear() ? ' ' + x.getFullYear() : ''; }

  function date(d, style) {
    var x = toDate(d); if (!x) return DASH;
    if (style === 'relative') {
      var t = new Date(); t.setHours(0, 0, 0, 0);
      var diff = Math.round((new Date(x.getFullYear(), x.getMonth(), x.getDate()) - t) / 864e5);
      if (diff === 0) return 'Today'; if (diff === -1) return 'Yesterday'; if (diff === 1) return 'Tomorrow';
    }
    if (style === 'long') return DAYS[x.getDay()] + ' ' + x.getDate() + ' ' + MONTHS[x.getMonth()] + yearSuffix(x);
    if (style === 'day') return x.getDate() + ' ' + MONTHS[x.getMonth()].slice(0, 3) + yearSuffix(x);   // "25 Nov"
    return DAYS[x.getDay()].slice(0, 3) + ' ' + x.getDate() + ' ' + MONTHS[x.getMonth()].slice(0, 3) + yearSuffix(x);
  }
  function dateRange(a, b) {
    var x = toDate(a), y = toDate(b); if (!x || !y) return DASH;
    if (x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear()) return x.getDate() + EN + y.getDate() + ' ' + MONTHS[y.getMonth()].slice(0, 3) + yearSuffix(y);
    return date(x, 'day') + ' ' + EN + ' ' + date(y, 'day');
  }
  function time(d) { var x = toDate(d); return x ? pad(x.getHours()) + ':' + pad(x.getMinutes()) : DASH; }
  function timeRange(a, b) { var x = time(a), y = time(b); return x === DASH || y === DASH ? DASH : x + EN + y; }
  function clock(sec) {
    if (missing(sec)) return DASH; sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return h ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
  }
  function minutes(min) {
    if (missing(min)) return DASH; min = Math.round(min);
    if (min < 60) return min + ' min';
    var h = Math.floor(min / 60), m = min % 60;
    return h + ' h' + (m ? ' ' + m + ' min' : '');
  }
  function num(n, o) {
    if (missing(n)) return DASH; o = o || {};
    var dp = o.dp || 0, s = Math.abs(n).toFixed(dp).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var out = s.join('.'), neg = n < 0 && Number(out.replace(/,/g, '')) !== 0;
    return (neg ? MINUS : (o.sign && n > 0 ? '+' : '')) + out;
  }
  function pct(n, o) { return missing(n) ? DASH : num(n, o) + '%'; }
  function unit(n, u, o) { if (missing(n)) return DASH; return u === '%' ? pct(n, o) : num(n, o) + (u ? ' ' + u : ''); }
  function delta(n, u, o) { o = Object.assign({}, o || {}, { sign: true }); return unit(n, u, o); }
  function player(n) { return missing(n) ? DASH : 'Player ' + pad(+n); }
  function shirt(n) { return missing(n) ? DASH : '#' + pad(+n); }
  function join() { return Array.prototype.filter.call(arguments, function (p) { return !missing(p) && p !== DASH; }).join(' · '); }

  window.MeridianFormat = { date: date, dateRange: dateRange, time: time, timeRange: timeRange, clock: clock, minutes: minutes,
    num: num, pct: pct, unit: unit, delta: delta, player: player, shirt: shirt, join: join, MISSING: DASH };
})();
