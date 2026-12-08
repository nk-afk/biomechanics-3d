/* ============================================================================
   Cricket biomechanics · DATA (v2, built from the two reports + the RR doc)
   ----------------------------------------------------------------------------
   Sources
     · Bowler Report P07 (cricket/bowler.html)        → P07's numbers, ranges, balls
     · Batter Report P02 (cricket/batter-report-p02.html) → P02's numbers, ranges, balls
     · Meridian × RR overview doc                     → scope: load, biomechanics,
       player profile, throwing, running, camp → preseason → season, "being checked
       against Catapult" (= In testing)
   Everything else (the other 10 players, fielding, running, load) is generated
   around the same definitions. All values are illustrative; players are made up
   and carry the reports' codes (P01–P12).

   Conventions from the reports
     · Camp range = lowest to highest of the player's session averages over the camp
     · Front knee = angle at the knee, 180° is a straight leg
     · Shoulder twist = counter-rotation during the delivery stride
     · Pace / run-up exclude slower balls
   ============================================================================ */
window.BIO = (function () {

  /* ---- Seeded numbers ------------------------------------------------------ */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) {
    var a = hash(seed);
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function gauss(r) { return (r() + r() + r() + r() - 2) * 1.7; }
  function round(v, dp) { var k = Math.pow(10, dp || 0); return Math.round(v * k) / k; }
  function mean(a) { a = a.filter(function (v) { return v !== null && v !== undefined; }); return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : null; }
  function sd(a) { a = a.filter(function (v) { return v !== null; }); var m = mean(a); return a.length ? Math.sqrt(mean(a.map(function (v) { return (v - m) * (v - m); }))) : 0; }
  function addDays(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(sec) { var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = Math.floor(sec % 60); return h + ':' + pad(m) + ':' + pad(s); }

  /* ---- The session (both reports: Nets session N04, pre-season camp) -------- */
  var session = {
    id: 'N04', name: 'N04', title: 'Nets session N04', type: 'Nets', phase: 'Preseason camp',
    date: '2027-03-10', time: '07:00–09:00', venue: 'Club training ground, outdoor nets',
    weather: '31°C, 64% humidity, partly cloudy, light cross-breeze left to right',
    nets: [
      { id: 'Net 1', pitch: 'Turf. Hard, light grass, even bounce', block: 'Block 1 · New ball', bowlers: ['p07', 'p09'] },
      { id: 'Net 2', pitch: 'Turf. Hard, light grass, even bounce', block: 'Block 2 · Middle overs', bowlers: ['p08', 'p10'] },
      { id: 'Net 3', pitch: 'Turf. Dry, some turn from the first hour', block: 'Block 3 · Death', bowlers: ['p11', 'p12'] }
    ],
    cameras: ['Side-on 120 fps', 'Behind bowler', 'Front-on 120 fps'],
    coverage: 'Three synced cameras per net · data live in session',
    fieldingDrill: 'Fielding drill · 08:40–09:00',
    baselineSessions: 12,
    rangeNote: 'Camp range: lowest to highest of his session averages over the camp. Comparisons use turf-net sessions only.'
  };

  /* 12 camp sessions; N04 is day 0 (the reports count days back as D-n) */
  var CAMP_DAYS = [-27, -25, -23, -20, -16, -13, -11, -9, -6, -4, -2, 0];
  var camp = CAMP_DAYS.map(function (d, k) {
    return { k: k, day: d, label: d === 0 ? 'N04' : 'D' + d, date: addDays(session.date, d),
             type: [-20, -13, -6].indexOf(d) > -1 ? 'Match simulation' : 'Nets' };
  });
  session.sessions = camp.map(function (c) { return c.date; });

  var areas = {
    bowling:  { label: 'Bowling',  icon: 'ph-baseball',          event: 'ball',  events: 'balls' },
    batting:  { label: 'Batting',  icon: 'ph-cricket',           event: 'ball',  events: 'balls faced' },
    fielding: { label: 'Fielding', icon: 'ph-hand-grabbing',     event: 'throw', events: 'throws' },
    running:  { label: 'Running',  icon: 'ph-person-simple-run', event: 'sprint', events: 'sprints' }
  };
  var roles = { pace: 'Pace bowler', spin: 'Spin bowler', batter: 'Batter', keeper: 'Wicketkeeper' };

  /* ---- Players: the reports' codes, made-up names --------------------------- */
  function P(id, code, name, role, hand, style, extra) {
    return Object.assign({ id: id, code: code, name: name, role: role, hand: hand, style: style, present: true }, extra || {});
  }
  var players = [
    P('p01', 'P01', 'Siddharth Joshi', 'batter', 'R', 'Right-hand bat · opener'),
    P('p02', 'P02', 'Rohan Bhatia',    'batter', 'L', 'Left-hand bat · opener'),
    P('p03', 'P03', 'Tanmay Kulkarni', 'batter', 'R', 'Right-hand bat'),
    P('p04', 'P04', 'Nikhil Sood',     'batter', 'R', 'Right-hand bat'),
    P('p05', 'P05', 'Yash Pandit',     'batter', 'L', 'Left-hand bat'),
    P('p06', 'P06', 'Aditya Nair',     'keeper', 'R', 'Right-hand bat · wicketkeeper'),
    P('p07', 'P07', 'Kabir Sethi',     'pace',   'R', 'Right-arm fast'),
    P('p08', 'P08', 'Aakash Bisht',    'pace',   'L', 'Left-arm fast-medium'),
    P('p09', 'P09', 'Dev Malhotra',    'pace',   'R', 'Right-arm fast'),
    P('p10', 'P10', 'Harsh Rawat',     'pace',   'R', 'Right-arm fast-medium'),
    P('p11', 'P11', 'Pranav Iyer',     'spin',   'R', 'Right-arm off-spin'),
    P('p12', 'P12', 'Manav Chauhan',   'spin',   'L', 'Left-arm wrist-spin')
  ];
  function byId(id) { return players.filter(function (x) { return x.id === id; })[0]; }
  function isBowler(p) { return p.role === 'pace' || p.role === 'spin'; }
  function areasOf(p) { return (isBowler(p) ? ['bowling'] : ['batting']).concat(['fielding', 'running']); }
  function initials(name) { return name.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase(); }

  /* attendance over the 12 camp sessions (1 = there) */
  var attendance = {
    p05: [1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1],
    p12: [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1]       // joined the camp late
  };
  function attendanceOf(id) { return attendance[id] || camp.map(function () { return 1; }); }
  var NORMAL_MIN = 4;
  function baselineOf(id) { var n = attendanceOf(id).filter(Boolean).length; return { sessions: n, ready: n >= NORMAL_MIN, need: NORMAL_MIN }; }
  var notes = {};

  /* ---- Who each player is (made up). Height and body mass are the RR doc's load-estimate inputs. ---- */
  function bio(age, height, mass, position, joined, injuries, overseas) {
    return { age: age, height: height, mass: mass, position: position, joined: joined || '2027-02-11', injuries: injuries || [], overseas: !!overseas };
  }
  var BIOS = {
    p01: bio(24, 178, 74, 'Opener'),
    p02: bio(22, 181, 76, 'Opener'),
    p03: bio(27, 175, 72, 'Middle order', null, [{ what: 'Right wrist sprain', when: 'Nov 2026', status: 'Recovered' }]),
    p04: bio(25, 183, 79, 'Middle order'),
    p05: bio(21, 172, 68, 'Middle order', null, [{ what: 'Left hamstring tightness', when: 'Feb 2027 · missed D-23 and D-16', status: 'Back to full training' }]),
    p06: bio(26, 174, 71, 'Wicketkeeper'),
    p07: bio(25, 188, 84, 'New ball and death', null, [{ what: 'Lower-back stress reaction', when: '2025 season', status: 'Recovered · back-load plan in place' }]),
    p08: bio(23, 185, 80, 'New ball'),
    p09: bio(28, 191, 88, 'New ball', null, [{ what: 'Left side strain', when: 'Oct 2026', status: 'Recovered' }]),
    p10: bio(24, 183, 81, 'Middle overs'),
    p11: bio(29, 179, 75, 'Spin, middle overs'),
    p12: bio(27, 176, 72, 'Spin, death', '2027-02-18', [], true)
  };
  function bioOf(id) { return BIOS[id]; }
  /* balls faced per camp session for batters (oldest → N04); N04 is the real count */
  function facedPerSession(id) {
    var r = rng(id + '-faced'), att = attendanceOf(id);
    return att.map(function (here, k) { return !here ? null : k === att.length - 1 ? 48 : Math.round(44 + r() * 10); });
  }
  /* running distance per camp session (m) */
  function runPerSession(id) {
    var r = rng(id + '-runs'), att = attendanceOf(id), p = byId(id), base = isBowler(p) ? 3300 : 2250;
    return att.map(function (here, k) { return here ? Math.round(base + (camp[k].type !== 'Nets' ? 900 : 0) + gauss(r) * 220) : null; });
  }

  /* ---- Every measure, grouped by moment (labels in coaching words) -----------
     src: report | doc | both · testing: being checked against Catapult / the club's
     definition (the reports' and doc's "In testing" / ◐) · cam: which camera     */
  var CAM = { side: 'Side-on 120 fps', behind: 'Behind bowler', front: 'Front-on 120 fps' };
  var measures = {
    bowling: [
      { key: 'runup', moment: 'Run-up', label: 'Run-up speed', unit: 'm/s', dp: 2, src: 'report', cam: CAM.side,
        define: 'Approach speed over the last 5 m before back-foot contact. Slower balls left out.', base: { pace: 6.02, spin: 4.3 }, sd: 0.05 },
      { key: 'rear_hip', moment: 'Back-foot contact', label: 'Rear hip at back-foot contact', unit: '°', dp: 0, src: 'doc', testing: true, cam: CAM.side,
        define: 'Angle between his trunk and back thigh as the back foot lands.', base: { pace: 148, spin: 155 }, sd: 1.6 },
      { key: 'shoulder_twist', moment: 'Back-foot contact', label: 'Shoulder twist', unit: '°', dp: 0, src: 'both', cam: CAM.behind, head: true,
        define: 'Counter-rotation: how far his shoulders turn away from the batter during the delivery stride.', base: { pace: 24.5, spin: 14 }, sd: 1.1 },
      { key: 'front_knee', moment: 'Front-foot contact', label: 'Front knee at landing', unit: '°', dp: 0, src: 'both', cam: CAM.side, head: true, lowerWorse: true,
        define: 'Angle at the front knee as the front foot lands. 180° is a straight leg.', base: { pace: 158, spin: 150 }, sd: 0.9 },
      { key: 'pelvis', moment: 'Front-foot contact', label: 'Pelvis at front-foot contact', unit: '°', dp: 0, src: 'doc', testing: true, cam: CAM.behind,
        define: 'How far the pelvis has turned towards the batter as the front foot lands, seen from above.', base: { pace: 22, spin: 24 }, sd: 1.3 },
      { key: 'separation', moment: 'Front-foot contact', label: 'Shoulder-hip separation', unit: '°', dp: 0, src: 'both', testing: true, cam: CAM.behind, head: true, lowerWorse: true,
        define: 'Angle between the line through both hips and the line through both shoulders at front-foot contact, seen from above.', base: { pace: 37, spin: 26 }, sd: 1 },
      { key: 'pace', moment: 'Release', label: 'Release speed', unit: 'km/h', dp: 1, src: 'report', cam: CAM.side, head: true, lowerWorse: true,
        define: 'Release speed over the first 2 m after release. Pace balls only: slower balls are left out.', base: { pace: 136, spin: 86 }, sd: 0.6 },
      { key: 'rel_height', moment: 'Release', label: 'Release height', unit: 'cm', dp: 0, src: 'report', cam: CAM.side,
        define: 'Centre of the ball on the first frame it leaves the hand, from the side-on camera.', base: { pace: 214, spin: 200 }, sd: 1.2 },
      { key: 'rel_width', moment: 'Release', label: 'Release, wide of middle stump', unit: 'cm', dp: 0, src: 'report', cam: CAM.behind,
        define: 'How wide of middle stump he lets go, from the behind-bowler camera, calibrated to the stumps.', base: { pace: 44, spin: 32 }, sd: 1.1 },
      { key: 'side_bend', moment: 'Release', label: 'Trunk side-bend at release', unit: '°', dp: 0, src: 'both', cam: CAM.behind,
        define: 'How far he leans to the side as he lets go.', base: { pace: 40, spin: 28 }, sd: 0.9 }
    ],
    batting: [
      { key: 'stance', moment: 'Set-up', label: 'Stance width', unit: 'cm', dp: 0, src: 'report', cam: CAM.front,
        define: 'Width of his base at set-up.', base: { def: 41 }, sd: 1 },
      { key: 'first_move', moment: 'First movement', label: 'First movement', unit: 'ms', dp: 0, src: 'report', cam: CAM.side, lowerWorse: true,
        define: 'How long before the bowler lets go his press back and across starts. Higher is earlier.', base: { def: 108 }, sd: 4 },
      { key: 'head_still', moment: 'First movement', label: 'Head movement at release', unit: 'cm/s', dp: 1, src: 'report', cam: CAM.front,
        define: 'How fast his head is moving at the moment the bowler lets go. Lower is stiller.', base: { def: 8.6 }, sd: 0.6 },
      { key: 'stride', moment: 'Stride', label: 'Front-foot stride', unit: 'cm', dp: 0, src: 'report', cam: CAM.side, head: true, lowerWorse: true,
        define: 'Length of his front-foot stride.', base: { def: 72 }, sd: 1.4 },
      { key: 'foot_across', moment: 'Stride', label: 'Front foot across the line', unit: 'cm', dp: 0, src: 'report', cam: CAM.front, head: true,
        define: 'How far to the off side of the ball’s line his front foot lands. 0 cm is stepping straight at the ball.', base: { def: 5 }, sd: 1.3 },
      { key: 'head_drift', moment: 'Contact', label: 'Head drift to the off side', unit: 'cm', dp: 1, src: 'report', cam: CAM.front, head: true,
        define: 'How far his head moves sideways towards off, from release to contact.', base: { def: 3.3 }, sd: 0.5 },
      { key: 'head_ahead', moment: 'Contact', label: 'Head ahead of front knee', unit: 'cm', dp: 0, src: 'report', cam: CAM.side, lowerWorse: true,
        define: 'Negative means the head is behind the knee at contact and he is reaching for the ball.', base: { def: 2.5 }, sd: 0.9 },
      { key: 'weight_fwd', moment: 'Contact', label: 'Weight forward at contact', unit: '%', dp: 0, src: 'report', cam: CAM.side, lowerWorse: true,
        define: 'Where his body weight sits between back foot (0%) and front foot (100%) at contact.', base: { def: 68 }, sd: 1.6 },
      { key: 'head_off_line', moment: 'Contact', label: 'Head off the line of the ball', unit: 'cm', dp: 1, src: 'report', cam: CAM.front, head: true,
        define: 'How far his head is from the line of the ball at contact.', base: { def: 6.4 }, sd: 0.5 },
      { key: 'bat_across', moment: 'Contact', label: 'Bat across the line', unit: 'cm', dp: 0, src: 'report', cam: CAM.front,
        define: 'How far the bat moves sideways across the ball’s line in the last half-metre of the swing. 0 cm is straight through.', base: { def: 2.5 }, sd: 0.6 },
      { key: 'balance', moment: 'Finish', label: 'Balance held at finish', unit: '%', dp: 0, src: 'report', cam: CAM.front, lowerWorse: true,
        define: 'Head over his base and no step away for half a second after the shot.', base: { def: 89 }, sd: 2.2 }
    ],
    fielding: [
      { key: 'plant', moment: 'Front-foot plant', label: 'Plant stride length', unit: 'cm', dp: 0, src: 'doc', testing: true, cam: CAM.side, define: 'Length of the stride into the plant before the throw.', base: { def: 95 }, sd: 2.5 },
      { key: 'arm_angle', moment: 'Release', label: 'Throwing arm angle', unit: '°', dp: 0, src: 'doc', testing: true, cam: CAM.side, head: true, define: 'Upper arm angle above horizontal as the ball leaves the hand.', base: { def: 53 }, sd: 1.3 },
      { key: 'elbow', moment: 'Release', label: 'Elbow angle', unit: '°', dp: 0, src: 'doc', testing: true, cam: CAM.side, head: true, define: 'Angle at the elbow at release. 180° is a straight arm.', base: { def: 158 }, sd: 2.5 },
      { key: 'trunk_rot', moment: 'Release', label: 'Trunk rotation', unit: '°', dp: 0, src: 'doc', testing: true, cam: CAM.behind, head: true, define: 'How far the trunk turns through the throw, seen from above.', base: { def: 48 }, sd: 2 },
      { key: 'throw_speed', moment: 'Release', label: 'Throw speed', unit: 'km/h', dp: 0, src: 'doc', cam: CAM.side, head: true, define: 'Ball speed over the first 2 m after the throw.', base: { def: 104 }, sd: 2.5 }
    ],
    running: [
      { key: 'stride_lr', moment: 'Left vs right', label: 'Stride length, left vs right', unit: '%', dp: 0, src: 'doc', cam: CAM.side, head: true, define: 'Difference between left and right stride length.', base: { def: 2 }, sd: 0.7 },
      { key: 'contact_lr', moment: 'Left vs right', label: 'Ground contact, left vs right', unit: '%', dp: 0, src: 'doc', cam: CAM.side, head: true, define: 'Difference in how long each foot stays on the ground.', base: { def: 3 }, sd: 0.7 },
      { key: 'landing_lr', moment: 'Left vs right', label: 'Landing, left vs right', unit: '%', dp: 0, src: 'doc', cam: CAM.side, head: true, define: 'Difference in how hard each foot lands.', base: { def: 3 }, sd: 0.7 },
      { key: 'pushoff_lr', moment: 'Left vs right', label: 'Push-off, left vs right', unit: '%', dp: 0, src: 'doc', cam: CAM.side, head: true, define: 'Difference in push-off between left and right.', base: { def: 2 }, sd: 0.7 },
      { key: 'top_speed', moment: 'Speed', label: 'Top speed', unit: 'km/h', dp: 1, src: 'doc', cam: CAM.side, define: 'Highest running speed in the session.', base: { def: 29 }, sd: 0.6 }
    ]
  };
  var DEF = {}; Object.keys(measures).forEach(function (a) { measures[a].forEach(function (d) { d.area = a; DEF[d.key] = d; }); });

  /* ---- Ball types --------------------------------------------------------------- */
  var BALL = { S: 'Stock', SL: 'Slower ball', B: 'Bouncer', Y: 'Yorker', WY: 'Wide yorker', V: 'Variation' };
  var LENGTH = { ft: 'Full toss', y: 'Yorker', f: 'Full', g: 'Good', sg: 'Short of good', s: 'Short' };
  var FACED = { angled: 'Right-arm pace, angled across him', pace_other: 'Right-arm pace, everything else', la_pace: 'Left-arm pace',
                quick: 'Quicker than 140 km/h', offspin: 'Off-spin', wrist: 'Wrist-spin' };

  /* ============================================================================
     ANCHOR 1 · P07 from the Bowler Report (2.1–2.8)
     ============================================================================ */
  var P07_OVERS = [
    { batter: ['p01'], types: 'S S S S S S', pace: 135.7, twist: 22.9, knee: 156, runup: 6.04, sep: 38, fs: 1, plan: 'Block 1' },
    { batter: ['p01'], types: 'S S S S S S', pace: 136.5, twist: 25.7, knee: 156, runup: 6.00, sep: 39, fs: 1, plan: 'Block 1' },
    { batter: ['p02'], types: 'S S S S S S', pace: 135.8, twist: 23.1, knee: 158, runup: 6.01, sep: 38, fs: 1, plan: 'Block 1' },
    { batter: ['p05'], types: 'SL S SL S B B', pace: 135.2, twist: 25.6, knee: 159, runup: 6.13, sep: 37, fs: 3, plan: 'Block 2' },
    { batter: ['p05', 'p05', 'p05', 'p03', 'p03', 'p03'], types: 'S SL S S S SL', pace: 136.4, twist: 21.4, knee: 160, runup: 6.07, sep: 38, fs: 1, plan: 'Block 2' },
    { batter: ['p04'], types: 'B SL SL SL Y Y', pace: 135.1, twist: 27.6, knee: 154, runup: 6.04, sep: 36, fs: 0, plan: 'Block 3' },
    { batter: ['p06'], types: 'SL SL Y WY Y Y', pace: 132.4, twist: 29.4, knee: 152, runup: 5.87, sep: 31, fs: 0, plan: 'Block 3' }
  ];
  /* lengths per ball, by block (2.3: 61% good length with the new ball; 3 of 12 death balls in the yorker zone; 2 full tosses in over 7) */
  var P07_LEN = ['g','g','f','g','g','f', 'g','sg','g','g','f','g', 'g','f','g','g','sg','f',
                 'sg','g','sg','g','s','sg', 'f','sg','g','sg','g','s',
                 's','g','f','f','y','y', 'g','f','ft','y','ft','f'];
  var P07_LEFT = [5, 11, 16, 24, 29];                    // 37 of 42 played
  var P07_FALSE = { 0: 'beaten', 9: 'edged', 13: 'edged', 19: 'beaten', 21: 'edged', 23: 'beaten', 26: 'beaten' };

  function buildP07() {
    var r = rng('p07-n04'), ev = [], start = 27 * 60;
    P07_OVERS.forEach(function (o, ov) {
      var types = o.types.split(' ');
      var t0 = start + ov * 7 * 60 + (ov >= 3 ? 7 * 60 : 0);
      types.forEach(function (ty, b) {
        var i = ov * 6 + b, late = i >= 30, slower = ty === 'SL';
        var paceV = slower ? round(110.6 + gauss(r) * 1.8, 1) : ty === 'Y' ? round(133.1 + gauss(r) * 0.6, 1) : ty === 'WY' ? 133.0 : ty === 'B' ? round(135.1 + gauss(r) * 0.5, 1) : round(o.pace + gauss(r) * 0.5, 1);
        var v = {
          runup: slower ? round(5.55 + gauss(r) * 0.04, 2) : ty === 'WY' ? 5.65 : round(o.runup + gauss(r) * 0.03, 2),
          pace: slower ? null : paceV,
          rel_height: slower ? round(210 + gauss(r), 0) : ty === 'Y' ? round(215 + gauss(r) * 0.5, 0) : round((late ? 216 : 218) + gauss(r) * 0.8, 0),
          rel_width: ty === 'WY' ? 51 : ty === 'Y' ? round(49 + gauss(r) * 0.6, 0) : round((late ? 47 : 43) + gauss(r) * (late ? 1.8 : 1), 0),
          shoulder_twist: round(o.twist + gauss(r) * 0.6, 0),
          front_knee: round(o.knee + gauss(r) * 0.6, 0),
          separation: round(o.sep + gauss(r) * 0.6, 0),
          side_bend: round(42 + gauss(r) * 0.4, 0),
          rear_hip: round(148 + gauss(r) * 0.8, 0),
          pelvis: round(22 + gauss(r) * 0.7, 0)
        };
        var left = P07_LEFT.indexOf(i) > -1, fs = P07_FALSE[i];
        ev.push({ i: i, label: 'Over ' + (ov + 1) + ' · ball ' + (b + 1), over: ov + 1, ball: b + 1, plan: o.plan, net: 'Net 1',
          time: clock(t0 + b * 45 + Math.floor(r() * 10)), type: ty, typeLabel: BALL[ty], opp: o.batter[Math.min(b, o.batter.length - 1)],
          length: P07_LEN[i], line: round((ty === 'WY' ? 55 : ty === 'Y' ? 20 : 25) + gauss(r) * 9, 0),
          outcome: left ? 'left' : fs ? 'false' : 'control', falseKind: fs || null, vals: v,
          wrist: slower ? 'Side of ball' : (r() < 0.8 ? 'Behind ball' : 'Angled') });
      });
    });
    ev[18].clip = 1; ev[18].vals.runup = 5.76; ev[18].time = '0:55:52';          // 2.8 Clip 1: off-cutter, ball 19
    ev[21].clip = 2; ev[21].vals.runup = 6.10; ev[21].time = '0:56:54';          // 2.8 Clip 2: stock ball, same over
    return ev;
  }

  /* ============================================================================
     ANCHOR 2 · P02 from the Batter Report (3.1–3.7)
     ============================================================================ */
  // 3.5 technique by ball type: head still (cm/s), drift (cm), foot across (cm), weight (%), head off line (cm)
  var P02_TYPE = {
    angled:     { still: 10, drift: 7.2, across: 15, weight: 62, offline: 10.7, stride: 66, first: 91, ahead: -3, bat: 6, balance: 93 },
    pace_other: { still: 8,  drift: 3,   across: null, weight: null, offline: 7, stride: null, first: 110, ahead: null, bat: 3, balance: 80 },
    la_pace:    { still: 10, drift: 2,   across: 6,  weight: 74, offline: 7,  stride: 73, first: 115, ahead: 3, bat: 2, balance: 86 },
    quick:      { still: 14.4, drift: 8, across: 15, weight: 65, offline: 9,  stride: 59, first: 58, ahead: -2, bat: 5, balance: 84 },
    offspin:    { still: 8,  drift: 4,   across: 7,  weight: 67, offline: 8,  stride: 73, first: 118, ahead: 2, bat: 3, balance: 80 },
    wrist:      { still: 10, drift: 3,   across: 6,  weight: 66, offline: 7,  stride: 72, first: 116, ahead: 2, bat: 3, balance: 82 }
  };
  // 48 balls in bowling order: [bowler, faced type, length, outcome, false kind, shot, clip/note]
  var P02_BALLS = [
    // Block 1 · Net 1 · P09 (12) and P07 (6, over 3 of P07's spell)
    ['p09','angled','f','false','beaten','Cover drive', 'Clip 1'], ['p09','angled','g','control',null,'Forward defence'], ['p09','pace_other','s','control',null,'Pull'],
    ['p09','quick','g','control',null,'Back-foot defence'], ['p09','angled','f','false','beaten','Forward defence', 'Clip 2'], ['p09','pace_other','sg','left',null,'Leave'],
    ['p07','angled','g','control',null,'Back-foot defence'], ['p07','angled','g','false','edged','Back-foot defence', 'Clip 3 · possible dismissal'], ['p07','pace_other','sg','left',null,'Leave'],
    ['p07','angled','f','control',null,'On drive'], ['p07','angled','g','control',null,'Forward defence'], ['p07','pace_other','s','left',null,'Sway / duck'],
    ['p09','quick','g','false','edged','Flick', 'Clip 4 · possible dismissal'], ['p09','angled','f','control',null,'Straight drive'], ['p09','quick','g','control',null,'Back-foot punch'],
    ['p09','quick','sg','control',null,'Back-foot defence'], ['p09','angled','g','control',null,'Forward defence'], ['p09','pace_other','s','left',null,'Leave'],
    // Block 2 · Net 2 · P08 (6) and P10 (6)
    ['p08','la_pace','g','control',null,'Cover drive'], ['p08','la_pace','f','control',null,'Lofted drive'], ['p08','la_pace','sg','left',null,'Leave'],
    ['p08','la_pace','g','control',null,'Back-foot defence'], ['p08','la_pace','f','control',null,'Straight drive'], ['p08','la_pace','g','control',null,'Back-foot defence'],
    ['p10','angled','g','control',null,'Forward defence'], ['p10','angled','f','control',null,'Cover drive'], ['p10','pace_other','sg','control',null,'Back-foot punch'],
    ['p10','angled','g','control',null,'Lofted drive'], ['p10','angled','g','control',null,'Back-foot defence'], ['p10','pace_other','s','control',null,'Dab to third'],
    // Block 3 · Net 3 · P11 (12) and P12 (6)
    ['p11','offspin','f','control',null,'Lofted drive'], ['p11','offspin','g','false','beaten','Forward defence'], ['p11','offspin','g','control',null,'Lofted drive'],
    ['p11','offspin','f','control',null,'Lofted drive'], ['p11','offspin','g','false','edged','Sweep'], ['p11','offspin','g','control',null,'Back-foot defence'],
    ['p11','offspin','f','control',null,'Lofted drive'], ['p11','offspin','g','control',null,'Sweep'], ['p11','offspin','g','false','beaten','Cover drive'],
    ['p11','offspin','f','control',null,'Lofted drive'], ['p11','offspin','g','control',null,'Back-foot defence'], ['p11','offspin','f','control',null,'Lofted drive'],
    ['p12','wrist','g','control',null,'Lofted drive'], ['p12','wrist','f','control',null,'Straight drive'], ['p12','wrist','g','false','edged','Lofted drive', 'Possible dismissal · googly'],
    ['p12','wrist','g','control',null,'Lofted drive'], ['p12','wrist','f','control',null,'On drive'], ['p12','wrist','g','control',null,'On drive']
  ];
  var P02_TIMES = { 0: '0:32:57', 4: '0:34:54', 7: '0:41:28', 12: '0:46:11', 44: '1:34:49' };
  var ATTACK = ['Lofted drive', 'Cover drive', 'On drive', 'Straight drive', 'Pull', 'Back-foot punch', 'Dab to third', 'Flick', 'Sweep'];
  var DIRECTION = { 'Lofted drive': 'straight', 'Straight drive': 'straight', 'On drive': 'leg_front', 'Cover drive': 'off_front', 'Pull': 'leg_front',
                    'Back-foot punch': 'off_front', 'Dab to third': 'off_behind', 'Flick': 'leg_behind', 'Sweep': 'leg_front' };

  function buildP02() {
    var r = rng('p02-n04'), ev = [];
    var blockStart = { p09: 30 * 60, p07: 30 * 60, p08: 62 * 60, p10: 62 * 60, p11: 85 * 60, p12: 85 * 60 };
    P02_BALLS.forEach(function (b, i) {
      var t = P02_TYPE[b[1]], played = b[3] !== 'left', front = ['g', 'f', 'y', 'ft'].indexOf(b[2]) > -1 && played;
      var bad = b[3] === 'false';
      function n(x, s, dp) { return x === null || x === undefined ? null : round(x + gauss(r) * s, dp); }
      var v = {
        stance: n(b[1] === 'angled' ? 40 : 41, 0.6, 0),
        first_move: n(t.first, 5, 0),
        head_still: n(t.still, 0.7, 1),
        stride: front ? n(t.stride, 2, 0) : null,
        foot_across: front ? n((t.across || 6) + (bad ? 3 : 0), 1.4, 0) : null,
        head_drift: played ? n(t.drift + (bad ? 1 : 0), 0.6, 1) : null,
        head_ahead: front ? n(t.ahead === null ? 2 : t.ahead, 1, 0) : null,
        weight_fwd: front ? n(t.weight || 66, 1.8, 0) : null,
        head_off_line: played ? n(t.offline + (bad ? 1 : 0), 0.7, 1) : null,
        bat_across: played ? n(t.bat + (bad ? 1.5 : 0), 0.7, 0) : null,
        balance: played ? Math.min(100, n(t.balance, 3, 0)) : null
      };
      if (b[6] === 'Clip 4 · possible dismissal') v.foot_across = 23;
      if (b[6] === 'Clip 1') v.foot_across = 17;
      if (b[6] === 'Clip 2') v.foot_across = 16;
      var attack = ATTACK.indexOf(b[5]) > -1 && b[3] === 'control';
      var exit = attack ? round((b[5] === 'Lofted drive' ? 104 : b[5] === 'Pull' ? 110 : b[5] === 'On drive' ? 108 : 90) + gauss(r) * 8, 0) : null;
      ev.push({ i: i, label: 'Ball ' + (i + 1), opp: b[0], faced: b[1], typeLabel: FACED[b[1]], length: b[2],
        line: round((b[1] === 'angled' ? 20 : 8) + gauss(r) * 10, 0), outcome: b[3], falseKind: b[4], shot: b[5],
        note: b[6] || null, net: b[0] === 'p08' || b[0] === 'p10' ? 'Net 2' : b[0] === 'p11' || b[0] === 'p12' ? 'Net 3' : 'Net 1',
        time: P02_TIMES[i] || clock(blockStart[b[0]] + (i % 18) * 50 + Math.floor(r() * 12)),
        speed: b[0] === 'p09' ? (b[1] === 'quick' ? round(141.5 + r() * 2, 1) : round(138 + r() * 1.6, 1)) : b[0] === 'p07' ? round(135.8 + gauss(r) * 0.5, 1) :
               b[0] === 'p08' ? round(131 + gauss(r), 1) : b[0] === 'p10' ? round(133 + gauss(r), 1) : b[0] === 'p11' ? round(86 + gauss(r) * 2, 1) : round(84 + gauss(r) * 2, 1),
        exitDir: attack ? DIRECTION[b[5]] : null, exitSpeed: exit, middled: attack ? r() < 0.6 : false, vals: v });
    });
    return ev;
  }

  /* ---- Generated balls for the other players (same definitions) ----------------- */
  function bowlType(p) { return p.role === 'spin' ? 'spin' : 'pace'; }
  function baseOf(d, p) { return d.base.def !== undefined ? d.base.def : d.base[bowlType(p)]; }
  var PERSONAL = {   // the reports' tables give some players' own levels (2.6 separation, 2.7 release)
    p08: { separation: 31, rel_width: 43, rel_height: 205, pace: 131 }, p09: { separation: 43, rel_width: 38, rel_height: 222, pace: 139.2 },
    p10: { separation: 33, rel_width: 52, rel_height: 209, pace: 133 }, p11: { separation: 25, rel_width: 31, rel_height: 201, pace: 86 },
    p12: { separation: 28, rel_width: 34, rel_height: 198, pace: 84 }
  };
  function usualOf(p, d) {
    var r = rng(p.id + '|usual|' + d.key);
    var own = PERSONAL[p.id] && PERSONAL[p.id][d.key];
    return own !== undefined ? own : round(baseOf(d, p) + gauss(r) * d.sd * 1.2, d.dp + 1);
  }
  function genBowler(p) {
    var r = rng(p.id + '-n04'), ev = [], overs = p.role === 'spin' ? 6 : 7, opps = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06'];
    for (var ov = 0; ov < overs; ov++) for (var b = 0; b < 6; b++) {
      var i = ov * 6 + b, x = r();
      var ty = p.role === 'spin' ? (x < 0.15 ? 'V' : 'S') : (x < 0.12 ? 'SL' : x < 0.2 ? 'B' : x < 0.27 ? 'Y' : 'S');
      var v = {};
      measures.bowling.forEach(function (d) {
        var u = usualOf(p, d);
        v[d.key] = d.key === 'pace' && ty === 'SL' ? null : round(u + gauss(r) * d.sd * 0.8, d.dp);
      });
      if (ty === 'SL') { v.runup = round(v.runup - 0.35, 2); v.rel_height = v.rel_height - 6; }
      var lens = ['g', 'g', 'f', 'sg', 'g', 'f', 's', 'y'];
      ev.push({ i: i, label: 'Over ' + (ov + 1) + ' · ball ' + (b + 1), over: ov + 1, ball: b + 1, plan: 'Block ' + (ov < 3 ? 1 : ov < 5 ? 2 : 3),
        net: session.nets.filter(function (n) { return n.bowlers.indexOf(p.id) > -1; })[0].id, time: clock(28 * 60 + i * 95 + Math.floor(r() * 20)),
        type: ty, typeLabel: BALL[ty], opp: opps[ov % 6], length: ty === 'Y' ? 'y' : ty === 'B' ? 's' : lens[Math.floor(r() * lens.length)],
        line: round(22 + gauss(r) * 10, 0), outcome: r() < 0.1 ? 'left' : r() < 0.14 ? 'false' : 'control', falseKind: r() < 0.5 ? 'beaten' : 'edged', vals: v });
    }
    return ev;
  }
  function genBatter(p) {
    var r = rng(p.id + '-n04'), ev = [];
    var plan = [['p09', 12], ['p07', 6], ['p08', 6], ['p10', 6], ['p11', 12], ['p12', 6]];
    var i = 0;
    plan.forEach(function (pl) {
      for (var k = 0; k < pl[1]; k++, i++) {
        var bowler = byId(pl[0]), across = p.hand === 'L' ? bowler.hand === 'R' : bowler.hand === 'L';
        var faced = bowler.role === 'spin' ? (bowler.id === 'p11' ? 'offspin' : 'wrist') : pl[0] === 'p09' && r() < 0.3 ? 'quick' : across && r() < 0.7 ? 'angled' : bowler.hand === 'L' ? 'la_pace' : 'pace_other';
        var outcome = r() < 0.1 ? 'left' : r() < 0.13 ? 'false' : 'control', played = outcome !== 'left';
        var v = {};
        measures.batting.forEach(function (d) { v[d.key] = played || d.key === 'stance' || d.key === 'first_move' || d.key === 'head_still' ? round(usualOf(p, d) + gauss(r) * d.sd * 0.8, d.dp) : null; });
        var shots = ['Forward defence', 'Back-foot defence', 'Cover drive', 'Lofted drive', 'On drive', 'Pull', 'Straight drive'];
        var shot = played ? shots[Math.floor(r() * shots.length)] : 'Leave', attack = ATTACK.indexOf(shot) > -1 && outcome === 'control';
        ev.push({ i: i, label: 'Ball ' + (i + 1), opp: pl[0], faced: faced, typeLabel: FACED[faced], length: ['g', 'f', 'sg', 's'][Math.floor(r() * 4)],
          line: round(10 + gauss(r) * 10, 0), outcome: outcome, falseKind: r() < 0.5 ? 'beaten' : 'edged', shot: shot,
          net: ['p08', 'p10'].indexOf(pl[0]) > -1 ? 'Net 2' : ['p11', 'p12'].indexOf(pl[0]) > -1 ? 'Net 3' : 'Net 1',
          time: clock((['p08', 'p10'].indexOf(pl[0]) > -1 ? 62 : ['p11', 'p12'].indexOf(pl[0]) > -1 ? 85 : 30) * 60 + (i % 18) * 50),
          speed: bowler.role === 'spin' ? round(85 + gauss(r) * 2, 1) : round(usualOf(bowler, DEF.pace) + gauss(r), 1),
          exitDir: attack ? DIRECTION[shot] : null, exitSpeed: attack ? round(95 + gauss(r) * 10, 0) : null, middled: attack && r() < 0.55, vals: v });
      }
    });
    return ev;
  }
  function genDrill(p, area) {   // fielding throws / running sprints (the doc's scope)
    var r = rng(p.id + '-' + area), n = area === 'fielding' ? 12 : 16, ev = [];
    for (var i = 0; i < n; i++) {
      var v = {};
      measures[area].forEach(function (d) { v[d.key] = round(usualOf(p, d) + gauss(r) * d.sd * 0.7, d.dp); });
      ev.push({ i: i, label: (area === 'fielding' ? 'Throw ' : 'Sprint ') + (i + 1), time: clock(100 * 60 + i * 70), net: 'Outfield', vals: v });
    }
    return ev;
  }

  /* ---- Camp ranges + session history per measure -------------------------------- *
     Anchored players use the reports' camp ranges; everyone else gets a range around
     their own usual. trend = session averages, oldest → N04.                         */
  var ANCHOR_RANGE = {
    p07: { runup: [5.96, 6.12], pace: [135.0, 137.0], rel_height: [216, 220], rel_width: [41, 45], shoulder_twist: [22, 27],
           front_knee: [156, 160], separation: [36, 40], side_bend: [40, 44], rear_hip: [145, 151], pelvis: [19, 25] },
    p02: { stance: [39, 43], first_move: [104, 118], head_still: [6.8, 10.4], stride: [70, 77], foot_across: [2, 9], head_drift: [2.0, 4.6],
           head_ahead: [0, 5], weight_fwd: [64, 73], head_off_line: [5.2, 7.4], bat_across: [1, 4], balance: [84, 95] }
  };
  /* the reports' printed numbers (session / first 30 / last 12, or all balls / angled across); they override the averages of the drawn balls */
  var ANCHOR_VALUES = {
    p07: { runup: [6.01, 6.04, 5.94], pace: [136.1, 135.9, 133.6], rel_height: [217, 218, 216], rel_width: [44, 43, 47], shoulder_twist: [25, 24, 28],
           front_knee: [157, 158, 153], separation: [37, 38, 34], side_bend: [42, 42, 42] },
    p02: { stance: [41, 40], first_move: [112, 91], head_still: [8.3, 9.9], stride: [69, 66], foot_across: [9, 15], head_drift: [4.5, 7.2],
           head_ahead: [0, -3], weight_fwd: [66, 62], head_off_line: [8.3, 10.7], bat_across: [4, 6], balance: [84, 93] }
  };
  var TEAM_BAT = { stance: 41, first_move: 98, head_still: 9.2, stride: 68, foot_across: 5, head_drift: 3.6, head_ahead: 2, weight_fwd: 67, head_off_line: 6.7, bat_across: 3, balance: 86 };

  /* ---- Flags: what moved, in the reports' words ---------------------------------- */
  var flags = [
    { player: 'p07', area: 'bowling', key: 'front_knee', level: 'outside', section: 'action',
      marker: 'Front knee at landing', text: 'Bent more as it landed in his last 12 balls: 158° to 153° (camp range 156–160°)', since: 'Last two overs' },
    { player: 'p07', area: 'bowling', key: 'shoulder_twist', level: 'outside', section: 'action',
      marker: 'Shoulder twist', text: 'Twisted further in his last 12 balls: 24° to 28° (camp range 22–27°)', since: 'Last two overs' },
    { player: 'p07', area: 'bowling', key: 'separation', level: 'outside', section: 'separation',
      marker: 'Shoulder-hip separation', text: 'Fell from about 38° to 31° in his last over, below his camp range of 36–40°. Those balls were 1.3 km/h slower', since: 'Last over' },
    { player: 'p07', area: 'bowling', key: 'pace', level: 'watch', section: 'speed',
      marker: 'Release speed', text: 'Pace balls 2.4 km/h slower over his last 12 balls, off a 0.10 m/s slower run-up', since: 'From ball 31' },
    { player: 'p07', area: 'bowling', key: 'rel_width', level: 'watch', section: 'release',
      marker: 'Release point', text: 'Drifted 4 cm wider and 3 cm lower over his last 12 balls', since: 'From ball 31' },
    { player: 'p02', area: 'batting', key: 'foot_across', level: 'outside', section: 'issue',
      marker: 'Front foot across the line', text: 'On right-arm pace angled across him it lands 15 cm across (camp range 2–9 cm). All 4 false shots against pace came on that ball', since: 'This session' },
    { player: 'p02', area: 'batting', key: 'head_drift', level: 'outside', section: 'issue',
      marker: 'Head drift to the off side', text: '7.2 cm on the ball angled across him (camp range 2.0–4.6 cm)', since: 'This session' },
    { player: 'p02', area: 'batting', key: 'head_off_line', level: 'outside', section: 'technique',
      marker: 'Head off the line of the ball', text: '8.3 cm across all balls, 10.7 cm on the ball angled across him (camp range 5.2–7.4 cm)', since: 'This session' },
    { player: 'p02', area: 'batting', key: 'first_move', level: 'watch', section: 'quick',
      marker: 'First movement against 140+', text: 'Starts 58 ms before release above 140 km/h (112 ms up to 140), so about 105 ms less time set. He has done this all camp', since: 'All camp' },
    { player: 'p10', area: 'running', key: 'landing_lr', level: 'watch', section: 'running',
      marker: 'Landing, left vs right', text: 'Left side taking 7% more on landing in his sprints (camp range 1–5%)', since: 'This session' }
  ];
  var RANK = { outside: 2, watch: 1, normal: 0, none: -1, na: -1 };
  function flagsFor(id) { return flags.filter(function (f) { return f.player === id; }).sort(function (a, b) { return RANK[b.level] - RANK[a.level]; }); }

  /* ---- Build every player's rows once ------------------------------------------- */
  var EVENTS = {}, CACHE = {};
  function eventsOf(p, area) {
    var k = p.id + '|' + area;
    if (EVENTS[k]) return EVENTS[k];
    var ev = area === 'bowling' ? (p.id === 'p07' ? buildP07() : genBowler(p)) :
             area === 'batting' ? (p.id === 'p02' ? buildP02() : genBatter(p)) : genDrill(p, area);
    if (p.id === 'p10' && area === 'running') ev.forEach(function (e) { e.vals.landing_lr = round(7 + (e.i % 3) - 1, 0); });
    return (EVENTS[k] = ev);
  }
  function profile(p, area) {
    var k = p.id + '|' + area;
    if (CACHE[k]) return CACHE[k];
    var ev = eventsOf(p, area), att = attendanceOf(p.id);
    var rows = measures[area].map(function (d) {
      var r = rng(p.id + '|range|' + d.key);
      var vals = ev.map(function (e) { return e.vals[d.key] === undefined ? null : e.vals[d.key]; });
      var avgVals = (d.key === 'runup' || d.key === 'pace') ? vals.map(function (v, i) { return ev[i].type === 'SL' ? null : v; }) : vals;
      var cur = round(mean(avgVals), d.dp), range, usual;
      var anchored = ANCHOR_RANGE[p.id] && ANCHOR_RANGE[p.id][d.key];
      var flag = flags.filter(function (f) { return f.player === p.id && f.key === d.key; })[0] || null;
      if (anchored) range = anchored.slice();
      else if (flag && p.id === 'p10') range = [1, 5];
      else { usual = usualOf(p, d); var half = d.sd * 2.2; range = [round(usual - half, d.dp), round(usual + half, d.dp)]; }
      usual = round((range[0] + range[1]) / 2, d.dp + 1);
      var trend = att.slice(0, -1).map(function (here) { return here ? round(range[0] + (0.15 + r() * 0.7) * (range[1] - range[0]), d.dp) : null; });
      trend.push(cur);
      var first30 = ev.length > 30 ? round(mean(avgVals.slice(0, 30)), d.dp) : null, last12 = ev.length > 30 ? round(mean(avgVals.slice(-12)), d.dp) : null;
      var av = ANCHOR_VALUES[p.id] && ANCHOR_VALUES[p.id][d.key], angledFixed = null;
      if (av && area === 'bowling') { cur = av[0]; first30 = av[1]; last12 = av[2]; }
      if (av && area === 'batting') { cur = av[0]; angledFixed = av[1]; }
      trend[trend.length - 1] = cur;               // this session = the reported value
      var outs = vals.filter(function (v) { return v !== null && (v < range[0] || v > range[1]); }).length;
      var angledVals = area === 'batting' ? ev.filter(function (e) { return e.faced === (p.hand === 'L' ? 'angled' : 'angled'); }).map(function (e) { return e.vals[d.key]; }) : [];
      return { def: d, range: range, usual: usual, trend: trend, current: cur, first30: first30, last12: last12,
        diff: cur === null ? null : round(cur - usual, d.dp), level: flag ? flag.level : 'normal', flag: flag,
        team: area === 'batting' ? TEAM_BAT[d.key] : null, angled: angledFixed !== null ? angledFixed : angledVals.length ? round(mean(angledVals), d.dp) : null,
        events: vals, eventLabels: ev.map(function (e) { return e.label; }),
        spread: round(sd(vals), 1), outsideCount: outs };
    });
    rows.meta = ev;
    return (CACHE[k] = rows);
  }

  /* ---- Status ---------------------------------------------------------------------- */
  function areaStatus(p, area) {
    var worst = 'normal';
    flagsFor(p.id).forEach(function (f) { if (f.area === area && RANK[f.level] > RANK[worst]) worst = f.level; });
    return worst;
  }
  players.forEach(function (p) {
    p.areas = { bowling: 'na', batting: 'na', fielding: 'na', running: 'na' };
    areasOf(p).forEach(function (a) { p.areas[a] = areaStatus(p, a); });
  });
  function statusOf(p) {
    if (!p.present) return 'absent';
    var worst = 'normal';
    Object.keys(p.areas).forEach(function (a) { if (RANK[p.areas[a]] > RANK[worst]) worst = p.areas[a]; });
    return worst;
  }
  function flagHistory(id) {   // flags per camp session (null = missed)
    var att = attendanceOf(id), p = byId(id);
    return att.map(function (here, k) {
      if (!here) return null;
      if (k === att.length - 1) return flagsFor(id).length;
      // earlier sessions: the report history (P07 held his action in earlier death blocks; P02 has shown the 140+ timing all camp)
      return flagsFor(id).filter(function (f) { return f.key === 'first_move'; }).length;
    });
  }

  /* ---- Load (the doc's running / bowling load, the report's 2.2 workload) ----------- */
  var P07_DAYS = { '-27': 30, '-25': 25, '-23': 28, '-20': 36, '-18': 36, '-16': 36, '-13': 34, '-11': 41, '-9': 37, '-6': 41, '-4': 36, '-2': 43, '0': 42 };
  function bowlingLoad(p) {
    if (!isBowler(p)) return null;
    var r = rng(p.id + '-load'), days = [];
    for (var d = -27; d <= 0; d++) {
      var v = p.id === 'p07' ? (P07_DAYS[d] || 0) : (P07_DAYS[d] ? Math.max(0, Math.round(P07_DAYS[d] * (p.role === 'spin' ? 0.95 : 0.9) + gauss(r) * 4)) : 0);
      if (p.id === 'p09' && d > -7 && v) v += 9;            // P09's week is up sharply
      days.push({ day: d, balls: v });
    }
    var wk = [0, 1, 2, 3].map(function (w) { return days.slice(w * 7, w * 7 + 7).reduce(function (s, x) { return s + x.balls; }, 0); });
    var avg = mean(wk), ratio = round(wk[3] / avg, 2);
    var today = eventsOf(p, 'bowling').length;
    var top = p.id === 'p07' ? 143.5 : round(usualOf(p, DEF.pace) + 6, 1);
    return { days: days, weeks: wk, avg28: Math.round(avg), sevenDay: wk[3], ratio: ratio, today: today, campTop: top,
             maxEffort: p.id === 'p07' ? 10 : Math.round(today * 0.2), level: ratio >= 1.5 ? 'watch' : 'normal' };
  }
  function runningLoad(p) {
    var r = rng(p.id + '-run'), bowl = isBowler(p);
    return { distance: Math.round((bowl ? 3400 : 2300) + gauss(r) * 250), hsr: Math.round((bowl ? 420 : 160) + gauss(r) * 50),
             sprints: Math.round((bowl ? 14 : 8) + gauss(r) * 2), accels: Math.round((bowl ? 38 : 30) + gauss(r) * 4),
             decels: Math.round((bowl ? 41 : 32) + gauss(r) * 4), topSpeed: round(usualOf(p, DEF.top_speed) + gauss(r) * 0.4, 1), throws: 12 };
  }

  return {
    sample: true, session: session, camp: camp, areas: areas, roles: roles, players: players, measures: measures, DEF: DEF,
    BALL: BALL, LENGTH: LENGTH, FACED: FACED, CAM: CAM, flags: flags, RANK: RANK, NORMAL_MIN: NORMAL_MIN, notes: notes,
    byId: byId, isBowler: isBowler, areasOf: areasOf, initials: initials, statusOf: statusOf, flagsFor: flagsFor,
    attendanceOf: attendanceOf, baselineOf: baselineOf, flagHistory: flagHistory, profile: profile, eventsOf: eventsOf,
    bowlingLoad: bowlingLoad, runningLoad: runningLoad, mean: mean, round: round,
    bioOf: bioOf, facedPerSession: facedPerSession, runPerSession: runPerSession
  };
})();
