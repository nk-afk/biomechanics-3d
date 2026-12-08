/* ============================================================================
   Findings · the reports' pages as dashboard sections
   ----------------------------------------------------------------------------
   Every section follows the reports' pattern:
     question → one-line answer → evidence (camera-tagged) → insight →
     for the coach → limits · "In testing" where the measure is still being
     baselined · the clip that shows it.
   P07 (Bowler Report 2.1–2.8) and P02 (Batter Report 3.1–3.7) are written from
   the reports. Every other player gets the same sections, generated from their
   own data. Running and fielding come from the RR doc's scope.

   BioFindings.forPlayer(p) → [section]
   section: { id, tab, no, q, a, level, cams, testing, insight, coach, limits, foot,
              clip: { area, i, key }, body(ctx) → HTML }
   ============================================================================ */
window.BioFindings = (function () {
  var F = MeridianFormat, B = window.BIO, U = window.BioUI, C = window.BioCharts, S = B.session;
  var val = U.val, CAM = B.CAM;

  /* ---- small builders ----------------------------------------------------------- */
  function cams(list) { return (list || []).map(function (c) { return '<span class="cam">' + c + '</span>'; }).join(''); }
  function block(title, camList, inner, note, extra) {
    return '<div class="rpt-block' + (extra ? ' ' + extra : '') + '"><div class="rpt-bhead"><span class="eyebrow">' + title + '</span><span class="cams">' + cams(camList) + '</span></div>' +
      inner + (note ? '<p class="chart-note">' + note + '</p>' : '') + '</div>';
  }
  function table(head, rows, o) {
    o = o || {};
    return '<div class="rpt-tablewrap"><table class="dtable compact rpt-table"><thead><tr>' + head.map(function (h, i) {
      return '<th' + ((o.num || []).indexOf(i) > -1 ? ' class="num"' : '') + '>' + h + '</th>';
    }).join('') + '</tr></thead><tbody>' + rows.map(function (r) {
      var rowCls = r.cls ? ' class="' + r.cls + '"' : '', cells = r.cells || r;
      return '<tr' + rowCls + (r.i !== undefined ? ' data-i="' + r.i + '"' : '') + (r.key ? ' data-key="' + r.key + '"' : '') + '>' + cells.map(function (c, i) {
        var cls = ((o.num || []).indexOf(i) > -1 ? 'num' : '') + (c && c.cls ? ' ' + c.cls : '');
        return '<td' + (cls.trim() ? ' class="' + cls.trim() + '"' : '') + '>' + (c && c.v !== undefined ? c.v : c === null || c === undefined ? F.MISSING : c) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';
  }
  function out(v, range, u, dp) { var o = v !== null && (v < range[0] || v > range[1]); return { v: val(v, u, dp), cls: o ? 'out-val' : '' }; }
  function kpis(list) {
    return '<div class="kpis rpt-kpis">' + list.map(function (k) {
      return '<div class="kpi ' + (k.cls || '') + '"><div class="kpi-num">' + k.n + '</div><div class="kpi-label">' + k.label + '</div>' + (k.sub ? '<div class="kpi-sub">' + k.sub + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function conditions(netIds) {
    var nets = S.nets.filter(function (n) { return !netIds || netIds.indexOf(n.id) > -1; });
    return '<div class="rpt-cond">' +
      '<span><i class="ph ph-map-pin"></i><b>Venue</b> ' + S.venue + ', ' + S.time + '</span>' +
      '<span><i class="ph ph-rectangle"></i><b>Pitch</b> ' + nets.map(function (n) { return n.id + ': ' + n.pitch; }).join(' · ') + '</span>' +
      '<span><i class="ph ph-sun"></i><b>Weather</b> ' + S.weather + '</span></div>' +
      '<p class="chart-note">Comparisons with his camp range use turf-net sessions only. Pitch, weather and venue are stored with every session.</p>';
  }
  function rowsOf(p, area) { var rows = B.profile(p, area), o = {}; rows.forEach(function (r) { o[r.def.key] = r; }); o._ev = rows.meta; o._rows = rows; return o; }
  function worstOf(r, filter) {
    var best = 0, score = -1;
    r.events.forEach(function (v, i) {
      if (v === null || (filter && !filter(i))) return;
      var d = v < r.range[0] ? r.range[0] - v : v > r.range[1] ? v - r.range[1] : 0, s = d * 1000 + Math.abs(v - r.usual);
      if (s > score) { score = s; best = i; }
    });
    return best;
  }
  function overMeans(ev, key, exclSlower) {
    var o = {};
    ev.forEach(function (e) { if (exclSlower && e.type === 'SL') return; var v = e.vals[key]; if (v === null || v === undefined) return; (o[e.over] = o[e.over] || []).push(v); });
    return Object.keys(o).map(function (k) { return B.round(B.mean(o[k]), 1); });
  }
  var TYPE_CLS = { S: 't-stock', SL: 't-slower', B: 't-bouncer', Y: 't-yorker', WY: 't-wide', V: 't-slower' };
  function typeLegend(types) {
    var names = { S: 'Stock', SL: 'Slower ball', B: 'Bouncer', Y: 'Yorker', WY: 'Wide yorker', V: 'Variation' };
    return '<div class="legend row rc-legend">' + types.map(function (t) { return '<span class="legend-item"><span class="rc-key ' + TYPE_CLS[t] + '"></span>' + names[t] + '</span>'; }).join('') + '</div>';
  }
  function overAxis(n) { var a = []; for (var o = 0; o < Math.ceil(n / 6); o++) a.push({ at: o * 6 + 2.5, text: 'Over ' + (o + 1) }); return a; }
  function overSeps(n) { var a = []; for (var o = 1; o < Math.ceil(n / 6); o++) a.push(o * 6); return a; }
  function ballSeries(ev, key, d, o) {
    var vals = ev.map(function (e) { return e.vals[key] === undefined ? null : e.vals[key]; });
    return C.points({ values: vals, labels: ev.map(function (e) { return e.label; }), tips: ev.map(function (e) { return e.typeLabel; }),
      cls: ev.map(function (e) { return TYPE_CLS[e.type] || ''; }), unit: d.unit, dp: d.dp, axis: overAxis(vals.length), seps: overSeps(vals.length),
      clickable: true, current: o && o.current, height: o && o.height || 130, range: o && o.range });
  }
  // second marker: the last 12 balls for bowlers, the ball angled across him for batters
  function rangeRowsOf(R, keys, o) {
    var last = o && o.second === 'Last 12';
    return C.rangeRows({ rows: keys.map(function (k) { return last ? Object.assign({}, R[k], { angled: R[k].last12 }) : R[k]; }), firstLabel: o && o.first, secondLabel: o && o.second });
  }

  /* ============================================================================
     P07 · Bowler Report 2.1–2.8
     ============================================================================ */
  var P07_ON_PLAN = ['4 in box', '1 in box', '2 in box', '2 at 8–10 m', '2 at 8–10 m', '1 yorker', '2 yorker'];
  var P07_BATTERS = ['P01', 'P01', 'P02', 'P05', 'P03 / P05', 'P04', 'P06'];
  function p07(p) {
    var R = rowsOf(p, 'bowling'), ev = R._ev, L = B.bowlingLoad(p), clipLate = function (k) { return { area: 'bowling', i: worstOf(R[k], function (i) { return i >= 30; }), key: k }; };
    return [
      { id: 'session', tab: 'Session', no: '2.1', q: 'What did he bowl, over by over?', level: 'outside', cams: [CAM.side, CAM.behind],
        a: '42 balls to plan, 7 false shots drawn and 1 possible dismissal. His last two overs stand out: shoulders twisting more than his camp normal and front leg bending more, with a slower run-up in his final over.',
        insight: 'His first five overs matched his camp normal: 135.9 km/h and shoulder twist inside his range. Overs 6 and 7 were the death block. His shoulder twist and front knee moved in both, and in over 7 his run-up slowed too.',
        coach: 'Action, Speed and Release show what changed in his action and release, and check whether it was the death-block ball types or how many balls he had already bowled.',
        foot: 'Right-arm fast. Bowled in Net 1 with P09, alternate overs. Batters faced: P01, P02, P03, P04, P05, P06.',
        clip: clipLate('front_knee'),
        body: function (ctx) {
          var overs = [1, 2, 3, 4, 5, 6, 7].map(function (o) { return ev.filter(function (e) { return e.over === o; }); });
          return kpis([{ n: '42', label: 'Balls bowled', sub: 'plan 42' }, { n: '136.1', label: 'km/h, pace balls', sub: 'camp top 143.5' },
                       { n: '7 of 37', label: 'False shots drawn', sub: 'of balls played' }, { n: '28.5°', label: 'Shoulder twist, last 12', sub: 'camp range 22–27°', cls: 'bad' }]) +
            conditions(['Net 1']) +
            block('Over by over', [CAM.side, CAM.behind], table(
              ['Over', 'Plan', 'Batters', 'Balls', 'Pace km/h', 'On plan', 'False shots', 'Shoulder twist °', 'Front knee °', 'Run-up m/s'],
              overs.map(function (o, k) {
                var pace = B.round(B.mean(o.filter(function (e) { return e.type !== 'SL'; }).map(function (e) { return e.vals.pace; })), 1);
                var tw = B.round(B.mean(o.map(function (e) { return e.vals.shoulder_twist; })), 1), kn = Math.round(B.mean(o.map(function (e) { return e.vals.front_knee; })));
                var ru = B.round(B.mean(o.filter(function (e) { return e.type !== 'SL'; }).map(function (e) { return e.vals.runup; })), 2);
                return { i: o[0].i, cells: ['Over ' + (k + 1), o[0].plan, P07_BATTERS[k], '<span class="mono">' + o.map(function (e) { return e.type; }).join(' ') + '</span>', val(pace, '', 1).trim(), P07_ON_PLAN[k],
                  o.filter(function (e) { return e.outcome === 'false'; }).length, out(tw, R.shoulder_twist.range, '', 1), out(kn, R.front_knee.range, '', 0), out(ru, R.runup.range, '', 2)] };
              }), { num: [4, 6, 7, 8, 9] }),
              'Balls: S stock, SL slower ball (off-cutter), B bouncer, Y yorker, WY wide yorker. Pace and run-up leave out slower balls. On plan: Block 1 good length in the corridor, Block 2 8–10 m, Block 3 0–2 m. Red: outside his camp range. Select an over to play its first ball.');
        } },

      { id: 'workload', tab: 'Workload', no: '2.2', q: 'How much has he bowled, and how did today fit the build?', level: 'normal', cams: [],
        a: '162 balls in the last 7 days against a 28-day weekly average of 116 (7:28 = 1.39). Today’s 42 matched the plan.',
        insight: 'His weekly balls rose from 83 to 162 across the camp, which is the planned build. Today’s 42 is in line with his last five sessions (36–43). The action change came in the last 12 of them.',
        limits: '7:28 is descriptive, not a risk model.',
        foot: 'Camp log: nets and match-simulation balls counted on video. Build-up balls and throwdowns are excluded.',
        clip: clipLate('front_knee'),
        body: function () {
          return kpis([{ n: L.sevenDay, label: '7-day balls' }, { n: L.avg28, label: '28-day weekly average' }, { n: L.ratio.toFixed(2), label: '7:28, uncoupled' }, { n: '10 of 42', label: 'Max-effort balls today', sub: '≥95% of camp top speed' }]) +
            '<div class="rpt-two">' + block('Balls per day, last 28 days', [], C.days({ days: L.days }), 'Day 0 is N04. Days with no bar were rest, gym or batting-only days.') +
            block('By week', [], table(['Week', 'Days', 'Balls'], [['Week 1', '−27 to −21', 83], ['Week 2', '−20 to −14', 108], ['Week 3', '−13 to −7', 112], ['Week 4', '−6 to 0', 162]], { num: [2] }) +
              table(['Session', 'Balls', 'Pace km/h', 'Good length'], [['D-11', 41, '136.8', '49%'], ['D-9', 37, '136.6', '40%'], ['D-6', 41, '136.7', '43%'], ['D-4', 36, '136.4', '49%'], ['D-2', 43, '136.8', '47%'], [{ v: '<b>N04</b>' }, 42, '136.1', '40%']], { num: [1, 2, 3] })) + '</div>';
        } },

      { id: 'pitch', tab: 'Pitch', no: '2.3', q: 'Did he hit the lengths each block asked for?', level: 'normal', cams: [CAM.behind],
        a: 'Good length 61% of the time with the new ball; 3 of 12 death balls in the yorker zone. Left-handers played 5 false shots off 13 balls; right-handers 2 off 24.',
        insight: 'Block 1: 7 of 18 in the box and 11 at good length. Block 3: 3 of 12 in the yorker zone and 2 full tosses (over 7). He found good length less often to left-handers (27% against 48%) but drew more false shots from them.',
        foot: 'Drawn from the bowler’s end, off side on the left, as if to a right-hander. Balls to left-handers are mirrored. Length from the batter’s stumps.',
        clip: { area: 'bowling', i: 4, key: 'pace' },
        body: function () {
          function balls(lo, hi) { return ev.slice(lo, hi).map(function (e) { return Object.assign({ lengthLabel: B.LENGTH[e.length] }, e); }); }
          return '<div class="rpt-maps">' +
            block('Block 1 · Good length, corridor outside off', [], C.pitch({ balls: balls(0, 18) })) +
            block('Block 2 · Hard length (8–10 m), slower balls and bouncers', [], C.pitch({ balls: balls(18, 30) })) +
            block('Block 3 · Yorkers, wide yorkers, slower balls', [], C.pitch({ balls: balls(30, 42) })) + '</div>' +
            '<div class="legend row rc-legend"><span class="legend-item"><span class="rc-key ctrl"></span>Played with control</span><span class="legend-item"><span class="rc-key false"></span>False shot</span><span class="legend-item"><span class="rc-key left"></span>Left</span><span class="legend-item"><span class="rc-key ft"></span>Full toss</span></div>' +
            '<div class="rpt-two">' + block('By batter hand', [CAM.behind], table(['Hand', 'Balls', 'Good length', 'Stumps or corridor', 'False shots'], [['RHB', 27, '48%', '81%', '2 of 24'], ['LHB', 15, '27%', '67%', '5 of 13']], { num: [1, 2, 3] })) +
            block('By length', [], table(['Length', 'Balls', 'False shots'], [['Full toss', 2, 0], ['Yorker', 3, 0], ['Full', 10, 2], ['Good', 17, 2], ['Short of good', 7, 2], ['Short', 3, 1]], { num: [1, 2] })) + '</div>';
        } },

      { id: 'speed', tab: 'Speed', no: '2.4', q: 'Did his speed and run-up hold to the end?', level: 'watch', cams: [CAM.side, CAM.behind],
        a: 'They held to ball 30. Over his last 12 balls his pace balls were 2.4 km/h slower, off a 0.10 m/s slower run-up.',
        insight: 'Through ball 30 his pace balls averaged 135.9 km/h. After it they averaged 133.6, with the run-up 0.10 m/s slower and release 3 cm lower. The dips in release height earlier in the session are his off-cutters.',
        foot: 'Release speed over the first 2 m after release. Release height: ball centre at release. Run-up: approach speed over the last 5 m before back-foot contact.',
        clip: clipLate('pace'),
        body: function (ctx) {
          return typeLegend(['S', 'SL', 'B', 'Y', 'WY']) +
            block('Release speed, ball by ball · km/h', [CAM.side], ballSeries(ev, 'pace', R.pace.def, { current: ctx.i, height: 140 })) +
            '<div class="rpt-two">' + block('Release height · cm', [CAM.behind], ballSeries(ev, 'rel_height', R.rel_height.def, { current: ctx.i, height: 110 })) +
            block('Run-up, last 5 m · m/s', [CAM.side], ballSeries(ev, 'runup', R.runup.def, { current: ctx.i, height: 110 })) + '</div>' +
            block('Balls 1–30 against 31–42', [], table(['', '1–30', '31–42'], [['Pace balls km/h', '135.9', out(133.6, R.pace.range, '', 1)], ['Release height cm', '218', '216'], ['Run-up m/s', '6.04', out(5.94, R.runup.range, '', 2)]], { num: [1, 2] }),
              'Excludes slower balls, so the comparison is not driven by ball type.');
        } },

      { id: 'action', tab: 'Action', no: '2.5', q: 'Did his bowling action change late in the session?', level: 'outside', cams: [CAM.side, CAM.behind],
        a: 'Yes, in his last two overs. His front leg bent more as it landed (158° to 153°) and his shoulders twisted further (24° to 28°). In earlier camp death overs his action held, so this is not just the ball types.',
        insight: 'At D-6 he bowled the same yorkers and slower balls after 30 balls, and his action held. So the ball types alone do not explain today. The change came in the same balls where his pace and run-up speed dropped.',
        limits: 'These describe how he bowled. They do not measure load on the back or predict injury. Review with the bowling coach and the physio.',
        foot: 'Angles from the 3D pose lifted from the synced side-on and behind-bowler cameras. Front knee: 180° is a fully straight leg.',
        clip: clipLate('front_knee'),
        body: function (ctx) {
          var twist = overMeans(ev, 'shoulder_twist');
          return '<div class="rpt-video-note"><i class="ph ph-video-camera"></i>In the video above: the figure is this ball; the dashed outline is his usual action from his first 30 balls, laid over the top.</div>' +
            block('What changed, in plain words', [CAM.side, CAM.behind], table(['Measure', 'Balls 1–30', 'Last 12', 'What it means'], [
              { key: 'front_knee', cells: ['Front knee when the front foot lands', '158°', out(153, R.front_knee.range, '°', 0), 'The front leg bends more as it lands, so less of his run-up energy goes up and into the ball.'] },
              { key: 'shoulder_twist', cells: ['Shoulder twist during the stride', '24°', out(28, R.shoulder_twist.range, '°', 0), 'His shoulders twist further away from the batter before coming back round. This is counter-rotation.'] },
              { key: 'side_bend', cells: ['Side-bend of the trunk at release', '42°', '42°', 'How far he leans to the side as he lets go. Unchanged.'] }], { num: [1, 2] })) +
            '<div class="rpt-two">' + block('Shoulder twist by over, today · degrees', [CAM.behind], C.points({ values: twist, labels: twist.map(function (_, k) { return 'Over ' + (k + 1); }), range: R.shoulder_twist.range, unit: '°', dp: 1,
                axis: twist.map(function (_, k) { return { at: k, text: 'Over ' + (k + 1) }; }), big: true, height: 140 }), 'Shaded: his camp range.') +
            block('Was it the death-over ball types? His earlier death blocks at camp', [], table(['Session', 'Balls before the block', 'Shoulder twist', 'Front knee', 'Pace km/h'],
              [['D-13', 18, '25°', '158°', '135.7'], ['D-9', 24, '24°', '158°', '134.4'], ['D-6', 30, '24°', '157°', '136.0'], ['D-2', 24, '25°', '158°', '134.9'],
               [{ v: '<b>N04</b>' }, 30, out(28, R.shoulder_twist.range, '°', 0), out(153, R.front_knee.range, '°', 0), '133.6']], { num: [1, 2, 3, 4] })) + '</div>' +
            block('Every action measure against his camp range', [CAM.side, CAM.behind], rangeRowsOf(R, ['rear_hip', 'shoulder_twist', 'front_knee', 'pelvis', 'separation', 'side_bend'], { first: 'Session', second: 'Last 12' }).replace(/x/, 'x'),
              'Filled dot: session average. Open circle: his last 12 balls. Shaded: his camp range. Rear hip and pelvis come from the RR doc’s action markers and are still being baselined. Select a measure to see it on the figure.');
        } },

      { id: 'separation', tab: 'Separation', no: '2.6', q: 'Did he keep the gap between hips and shoulders that gives him his pace?', level: 'outside', cams: [CAM.side, CAM.behind], testing: true,
        a: 'Until his last over. His separation fell from about 38° to 31°, below his camp range, and those balls were 1.3 km/h slower. Every other bowler stayed inside his own range.',
        insight: 'He held 38° for five overs and dropped to 31° in his last. On the 8 pace balls below his range he averaged 134.4 km/h, against 135.8 on the rest. Less spring, less pace.',
        coach: 'The drop came in the same over as his bigger shoulder twist. Both point to the same thing: late in the spell his hips and shoulders turned together instead of in sequence.',
        foot: 'Separation: angle between the line through both hips and the line through both shoulders at front-foot contact, seen from above. From the 3D pose lift across the synced cameras.',
        clip: clipLate('separation'),
        body: function (ctx) {
          var sep = overMeans(ev, 'separation'), bowlers = B.players.filter(B.isBowler);
          var pts = ev.filter(function (e) { return e.type !== 'SL'; }).map(function (e) {
            return { x: e.vals.separation, y: e.vals.pace, i: e.i, cls: e.vals.separation < R.separation.range[0] ? 'false' : 'ctrl', tip: e.label + ' · ' + e.vals.separation + '° · ' + e.vals.pace + ' km/h' };
          });
          return '<div class="rpt-what"><b>What it is.</b> When the front foot lands, a good action has the hips already turning towards the batter while the shoulders stay side-on. The gap between the two is like a wound-up spring. It unwinds into the ball. Coaches see it as the biggest single driver of pace for quicks and of revolutions for spinners.</div>' +
            '<div class="rpt-two">' + block('By over · degrees', [CAM.side, CAM.behind], C.points({ values: sep, labels: sep.map(function (_, k) { return 'Over ' + (k + 1); }), range: R.separation.range, unit: '°', dp: 0,
                axis: sep.map(function (_, k) { return { at: k, text: 'Over ' + (k + 1) }; }), big: true, height: 150 }), 'Shaded: his camp range.') +
            block('Separation against pace, every ball', [], C.scatter({ pts: pts, x: [28, 44], y: [128, 140], vline: R.separation.range[0], xLabel: 'shoulder-hip separation, degrees', yLabel: 'km/h', label: 'Separation against pace' }),
              'Slower balls left out. Dashed line: the bottom of his camp range. Red: below it.') + '</div>' +
            block('Every bowler, pace and spin', [], table(['Bowler', 'Style', 'Session', 'Last 12', 'Camp range'], bowlers.map(function (b) {
              var r = B.profile(b, 'bowling').filter(function (x) { return x.def.key === 'separation'; })[0];
              return [b.code + ' · ' + b.name, b.style, r.current + '°', out(r.last12, r.range, '°', 0), U.rangeText(r.range, '°', 0)];
            }), { num: [2, 3] }), 'Spinners use less separation than quicks, so each bowler is compared with his own range.');
        } },

      { id: 'release', tab: 'Release', no: '2.7', q: 'Where does he let go of the ball, and did it move?', level: 'watch', cams: [CAM.behind, CAM.side],
        a: 'In a tight spot for 30 balls, about 43 cm left of middle stump at 2.17 m. Over his last 12 balls it drifted 4 cm wider and 3 cm lower. His off-cutter comes out lower too.',
        insight: 'For 30 balls he let go in a tight box, 43 cm wide of middle stump. In his last 12 he drifted 4 cm wider and 3 cm lower. A wider release changes the angle into a right-hander and is what the broadcast graphic shows.',
        foot: 'Release point: centre of the ball on the first frame it leaves the hand. Width from the behind-bowler camera, height from the side-on camera, both calibrated to the stumps.',
        clip: clipLate('rel_width'),
        body: function () {
          var bowlers = B.players.filter(B.isBowler);
          return typeLegend(['S', 'SL', 'B', 'Y', 'WY']) +
            block('Every ball, from behind the bowler', [CAM.behind, CAM.side], C.release({ x: [-60, -30], y: [205, 225], zone: [-46, -40, 215, 220],
              balls: ev.map(function (e) { return { x: -e.vals.rel_width, y: e.vals.rel_height, i: e.i, late: e.i >= 30, cls: TYPE_CLS[e.type], tip: e.label + ' · ' + e.typeLabel + ' · ' + e.vals.rel_width + ' cm wide · ' + e.vals.rel_height + ' cm' }; }) }),
              'Left of the stumps (right-arm over the wicket), cm from middle stump. Ringed: balls 31–42.') +
            '<div class="rpt-two">' + block('Where he lets go', [], table(['', 'Balls 1–30', 'Last 12'], [['Wide of middle stump, cm', 43, out(47, R.rel_width.range, '', 0)], ['Height, cm', 217, 214], ['Spread, side to side, cm', '±2.8', { v: '±5.2', cls: 'out-val' }]], { num: [1, 2] })) +
            block('By ball type', [], table(['Type', 'Balls', 'Wide, cm', 'Height, cm'], [['Stock', 24, 43, 218], ['Slower ball', 9, 44, 210], ['Bouncer', 3, 41, 218], ['Yorker', 5, 49, 215], ['Wide yorker', 1, 51, 218]], { num: [1, 2, 3] })) + '</div>' +
            block('The group', [], table(['Bowler', 'Style', 'Wide, cm', 'Height', 'Spread'], bowlers.map(function (b) {
              var rows = B.profile(b, 'bowling'), w = rows.filter(function (x) { return x.def.key === 'rel_width'; })[0], h = rows.filter(function (x) { return x.def.key === 'rel_height'; })[0];
              return [b.code + ' · ' + b.name, b.style, w.current + (b.hand === 'L' ? ' right' : ' left'), h.current, '±' + w.spread.toFixed(1)];
            }), { num: [2, 3, 4] }));
        } },

      { id: 'variations', tab: 'Variations', no: '2.8', q: 'Can a batter tell his slower ball is coming?', level: 'watch', cams: [CAM.side, CAM.behind], testing: true,
        a: 'Yes. His off-cutter comes off a run-up 0.47 m/s slower and is released 8 cm lower. Both are visible before the ball leaves his hand.',
        insight: 'Every off-cutter came off a slower run-up: 5.55 m/s against 6.02 m/s for everything else. Over the last five metres that is about 8% slower, enough for a good batter to see it coming. It also comes out 8 cm lower.',
        coach: 'Of the two cues, the run-up is the one he can change. The same read works the other way for scouting: the model flags the same cue in opposition bowlers from match video.',
        foot: 'Slower ball: 15 km/h or more below his pace-ball mean. Run-up: approach speed over the last 5 m before back-foot contact.',
        clip: { area: 'bowling', i: 18, key: 'runup' },
        body: function (ctx) {
          var vals = ev.map(function (e) { return e.vals.runup; });
          return block('Run-up speed, every ball · m/s', [CAM.side], C.points({ values: vals, labels: ev.map(function (e) { return e.label; }), tips: ev.map(function (e) { return e.typeLabel; }),
              cls: ev.map(function (e) { return e.type === 'SL' ? 't-slower' : 't-stock'; }), unit: 'm/s', dp: 2, axis: overAxis(42), seps: overSeps(42), clickable: true, current: ctx.i, height: 130 }),
              'Amber: off-cutters. Grey: every other ball.') +
            block('By ball type', [CAM.side, CAM.behind], table(['Type', 'Balls', 'km/h', 'Run-up m/s', 'Release cm', 'Wrist at release', 'False shots'],
              [['Stock', 24, '136.1', '6.04', 218, 'Behind ball 19/24', '5 of 19'], ['Slower ball (off-cutter)', 9, '110.6', { v: '5.55', cls: 'out-val' }, { v: 210, cls: 'out-val' }, 'Side of ball 8/9', '1 of 9'],
               ['Bouncer', 3, '135.1', '6.06', 218, 'Behind ball 2/3', '1 of 3'], ['Yorker', 5, '133.1', '6.00', 215, 'Behind ball 4/5', '0 of 5'], ['Wide yorker', 1, '133.0', '5.65', 218, 'Behind ball 1/1', '0 of 1']], { num: [1, 2, 3, 4] }),
              'Wrist at release: hand behind the ball, angled, to the side of the ball (cutters) or back of the hand.');
        },
        clips: [{ i: 18, key: 'runup', title: 'Clip 1 · Off-cutter, ball 19', meta: 'Run-up 5.76 m/s · Net 1 · 0:55:52' }, { i: 21, key: 'runup', title: 'Clip 2 · Stock ball, same over', meta: 'Run-up 6.10 m/s · Net 1 · 0:56:54' }] }
    ];
  }

  /* ============================================================================
     P02 · Batter Report 3.1–3.7
     ============================================================================ */
  function p02(p) {
    var R = rowsOf(p, 'batting'), ev = R._ev;
    var angledIdx = function (k) { return { area: 'batting', i: worstOf(R[k], function (i) { return ev[i].faced === 'angled'; }), key: k }; };
    return [
      { id: 'session', tab: 'Session', no: '3.1', q: 'What did he face, and how did he handle each bowler?', level: 'watch', cams: [CAM.front, CAM.behind],
        a: '81% control with 8 false shots, above his camp range of 11–15%. Most came against P09 in Block 1 and against spin at the death.',
        foot: 'Left-handed opener. Block 1 in Net 1 (P07, P09), Block 2 in Net 2 (P08, P10), Block 3 in Net 3 (P11, P12).',
        clip: { area: 'batting', i: 12, key: 'foot_across' },
        body: function () {
          var by = ['p07', 'p08', 'p09', 'p10', 'p11', 'p12'].map(function (id) {
            var b = B.byId(id), e = ev.filter(function (x) { return x.opp === id; }), played = e.filter(function (x) { return x.outcome !== 'left'; });
            var block = { p07: 'New ball', p09: 'New ball', p08: 'Middle overs', p10: 'Middle overs', p11: 'Death', p12: 'Death' }[id];
            var ctrl = played.length ? Math.round(100 * played.filter(function (x) { return x.outcome === 'control'; }).length / played.length) : 0;
            return { i: e[0].i, cells: [b.code + ' · ' + b.name, b.style, block, e.length, e.length - played.length, { v: ctrl + '%', cls: ctrl < 80 ? 'out-val' : '' },
              e.filter(function (x) { return x.outcome === 'false'; }).length, e.filter(function (x) { return x.note && /dismissal/.test(x.note); }).length] };
          });
          return kpis([{ n: '48', label: 'Balls faced', sub: '30 pace, 18 spin' }, { n: '81%', label: 'Control', sub: 'of 43 balls played', cls: 'warn' },
                       { n: '8', label: 'False shots', sub: '4 edged, 4 beaten', cls: 'bad' }, { n: '3', label: 'Possible dismissals' }]) +
            conditions() +
            block('By bowler', [CAM.front, CAM.behind], table(['Bowler', 'Style', 'Block', 'Faced', 'Left', 'Control', 'False shots', 'Possible dismissals'], by, { num: [3, 4, 5, 6, 7] }), 'Select a bowler to play his first ball to him.') +
            '<div class="rpt-two">' + block('Possible dismissals', [], table(['Time', 'Bowler', 'Type', 'Shot and ball'], [
              { i: 7, cells: ['0:41:28', 'P07', 'Edge, keeper or slip zone', 'Back-foot defence, good, corridor'] },
              { i: 12, cells: ['0:46:11', 'P09', 'Edge, keeper or slip zone', 'Flick, good, stumps'] },
              { i: 44, cells: ['1:34:49', 'P12', 'Bowled or LBW line', 'Lofted drive, good, stumps'] }]), 'Select one to play it.') +
            block('Shots ' + U.testing(), [], table(['Shot', 'Balls', 'In control', 'False'],
              [['Lofted drive', 10, 9, 1], ['Back-foot defence', 9, 8, 1], ['Forward defence', 8, 5, 3], ['Cover drive', 4, 3, 1], ['Leave', 4, 0, 0], ['On drive', 3, 3, 0], ['Back-foot punch', 2, 2, 0],
               ['Pull', 2, 2, 0], ['Sweep', 2, 1, 1], ['Sway / duck', 1, 0, 0], ['Dab to third', 1, 1, 0], ['Flick', 1, 0, 1], ['Straight drive', 1, 1, 0]], { num: [1, 2, 3] })) + '</div>';
        } },

      { id: 'scoring', tab: 'Scoring', no: '3.2', q: 'Where did his attacking shots go, and how hard?', level: 'normal', cams: [CAM.front],
        a: '22 attacking shots in control, 11 hit at 100 km/h or more. Most went straight (11) or off side, in front (6); little went behind square.',
        insight: 'In the death block he hit 6 of 18 balls played at 100 km/h or more. Through the session 11 of his 22 attacking shots went straight and 6 off side, in front; 2 went behind square.',
        foot: 'Projected direction and exit speed from the first 3 m after contact, before the net stops the ball. Hit hard: 100 km/h or more.',
        clip: { area: 'batting', i: 30, key: 'head_off_line' },
        body: function () {
          var shots = ev.filter(function (e) { return e.exitDir; });
          return '<div class="rpt-two">' +
            block('Against pace', [CAM.front], C.wagon({ shots: shots.filter(function (e) { return ['p11', 'p12'].indexOf(e.opp) < 0; }), label: 'Scoring against pace' })) +
            block('Against spin', [CAM.front], C.wagon({ shots: shots.filter(function (e) { return ['p11', 'p12'].indexOf(e.opp) > -1; }), label: 'Scoring against spin' })) + '</div>' +
            '<div class="legend row rc-legend"><span class="legend-item"><span class="rc-key mid"></span>Middled</span><span class="legend-item"><span class="rc-key ctrl"></span>Controlled, not middled</span></div>' +
            '<p class="chart-note">Line length is exit speed over the first 3 m: the outer ring is 120 km/h, the dashed ring about 90. Drawn from above with the bowler at the top. As a left-hander his off side is on the left.</p>' +
            block('By area', [], table(['Area', 'Shots', 'Middled', 'Hit hard', 'Exit km/h'], [['Off side, in front', 6, 2, 2, 86], ['Straight', 11, 8, 6, 96], ['Leg side, in front', 3, 3, 3, 109], ['Behind square, off', 1, 0, 0, 86], ['Behind square, leg', 1, 0, 0, 63]], { num: [1, 2, 3, 4] }));
        } },

      { id: 'pitch', tab: 'Pitch', no: '3.3', q: 'Which balls drew his false shots?', level: 'outside', cams: [CAM.behind, CAM.front],
        a: 'Right-arm pace, full or good, on the stumps or in his corridor: 4 false shots from 14 played. Everything else from pace drew 0.',
        insight: 'Right-arm pace pitching full or good on the stumps or in his corridor produced 4 false shots from 14 balls played. As a left-hander, that is the ball angled across him from over the wicket. Left-arm pace did not trouble him.',
        coach: 'Against spin, 4 of his 4 false shots came off good length. Small numbers: one session cannot settle a pattern, so track the same balls over the next sessions.',
        foot: 'Pitch maps from the bowler’s end. Length from the batter’s stumps. Corridor: 11.5–40 cm outside off stump.',
        clip: angledIdx('foot_across'),
        body: function () {
          function balls(f) { return ev.filter(f).map(function (e) { return Object.assign({ lengthLabel: B.LENGTH[e.length] }, e); }); }
          return '<div class="rpt-maps two">' +
            block('Pace, 30 balls · mirrored, his off side on the left', [], C.pitch({ balls: balls(function (e) { return ['p11', 'p12'].indexOf(e.opp) < 0; }), mirror: true })) +
            block('Spin, 18 balls · mirrored, his off side on the left', [], C.pitch({ balls: balls(function (e) { return ['p11', 'p12'].indexOf(e.opp) > -1; }), mirror: true })) + '</div>' +
            '<div class="legend row rc-legend"><span class="legend-item"><span class="rc-key ctrl"></span>In control</span><span class="legend-item"><span class="rc-key false"></span>False shot</span><span class="legend-item"><span class="rc-key left"></span>Left</span></div>' +
            block('False shots by ball', [CAM.behind, CAM.front], table(['Balls played', 'Played', 'False', 'Rate'], [
              { cls: 'hl', cells: ['Right-arm pace, full or good, corridor or stumps', 14, 4, { v: '29%', cls: 'out-val' }] }, ['Right-arm pace, everything else', 6, 0, '0%'], ['Left-arm pace', 5, 0, '0%'],
              ['Pace above 140 km/h', 4, 1, '25%'], ['Off-spin (P11)', 12, 3, '25%'], ['Wrist-spin (P12)', 6, 1, '17%'], ['P12 googlies', 2, 1, '50%']], { num: [1, 2, 3] }));
        } },

      { id: 'technique', tab: 'Technique', no: '3.4', q: 'How did his technique look today, from stance to finish?', level: 'outside', cams: [CAM.front, CAM.side], testing: true,
        a: 'Mostly close to his normal and to the team. On one ball, right-arm pace angled across him, his head, front foot and bat all moved well outside his range.',
        insight: 'Across everything he played, most measures sit near his own normal and the team average. Just outside his range: front-foot stride, front foot lands across the line, head off the line of the ball, balance held at finish. The open circles are the story: on the ball angled across him, first movement, head drift, head ahead of front knee, weight forward and bat across the line also move outside his range at once.',
        foot: 'Head and body measures from 3D pose lifted from the synced front-on and side-on cameras. Bat path from the bat’s tracked position in the last 0.1 s before contact.',
        clip: angledIdx('head_off_line'),
        body: function () {
          return '<div class="rpt-steps"><span><b>1</b> Stance</span><span><b>2</b> First movement</span><span><b>3</b> Stride</span><span><b>4</b> Contact</span><span><b>5</b> Finish</span></div>' +
            block('Today against his own range and the team', [CAM.front, CAM.side], rangeRowsOf(R, ['stance', 'first_move', 'head_still', 'stride', 'foot_across', 'head_drift', 'head_ahead', 'weight_fwd', 'head_off_line', 'bat_across', 'balance'], { first: 'All balls', second: 'Ball angled across him' }),
              'Filled dot: all balls played. Open circle: the ball angled across him (right-arm pace, full or good, on the stumps or in his corridor; 14 balls). Tick: team average across the six batters. Shaded: his camp range, lowest to highest of his session averages over 12 sessions. Select a measure to see it on the figure.') +
            block('What each measure means', [], table(['Measure', 'Meaning'], R._rows.map(function (r) { return { key: r.def.key, cells: [r.def.label, r.def.define] }; })));
        } },

      { id: 'bytype', tab: 'By ball type', no: '3.5', q: 'Does his technique change depending on what is bowled at him?', level: 'outside', cams: [CAM.front, CAM.side], testing: true,
        a: 'Yes, on two ball types. Against the quickest balls his head is still moving at release. Against right-arm pace angled across him, his front foot and head go across the line. Everything else stays inside his normal.',
        insight: 'Two rows stand out. Against the quickest balls his head is moving at release, because his first movement starts late. Against right-arm pace angled across him, his front foot lands across the line and his head follows it off the line. Against left-arm pace, wrist-spin and the short ball his set-up stays inside his normal. Off-spin shows a smaller version of the head position, 8 cm off the line.',
        foot: 'Ball types from release speed, bowler’s arm and where the ball pitched. Measures are averages over balls played of that type.',
        clip: angledIdx('foot_across'),
        body: function () {
          var types = [['angled', 'Full or good, stumps or corridor'], ['pace_other', 'Short, wide, or leg side'], ['la_pace', 'P08'], ['quick', 'All from P09'], ['offspin', 'P11'], ['wrist', 'P12']];
          var rows = types.map(function (t) {
            var e = ev.filter(function (x) { return x.faced === t[0] && x.outcome !== 'left'; });
            function m(k, dp) { var v = B.mean(e.map(function (x) { return x.vals[k]; })); return v === null ? null : B.round(v, dp); }
            return { i: e[0] ? e[0].i : undefined, cells: ['<b>' + B.FACED[t[0]] + '</b><div class="soft">' + t[1] + '</div>', e.length,
              out(m('head_still', 0), R.head_still.range, '', 0), out(m('head_drift', 0), R.head_drift.range, '', 0), out(m('foot_across', 0), R.foot_across.range, '', 0),
              out(m('weight_fwd', 0), R.weight_fwd.range, '', 0), out(m('head_off_line', 0), R.head_off_line.range, '', 0), e.filter(function (x) { return x.outcome === 'false'; }).length] };
          });
          return '<div class="rpt-video-note"><i class="ph ph-video-camera"></i>In the video above: his skeleton and the ball on every frame; the dashed outline is where he usually is on other pace balls.</div>' +
            block('His technique by ball type', [CAM.front, CAM.side], table(['Ball type', 'Played', 'Head still at release, cm/s', 'Head drifts off, cm', 'Front foot across, cm', 'Weight forward, %', 'Head off the line, cm', 'False shots'], rows, { num: [1, 2, 3, 4, 5, 6, 7] }),
              'Red: outside his camp range in the direction that matters. — : too few balls, or back-foot shots where front-foot measures do not apply. Select a row to play a ball of that type.');
        } },

      { id: 'quick', tab: 'Against 140+', no: '3.6', q: 'Against the quickest balls, does he get set in time?', level: 'watch', cams: [CAM.front, CAM.side],
        a: 'Less well. Above 140 km/h he starts his first movement later, is still moving at release, and has about 105 ms less time set before the ball reaches him. He has done this all camp.',
        insight: 'Good batters start their first movement just before the bowler lets go, so they are still and watching at release. Against balls up to 140 km/h he does that more often than not. Against the quickest balls he starts about 54 ms later, his head is moving faster at release, and he gets about 105 ms less time set. The ball takes about half a second to reach him, so he loses about 21% of the time he has to watch it.',
        limits: 'Only 5 balls today were above 140 km/h, all from one bowler. The camp history is what makes this a pattern.',
        foot: 'Times are from the bowler’s release frame on the side-on 120 fps camera. Ball arrival from release speed and the distance from release to the batter’s crease.',
        clip: { area: 'batting', i: 12, key: 'first_move' },
        body: function () {
          return block('One delivery, second by second', [CAM.front, CAM.side], C.timeline({ rows: [
              { label: 'Balls up to 140 km/h · 25 balls, mean', moveFrom: -0.112, moveTo: -0.005, set: 555, arrive: 0.55 },
              { label: 'Balls above 140 km/h · 5 balls, all from P09', moveFrom: -0.058, moveTo: 0.05, set: 450, arrive: 0.50 }] }),
              'First movement: his press back and across, from the first frame his back foot moves to the frame it settles. Set and watching: from the end of that movement until the ball reaches the bat.') +
            '<div class="rpt-two">' + block('The same thing in numbers', [], table(['', 'Up to 140', 'Above 140'], [['First movement starts, ms before release', 112, { v: 58, cls: 'out-val' }], ['Already still when the ball is released', '14 of 25', { v: '0 of 5', cls: 'out-val' }],
                ['Head movement at release, cm/s', '8.9', { v: '14.4', cls: 'out-val' }], ['Time set before the ball arrives, ms', 555, { v: 450, cls: 'out-val' }], ['Front-foot stride, cm', 73, { v: 59, cls: 'out-val' }], ['False shots', '3 of 21', '1 of 4']], { num: [1, 2] })) +
            block('First movement against 140+ at camp', [], table(['Session', 'ms before release'], [['D-20', 68], ['D-13', 54], ['D-6', 70], ['D-2', 61], [{ v: '<b>N04</b>' }, 58]], { num: [1] }),
              'He has started 54–70 ms before release against this pace all camp. So this is how he plays the quickest bowling, not a one-off.') + '</div>';
        } },

      { id: 'issue', tab: 'Falling across', no: '3.7', q: 'Is there one movement pattern behind his false shots against pace?', level: 'outside', cams: [CAM.front, CAM.side], testing: true,
        a: 'Possibly. Against right-arm pace angled across him, his front foot lands across the line, his head drifts to the off side and his bat comes across the line. All 4 of his false shots against pace came on that ball.',
        insight: 'Right-arm pace from over the wicket angles the ball across a left-hander. On those balls his front foot lands across the line instead of towards the ball (1). His head follows it to the off side (2), so at contact it is behind his front knee with less weight forward (3). From there the bat has to come across the line to reach the ball (4). A bat moving across the line has a smaller window to meet the ball, which is when edges and play-and-misses happen.',
        coach: 'The pattern shows on one ball type only. On the other pace balls he played, including everything from left-arm pace, his front foot and head stay on line. Whether this is a fault or a deliberate way of covering off stump is a coaching call.',
        limits: '14 balls in one session. The measures are in testing against the batting coach’s own reads of the same clips.',
        confirm: 'Two overs of right-arm pace from over the wicket, full and on fourth stump, in the next nets. If his front foot keeps landing more than 9 cm across and his head drifts more than 5 cm, the pattern holds beyond one session.',
        foot: 'Ball angled across him: right-arm pace, full or good length, on the stumps or 11.5–40 cm outside his off stump. Other pace: everything else from pace that he played.',
        clip: { area: 'batting', i: 12, key: 'foot_across' },
        body: function () {
          return block('The chain, step by step', [CAM.front, CAM.side], table(['Step', 'Other pace (11)', 'Angled across (14)', 'His range'], [
              { key: 'foot_across', cells: ['1. Front foot lands across the line, cm', 5, out(15, R.foot_across.range, '', 0), '2–9'] },
              { key: 'head_drift', cells: ['2. Head drifts to the off side, cm', '2.4', out(7.2, R.head_drift.range, '', 1), '2.0–4.6'] },
              { key: 'head_ahead', cells: ['3. Head ahead of front knee, cm', 2, out(-3, R.head_ahead.range, '', 0), '0–5'] },
              { key: 'weight_fwd', cells: ['&nbsp;&nbsp;&nbsp;Weight forward at contact, %', 72, out(62, R.weight_fwd.range, '', 0), '64–73'] },
              { key: 'bat_across', cells: ['4. Bat comes across the line, cm', 3, out(6, R.bat_across.range, '', 0), '1–4'] },
              { key: 'head_off_line', cells: ['&nbsp;&nbsp;&nbsp;Head off the line of the ball, cm', '6.9', out(10.7, R.head_off_line.range, '', 1), '5.2–7.4'] },
              ['False shots', '0 of 11', { v: '4 of 14', cls: 'out-val' }, '']], { num: [1, 2] }), 'Select a step to see it on the figure.');
        },
        clips: [{ i: 0, key: 'foot_across', title: 'Clip 1 · Beaten off P09', meta: 'Cover drive, full length, front foot 17 cm across · Net 1 · 0:32:57' },
                { i: 4, key: 'foot_across', title: 'Clip 2 · Beaten off P09', meta: 'Forward defence, full length, front foot 16 cm across · Net 1 · 0:34:54' },
                { i: 7, key: 'head_drift', title: 'Clip 3 · Edged off P07', meta: 'Back-foot defence, good length · Net 1 · 0:41:28' },
                { i: 12, key: 'foot_across', title: 'Clip 4 · Edged off P09', meta: 'Flick, good length, front foot 23 cm across · Net 1 · 0:46:11' }] }
    ];
  }

  /* ============================================================================
     Everyone else: the same sections, from their own data
     ============================================================================ */
  function genBowler(p) {
    var R = rowsOf(p, 'bowling'), ev = R._ev, L = B.bowlingLoad(p), first = function (k) { return { area: 'bowling', i: worstOf(R[k]), key: k }; };
    var fs = ev.filter(function (e) { return e.outcome === 'false'; }).length, played = ev.filter(function (e) { return e.outcome !== 'left'; }).length;
    var allNormal = R._rows.every(function (r) { return r.level === 'normal'; });
    return [
      { id: 'session', tab: 'Session', no: '', q: 'What did he bowl, over by over?', level: allNormal ? 'normal' : 'watch', cams: [CAM.side, CAM.behind],
        a: ev.length + ' balls in ' + ev[0].net + ', ' + fs + ' false shots drawn from ' + played + ' played. Pace ' + R.pace.current + ' km/h; every action measure inside his camp range.',
        clip: first('front_knee'),
        body: function () {
          var overs = []; ev.forEach(function (e) { (overs[e.over - 1] = overs[e.over - 1] || []).push(e); });
          return kpis([{ n: ev.length, label: 'Balls bowled' }, { n: val(R.pace.current, '', 1).trim(), label: 'km/h, pace balls' }, { n: fs + ' of ' + played, label: 'False shots drawn' }, { n: L.ratio.toFixed(2), label: '7:28 bowling load', cls: L.level === 'watch' ? 'warn' : '' }]) +
            conditions([ev[0].net]) +
            block('Over by over', [CAM.side, CAM.behind], table(['Over', 'Plan', 'Balls', 'Pace km/h', 'False shots', 'Shoulder twist °', 'Front knee °', 'Separation °', 'Run-up m/s'], overs.map(function (o, k) {
              function m(key, dp, ex) { return B.round(B.mean(o.filter(function (e) { return !ex || e.type !== 'SL'; }).map(function (e) { return e.vals[key]; })), dp); }
              return { i: o[0].i, cells: ['Over ' + (k + 1), o[0].plan, '<span class="mono">' + o.map(function (e) { return e.type; }).join(' ') + '</span>', val(m('pace', 1, true), '', 1).trim(), o.filter(function (e) { return e.outcome === 'false'; }).length,
                out(m('shoulder_twist', 1), R.shoulder_twist.range, '', 1), out(m('front_knee', 0), R.front_knee.range, '', 0), out(m('separation', 0), R.separation.range, '', 0), out(m('runup', 2, true), R.runup.range, '', 2)] };
            }), { num: [3, 4, 5, 6, 7, 8] }));
        } },
      { id: 'workload', tab: 'Workload', no: '', q: 'How much has he bowled, and how did today fit the build?', level: L.level, cams: [],
        a: L.sevenDay + ' balls in the last 7 days against a 28-day weekly average of ' + L.avg28 + ' (7:28 = ' + L.ratio.toFixed(2) + ').' + (L.level === 'watch' ? ' His week is up sharply on the build.' : ' In line with the planned build.'),
        limits: '7:28 is descriptive, not a risk model.', clip: first('front_knee'),
        body: function () {
          return kpis([{ n: L.sevenDay, label: '7-day balls' }, { n: L.avg28, label: '28-day weekly average' }, { n: L.ratio.toFixed(2), label: '7:28, uncoupled', cls: L.level === 'watch' ? 'warn' : '' }, { n: L.maxEffort + ' of ' + L.today, label: 'Max-effort balls today' }]) +
            '<div class="rpt-two">' + block('Balls per day, last 28 days', [], C.days({ days: L.days })) +
            block('By week', [], table(['Week', 'Balls'], L.weeks.map(function (w, k) { return ['Week ' + (k + 1), w]; }), { num: [1] })) + '</div>';
        } },
      { id: 'action', tab: 'Action', no: '', q: 'Did his action hold through the spell?', level: allNormal ? 'normal' : 'watch', cams: [CAM.side, CAM.behind],
        a: allNormal ? 'Yes. Every action measure stayed inside his camp range, first ball to last.' : 'Mostly. See the measures below.',
        limits: 'These describe how he bowled. They do not measure load on the back or predict injury.', clip: first('separation'),
        body: function (ctx) {
          return block('Every action measure against his camp range', [CAM.side, CAM.behind], rangeRowsOf(R, ['runup', 'rear_hip', 'shoulder_twist', 'front_knee', 'pelvis', 'separation', 'side_bend'], { first: 'Session', second: 'Last 12' })) +
            typeLegend(p.role === 'spin' ? ['S', 'V'] : ['S', 'SL', 'B', 'Y']) +
            block('Release speed, ball by ball · km/h', [CAM.side], ballSeries(ev, 'pace', R.pace.def, { current: ctx.i, range: R.pace.range }));
        } }
    ];
  }
  function genBatter(p) {
    var R = rowsOf(p, 'batting'), ev = R._ev, played = ev.filter(function (e) { return e.outcome !== 'left'; });
    var fs = ev.filter(function (e) { return e.outcome === 'false'; }).length, ctrl = Math.round(100 * played.filter(function (e) { return e.outcome === 'control'; }).length / played.length);
    var first = function (k) { return { area: 'batting', i: worstOf(R[k]), key: k }; };
    return [
      { id: 'session', tab: 'Session', no: '', q: 'What did he face, and how did he handle each bowler?', level: 'normal', cams: [CAM.front, CAM.behind],
        a: ctrl + '% control from ' + played.length + ' balls played, with ' + fs + ' false shots. Inside his camp range.', clip: first('head_off_line'),
        body: function () {
          var by = ['p07', 'p08', 'p09', 'p10', 'p11', 'p12'].map(function (id) {
            var b = B.byId(id), e = ev.filter(function (x) { return x.opp === id; }), pl = e.filter(function (x) { return x.outcome !== 'left'; });
            return { i: e[0].i, cells: [b.code + ' · ' + b.name, b.style, e.length, e.length - pl.length, Math.round(100 * pl.filter(function (x) { return x.outcome === 'control'; }).length / (pl.length || 1)) + '%', e.filter(function (x) { return x.outcome === 'false'; }).length] };
          });
          return kpis([{ n: ev.length, label: 'Balls faced' }, { n: ctrl + '%', label: 'Control' }, { n: fs, label: 'False shots' }]) + conditions() +
            block('By bowler', [CAM.front, CAM.behind], table(['Bowler', 'Style', 'Faced', 'Left', 'Control', 'False shots'], by, { num: [2, 3, 4, 5] }));
        } },
      { id: 'technique', tab: 'Technique', no: '', q: 'How did his technique look today, from stance to finish?', level: 'normal', cams: [CAM.front, CAM.side], testing: true,
        a: 'Close to his normal and to the team on every measure.', clip: first('foot_across'),
        body: function () {
          return block('Today against his own range and the team', [CAM.front, CAM.side], rangeRowsOf(R, ['stance', 'first_move', 'head_still', 'stride', 'foot_across', 'head_drift', 'head_ahead', 'weight_fwd', 'head_off_line', 'bat_across', 'balance'], { first: 'All balls', second: 'Ball angled across him' }),
            'Filled dot: all balls played. Open circle: the ball angled across him. Tick: team average. Shaded: his camp range.');
        } },
      { id: 'pitch', tab: 'Pitch', no: '', q: 'Which balls drew his false shots?', level: 'normal', cams: [CAM.behind],
        a: fs + ' false shots from ' + played.length + ' played, spread across ball types.', clip: first('head_off_line'),
        body: function () {
          function balls(f) { return ev.filter(f).map(function (e) { return Object.assign({ lengthLabel: B.LENGTH[e.length] }, e); }); }
          return '<div class="rpt-maps two">' + block('Pace', [], C.pitch({ balls: balls(function (e) { return ['p11', 'p12'].indexOf(e.opp) < 0; }), mirror: p.hand === 'L' })) +
            block('Spin', [], C.pitch({ balls: balls(function (e) { return ['p11', 'p12'].indexOf(e.opp) > -1; }), mirror: p.hand === 'L' })) + '</div>';
        } }
    ];
  }

  /* ---- the RR doc's scope: running load + left/right, throwing --------------------- */
  function running(p) {
    var R = rowsOf(p, 'running'), L = B.runningLoad(p), flagged = R._rows.filter(function (r) { return r.level !== 'normal'; })[0];
    return { id: 'running', area: 'running', tab: 'Running', no: '', q: 'How much did he run, and is he moving evenly left and right?', level: flagged ? flagged.level : 'normal', cams: [CAM.side],
      a: F.num(L.distance) + ' m, ' + L.sprints + ' sprints, top speed ' + L.topSpeed + ' km/h. ' + (flagged ? flagged.flag.text + '.' : 'Left and right inside his camp range.'),
      testing: true, limits: 'Running load is being checked against Catapult in the camps before it goes live (RR doc).',
      clip: { area: 'running', i: flagged ? worstOf(flagged) : 0, key: flagged ? flagged.def.key : 'contact_lr' },
      body: function () {
        return kpis([{ n: F.num(L.distance), label: 'Distance, m' }, { n: L.hsr, label: 'High-speed running, m' }, { n: L.sprints, label: 'Sprints' }, { n: L.accels + ' / ' + L.decels, label: 'Accelerations / decelerations' }, { n: L.topSpeed, label: 'Top speed, km/h' }]) +
          block('Left vs right, against his camp range', [CAM.side], rangeRowsOf(R, ['stride_lr', 'contact_lr', 'landing_lr', 'pushoff_lr', 'top_speed'], { first: 'Session' }));
      } };
  }
  function fielding(p) {
    var R = rowsOf(p, 'fielding');
    return { id: 'fielding', area: 'fielding', tab: 'Fielding', no: '', q: 'How did he throw in the fielding drill?', level: 'normal', cams: [CAM.side, CAM.behind], testing: true,
      a: '12 throws in the ' + S.fieldingDrill.toLowerCase() + '. Throw speed ' + R.throw_speed.current + ' km/h; mechanics inside his camp range.',
      limits: 'Throwing mechanics arrive from Camp 2 in the RR plan and are still being baselined.',
      clip: { area: 'fielding', i: worstOf(R.arm_angle), key: 'arm_angle' },
      body: function () { return block('Throwing, against his camp range', [CAM.side, CAM.behind], rangeRowsOf(R, ['plant', 'arm_angle', 'elbow', 'trunk_rot', 'throw_speed'], { first: 'Session' })); } };
  }

  var CACHE = {};
  function forPlayer(p) {
    if (CACHE[p.id]) return CACHE[p.id];
    var main = p.id === 'p07' ? p07(p) : p.id === 'p02' ? p02(p) : B.isBowler(p) ? genBowler(p) : genBatter(p);
    var area = B.isBowler(p) ? 'bowling' : 'batting';
    main.forEach(function (s) { s.area = s.area || area; });
    var all = main.concat([running(p), fielding(p)]);
    all.forEach(function (s) { if (s.clip && !s.clip.area) s.clip.area = s.area; });
    return (CACHE[p.id] = all);
  }

  /* ---- render one section ------------------------------------------------------- */
  var LEVEL = U.LEVEL;
  function render(s, ctx) {
    var lv = LEVEL[s.level] || LEVEL.normal;
    return '<article class="rpt" data-section="' + s.id + '">' +
      '<header class="rpt-head"><div class="rpt-q"><span class="eyebrow">' + (s.no ? s.no + ' · ' : '') + s.tab + '</span><h3 class="rpt-title">' + s.q + '</h3></div>' +
        '<div class="rpt-tags">' + (s.testing ? U.testing() : '') + U.tag(s.level, { quiet: true }) + '</div></header>' +
      '<p class="rpt-answer">' + s.a + '</p>' +
      s.body(ctx || {}) +
      (s.clips ? '<div class="rpt-block"><div class="rpt-bhead"><span class="eyebrow">Clips</span><span class="soft">open at the moment in the synced video</span></div><div class="grid rpt-clips">' +
        s.clips.map(function (c) { return '<div class="span-3">' + window.BioClip.thumb({ id: ctx.pl.id, area: s.area, vs: 'pace', i: c.i, key: c.key, button: true, title: c.title, meta: c.meta, active: ctx.i === c.i, label: 'Play ' + c.title }) + '</div>'; }).join('') +
        '</div></div>' : '') +
      ((s.insight || s.coach || s.limits || s.confirm) ? '<div class="rpt-callouts">' +
        (s.insight ? '<div class="rpt-call"><span class="eyebrow">Insight</span><p>' + s.insight + '</p></div>' : '') +
        (s.coach ? '<div class="rpt-call coach"><span class="eyebrow">For the coach</span><p>' + s.coach + '</p></div>' : '') +
        (s.confirm ? '<div class="rpt-call"><span class="eyebrow">What would confirm it</span><p>' + s.confirm + '</p></div>' : '') +
        (s.limits ? '<div class="rpt-call limits"><span class="eyebrow">Limits</span><p>' + s.limits + '</p></div>' : '') + '</div>' : '') +
      (s.foot ? '<p class="rpt-foot"><i class="ph ph-info"></i>' + s.foot + '</p>' : '') +
    '</article>';
  }

  return { forPlayer: forPlayer, render: render, worstOf: worstOf };
})();
